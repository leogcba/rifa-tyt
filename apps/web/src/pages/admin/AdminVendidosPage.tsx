import {
  CloseOutlined,
  FilterOutlined,
  MoreOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Collapse,
  Dropdown,
  Empty,
  Form,
  Input,
  Modal,
  Space,
  Tag,
  Typography,
  message,
} from 'antd';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  cancelarReserva,
  deshacerPago,
  fetchAdminRifaNumeros,
  fetchAdminVendidos,
  lookupSocioByDni,
  marcarPagado,
  registroManualReserva,
} from '../../api/client';
import type { VendidoSocio } from '../../api/types';
import { NumberGrid } from '../../components/NumberGrid';
import { getAdminSoldPrefs, setAdminSoldPrefs } from '../../lib/filterPrefs';
import { exportVendidosXlsx } from '../../lib/exportVendidosXlsx';
import {
  patchCancelarReserva,
  patchDeshacerPago,
  patchManualGridLibre,
  patchManualRegistro,
  patchMarcarPagado,
} from '../../lib/patchVendidos';
import { dniFormRules, dniInputProps, isValidDni, normalizeDniInput } from '../../lib/dni';
import { matchesVendidosSearch } from '../../lib/textSearch';

function formatWhen(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
}

export function AdminVendidosPage() {
  const { rifaId } = useParams<{ rifaId: string }>();
  const [rifaNombre, setRifaNombre] = useState('');
  const [ventaCerrada, setVentaCerrada] = useState(false);
  const [socios, setSocios] = useState<VendidoSocio[]>([]);
  const [booting, setBooting] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'reservado' | 'pagado' | null>('reservado');
  const searchRef = useRef(search);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm] = Form.useForm();
  const [manualNumeros, setManualNumeros] = useState<{ numero: number; estado: string }[]>([]);
  const [manualCols, setManualCols] = useState(10);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [dniHint, setDniHint] = useState<string | null>(null);

  const load = useCallback(async (initial = false) => {
    if (!rifaId) return;
    if (initial) setBooting(true);
    try {
      const data = await fetchAdminVendidos(rifaId);
      setRifaNombre(data.rifa.nombre);
      setVentaCerrada(data.rifa.ventaCerrada);
      setSocios(data.socios);
      if (initial) {
        const prefs = getAdminSoldPrefs(rifaId);
        setSearch(prefs.search);
        searchRef.current = prefs.search;
        setStatusFilter(prefs.status);
      }
    } finally {
      if (initial) setBooting(false);
    }
  }, [rifaId]);

  useEffect(() => {
    void load(true);
  }, [load]);

  useEffect(() => {
    if (!rifaId) return;
    setAdminSoldPrefs(rifaId, { search, status: statusFilter });
  }, [rifaId, search, statusFilter]);

  const filtered = useMemo(() => {
    return socios
      .map((s) => ({
        ...s,
        numeros: s.numeros.filter((n) =>
          statusFilter ? n.estado === statusFilter : true
        ),
      }))
      .filter((s) => s.numeros.length > 0)
      .filter((s) => matchesVendidosSearch(search, s));
  }, [socios, search, statusFilter]);

  const openManual = async () => {
    if (ventaCerrada) {
      message.warning('La venta está cerrada; no hay registro manual.');
      return;
    }
    if (!rifaId) return;
    setManualOpen(true);
    setSelected(new Set());
    setDniHint(null);
    manualForm.resetFields();
    const grid = await fetchAdminRifaNumeros(rifaId);
    setManualNumeros(grid.numeros);
    setManualCols(grid.numerosPorFila);
  };

  const onDniBlur = async () => {
    const dni = normalizeDniInput(String(manualForm.getFieldValue('dni') ?? ''));
    if (!isValidDni(dni)) {
      setDniHint(null);
      return;
    }
    const r = await lookupSocioByDni(dni);
    if (r.found) {
      manualForm.setFieldsValue({ apellido: r.apellido, nombre: r.nombre });
      setDniHint('Socio existente — datos actualizados desde el sistema.');
    } else {
      setDniHint('Socio nuevo — completá apellido y nombre.');
    }
  };

  const toggleSelect = (n: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });
  };

  const submitManual = async () => {
    if (!rifaId) return;
    const v = await manualForm.validateFields();
    const dni = normalizeDniInput(String(v.dni));
    if (!isValidDni(dni)) {
      message.error('El DNI debe tener 7 u 8 dígitos');
      return;
    }
    if (!selected.size) {
      message.error('Seleccioná al menos un número.');
      return;
    }
    Modal.confirm({
      title: 'Confirmar registro manual',
      content: `Reservar números ${[...selected].sort((a, b) => a - b).join(', ')} para DNI ${dni}?`,
      onOk: async () => {
        const nums = [...selected];
        await registroManualReserva(rifaId, {
          dni,
          apellido: v.apellido,
          nombre: v.nombre,
          numeros: nums,
        });
        setSocios((prev) =>
          patchManualRegistro(prev, {
            dni,
            apellido: v.apellido,
            nombre: v.nombre,
            numeros: nums,
          })
        );
        setManualNumeros((prev) => patchManualGridLibre(prev, nums));
        setSelected(new Set());
        message.success('Reservas registradas');
        setManualOpen(false);
        setSearch(dni);
        searchRef.current = dni;
      },
    });
  };

  const filterMenu = {
    selectable: true,
    selectedKeys: statusFilter ? [statusFilter] : [],
    items: [
      { key: 'reservado', label: 'Reservados' },
      { key: 'pagado', label: 'Pagados' },
    ],
    onClick: ({ key }: { key: string }) => {
      const k = key as 'reservado' | 'pagado';
      setStatusFilter((f) => (f === k ? null : k));
    },
  };

  const moreMenu = {
    items: [
      {
        key: 'manual',
        label: 'Registro manual',
        disabled: ventaCerrada,
        onClick: () => void openManual(),
      },
      {
        key: 'xlsx',
        label: 'Exportar XLSX',
        onClick: () => void exportVendidosXlsx(rifaNombre, socios),
      },
    ],
  };

  return (
    <Card
      loading={booting}
      title={rifaNombre ? `Números vendidos — ${rifaNombre}` : 'Números vendidos'}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          <Link to="/admin/rifas">← Volver a Rifas</Link>
          <Dropdown menu={moreMenu} trigger={['click']}>
            <Button icon={<MoreOutlined />} aria-label="Más opciones" />
          </Dropdown>
        </Space>
        <Space.Compact style={{ width: '100%' }}>
          <Input
            placeholder="Número, DNI, apellido o nombre"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              searchRef.current = e.target.value;
            }}
            style={{ flex: 1 }}
          />
          <Button
            icon={<CloseOutlined />}
            disabled={!search}
            onClick={() => {
              setSearch('');
              searchRef.current = '';
            }}
            aria-label="Limpiar búsqueda"
          />
          <Dropdown menu={filterMenu} trigger={['click']}>
            <Button
              icon={
                <span style={{ position: 'relative' }}>
                  <FilterOutlined />
                  {statusFilter && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -2,
                        right: -2,
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: '#52c41a',
                      }}
                    />
                  )}
                </span>
              }
              aria-label="Filtrar por estado"
            />
          </Dropdown>
        </Space.Compact>

        {!filtered.length && <Empty description="Sin resultados" />}

        <Collapse
          accordion={false}
          items={filtered.map((s) => ({
            key: s.dni,
            label: `${s.apellido}, ${s.nombre} · DNI ${s.dni} (${s.numeros.length})`,
            children: (
              <Space direction="vertical" style={{ width: '100%' }}>
              {s.numeros.map((n) => (
                <div
                  key={n.numero}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Space wrap>
                    <Tag>#{n.numero}</Tag>
                    <Tag color={n.estado === 'pagado' ? 'red' : 'gold'}>
                      {n.estado === 'pagado' ? 'Pagado' : 'Reservado'}
                    </Tag>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      Reserva {formatWhen(n.reservadoAt)}
                      {n.pagadoAt ? ` · Pago ${formatWhen(n.pagadoAt)}` : ''}
                    </Typography.Text>
                  </Space>
                  <Space wrap>
                    {n.estado === 'reservado' && rifaId && (
                      <>
                        <Button
                          size="small"
                          type="primary"
                          loading={busyKey === `${s.dni}-${n.numero}-pagado`}
                          onClick={async () => {
                            const key = `${s.dni}-${n.numero}-pagado`;
                            setBusyKey(key);
                            try {
                              await marcarPagado(rifaId, n.numero);
                              setSocios((prev) => patchMarcarPagado(prev, s.dni, n.numero));
                              message.success('Marcado como pagado');
                            } catch {
                              message.error('No se pudo marcar');
                            } finally {
                              setBusyKey(null);
                            }
                          }}
                        >
                          Marcar pagado
                        </Button>
                        <Button
                          size="small"
                          danger
                          loading={busyKey === `${s.dni}-${n.numero}-cancel`}
                          onClick={() =>
                            Modal.confirm({
                              title: 'Cancelar reserva',
                              content: `¿Liberar el número ${n.numero}?`,
                              onOk: async () => {
                                const key = `${s.dni}-${n.numero}-cancel`;
                                setBusyKey(key);
                                try {
                                  await cancelarReserva(rifaId, n.numero);
                                  setSocios((prev) => patchCancelarReserva(prev, s.dni, n.numero));
                                  message.success('Reserva cancelada');
                                } catch {
                                  message.error('No se pudo cancelar');
                                } finally {
                                  setBusyKey(null);
                                }
                              },
                            })
                          }
                        >
                          Cancelar
                        </Button>
                      </>
                    )}
                    {n.estado === 'pagado' && rifaId && (
                      <Button
                        size="small"
                        loading={busyKey === `${s.dni}-${n.numero}-undo`}
                        onClick={async () => {
                          const key = `${s.dni}-${n.numero}-undo`;
                          setBusyKey(key);
                          try {
                            await deshacerPago(rifaId, n.numero);
                            setSocios((prev) => patchDeshacerPago(prev, s.dni, n.numero));
                            message.success('Pago deshecho');
                          } catch {
                            message.error('No se pudo deshacer');
                          } finally {
                            setBusyKey(null);
                          }
                        }}
                      >
                        Deshacer pago
                      </Button>
                    )}
                  </Space>
                </div>
              ))}
              </Space>
            ),
          }))}
        />
      </Space>

      <Modal
        title="Registro manual"
        open={manualOpen}
        onCancel={() => setManualOpen(false)}
        width={440}
        footer={null}
        destroyOnClose
      >
        <Form form={manualForm} layout="vertical">
          <Form.Item name="dni" label="DNI" rules={dniFormRules} normalize={normalizeDniInput}>
            <Input {...dniInputProps} onBlur={() => void onDniBlur()} />
          </Form.Item>
          {dniHint && (
            <Typography.Paragraph type="secondary" style={{ marginTop: -12 }}>
              {dniHint}
            </Typography.Paragraph>
          )}
          <Form.Item name="apellido" label="Apellido" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="nombre" label="Nombre" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Typography.Paragraph type="secondary">
            Tocá números disponibles (verde) para seleccionar varios.
          </Typography.Paragraph>
          <NumberGrid
            numeros={manualNumeros.map((n) => ({
              numero: n.numero,
              estado: n.estado as 'libre' | 'reservado' | 'pagado',
            }))}
            cols={manualCols}
            ventaCerrada={false}
            selectionMode
            selected={selected}
            onToggleSelect={toggleSelect}
          />
          <Button type="primary" block style={{ marginTop: 16 }} onClick={() => void submitManual()}>
            Registrar reserva
          </Button>
        </Form>
      </Modal>
    </Card>
  );
}