import { DeleteOutlined, MinusCircleOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import {
  Button,
  Checkbox,
  Flex,
  Form,
  Input,
  InputNumber,
  Modal,
  Skeleton,
  Space,
  Typography,
  Upload,
  message,
} from 'antd';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, fetchAdminRifa, fetchAdminRifaNumeros, updateAdminRifa } from '../../api/client';
import type { EstadoNumero, RifaDetail } from '../../api/types';
import { NumberGrid } from '../../components/NumberGrid';
import { formatSorteoDate, parseSorteoDateInput, sorteoDateFormRules } from '../../lib/formatDate';
import { readImageAsDataUrl } from '../../lib/readImageFile';

type FormValues = {
  nombre: string;
  fechaSorteo: string;
  premios: string[];
  precio: string;
  cantidadNumeros: number;
  numerosPorFila: number;
  permitirRepetirTirada: boolean;
  eliminarNumeroAnteriorSorteo: boolean;
  ventaCerrada: boolean;
  sorteoDesactivado: boolean;
  ganadoresNoReparticipan: boolean;
  mostrarFlier: boolean;
  mostrarPremios: boolean;
  mostrarPrecio: boolean;
  mostrarTitulo: boolean;
  mostrarFechaSorteo: boolean;
  mostrarInfoPago: boolean;
  pagoAlias: string;
  pagoWhatsapp: string;
  pagoDestinatario: string;
};

function SectionHeader({
  title,
  checkbox,
  required,
}: {
  title: string;
  checkbox?: ReactNode;
  required?: boolean;
}) {
  return (
    <Flex justify="space-between" align="center" gap={12} style={{ marginBottom: 8 }}>
      <Typography.Text strong>
        {required && (
          <Typography.Text type="danger" style={{ marginInlineEnd: 4 }} aria-hidden>
            *
          </Typography.Text>
        )}
        {title}
      </Typography.Text>
      {checkbox}
    </Flex>
  );
}

export function AdminRifaEditPage() {
  const { rifaId } = useParams<{ rifaId: string }>();
  const nav = useNavigate();
  const [form] = Form.useForm<FormValues>();
  const [rifa, setRifa] = useState<RifaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewNumeros, setPreviewNumeros] = useState<{ numero: number; estado: EstadoNumero }[]>(
    []
  );
  const [flierUrl, setFlierUrl] = useState<string | null>(null);

  const permitirRepetir = Form.useWatch('permitirRepetirTirada', form) ?? false;
  const mostrarInfoPago = Form.useWatch('mostrarInfoPago', form) ?? false;

  useEffect(() => {
    if (!rifaId) return;
    fetchAdminRifa(rifaId)
      .then(({ rifa: r }) => {
        setRifa(r);
        setFlierUrl(r.flierUrl);
        form.setFieldsValue({
          nombre: r.nombre,
          fechaSorteo: formatSorteoDate(r.fechaSorteo),
          premios: r.premios.length ? r.premios : [''],
          precio: r.precio,
          cantidadNumeros: r.cantidadNumeros,
          numerosPorFila: r.numerosPorFila,
          permitirRepetirTirada: r.permitirRepetirTirada,
          eliminarNumeroAnteriorSorteo: r.eliminarNumeroAnteriorSorteo,
          ventaCerrada: r.ventaCerrada,
          sorteoDesactivado: r.sorteoDesactivado,
          ganadoresNoReparticipan: r.ganadoresNoReparticipan,
          mostrarFlier: r.mostrarFlier,
          mostrarPremios: r.mostrarPremios,
          mostrarPrecio: r.mostrarPrecio,
          mostrarTitulo: r.mostrarTitulo,
          mostrarFechaSorteo: r.mostrarFechaSorteo,
          mostrarInfoPago: r.mostrarInfoPago,
          pagoAlias: r.pagoAlias,
          pagoWhatsapp: r.pagoWhatsapp,
          pagoDestinatario: r.pagoDestinatario,
        });
      })
      .finally(() => setLoading(false));
  }, [rifaId, form]);

  useEffect(() => {
    if (!permitirRepetir) {
      form.setFieldValue('eliminarNumeroAnteriorSorteo', false);
    }
  }, [permitirRepetir, form]);

  const onPreview = async () => {
    try {
      const v = await form.validateFields(['cantidadNumeros', 'numerosPorFila']);
      const cantidad = v.cantidadNumeros as number;
      const cols = v.numerosPorFila as number;
      setPreviewNumeros(
        Array.from({ length: cantidad }, (_, i) => ({ numero: i + 1, estado: 'libre' as const }))
      );
      setPreviewOpen(true);
      if (rifaId) {
        const live = await fetchAdminRifaNumeros(rifaId).catch(() => null);
        if (live) setPreviewNumeros(live.numeros);
      }
      void cols;
    } catch {
      /* validation */
    }
  };

  const onSave = async () => {
    if (!rifaId || !rifa) return;
    const v = await form.validateFields();
    const premios = (v.premios ?? []).map((p) => String(p).trim()).filter(Boolean);
    if (!premios.length) {
      message.error('Agregá al menos un premio.');
      return;
    }
    if (v.cantidadNumeros < minCantidadNumeros) {
      message.error(
        rifa.maxNumeroVendido > 0
          ? `La cantidad no puede ser menor que ${rifa.maxNumeroVendido} (máximo número vendido/reservado).`
          : 'La cantidad debe ser al menos 1.'
      );
      return;
    }
    const fechaIso = parseSorteoDateInput(v.fechaSorteo);
    if (!fechaIso) {
      message.error('Fecha inválida (dd/mm/aaaa)');
      return;
    }
    const nombre = String(v.nombre ?? '').trim();
    if (!nombre) {
      message.error('Ingresá el nombre de la rifa');
      return;
    }

    setSaving(true);
    try {
      await updateAdminRifa(rifaId, {
        nombre,
        fechaSorteo: fechaIso,
        precio: v.precio,
        cantidadNumeros: v.cantidadNumeros,
        numerosPorFila: v.numerosPorFila,
        permitirRepetirTirada: v.permitirRepetirTirada,
        eliminarNumeroAnteriorSorteo: v.permitirRepetirTirada
          ? v.eliminarNumeroAnteriorSorteo
          : false,
        ventaCerrada: v.ventaCerrada,
        sorteoDesactivado: rifa.activa ? v.sorteoDesactivado : rifa.sorteoDesactivado,
        ganadoresNoReparticipan: v.ganadoresNoReparticipan,
        premios,
        flierUrl,
        mostrarFlier: flierUrl ? v.mostrarFlier : false,
        mostrarPremios: v.mostrarPremios,
        mostrarPrecio: v.mostrarPrecio,
        mostrarTitulo: v.mostrarTitulo,
        mostrarFechaSorteo: v.mostrarFechaSorteo,
        mostrarInfoPago: v.mostrarInfoPago,
        pagoAlias: v.pagoAlias,
        pagoWhatsapp: v.pagoWhatsapp,
        pagoDestinatario: v.pagoDestinatario,
      });
      message.success('Rifa guardada');
      nav('/admin/rifas');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'nombre_duplicado') {
        message.error('Ya existe otra rifa con ese nombre');
      } else if (e instanceof ApiError && e.code === 'pago_campos_required') {
        message.error('Completá alias, WhatsApp y destinatario para mostrar información de pago.');
      } else if (e instanceof ApiError && e.code === 'cantidad_invalida') {
        message.error(
          rifa.maxNumeroVendido > 0
            ? `La cantidad no puede ser menor que ${rifa.maxNumeroVendido} (máximo número vendido/reservado).`
            : 'Cantidad de números inválida.'
        );
      } else {
        message.error('No se pudo guardar');
      }
    } finally {
      setSaving(false);
    }
  };

  const cols = Form.useWatch('numerosPorFila', form) ?? 10;
  const minCantidadNumeros = rifa ? Math.max(1, rifa.maxNumeroVendido) : 1;

  if (loading) {
    return <Skeleton active paragraph={{ rows: 12 }} />;
  }

  return (
    <>
      <Link to="/admin/rifas">← Volver a Rifas</Link>
      {rifa && (
        <Typography.Paragraph style={{ marginTop: 12, marginBottom: 16, fontSize: 13 }}>
          Editando rifa <strong>{rifa.nombre}</strong> {rifa.activa ? '(activa)' : ''}
        </Typography.Paragraph>
      )}
      <Form form={form} layout="vertical" disabled={!rifa}>
        <SectionHeader
          title="Nombre"
          required
          checkbox={
            <Form.Item name="mostrarTitulo" valuePropName="checked" noStyle>
              <Checkbox>Mostrar título</Checkbox>
            </Form.Item>
          }
        />
        <Form.Item
          name="nombre"
          required
          rules={[
            { required: true, whitespace: true, message: 'Ingresá el nombre de la rifa' },
            { max: 200, message: 'Máximo 200 caracteres' },
          ]}
          style={{ marginBottom: 16 }}
        >
          <Input placeholder="Nombre de la rifa" maxLength={200} showCount />
        </Form.Item>
        <SectionHeader
          title="Fecha de la rifa"
          checkbox={
            <Form.Item name="mostrarFechaSorteo" valuePropName="checked" noStyle>
              <Checkbox>Mostrar fecha del sorteo</Checkbox>
            </Form.Item>
          }
        />
        <Form.Item
          name="fechaSorteo"
          rules={sorteoDateFormRules()}
          extra="Solo informativo · formato dd/mm/aaaa"
          style={{ marginBottom: 16 }}
        >
          <Input placeholder="dd/mm/aaaa" inputMode="numeric" autoComplete="off" />
        </Form.Item>

        <SectionHeader
          title="Flier"
          checkbox={
            flierUrl ? (
              <Form.Item name="mostrarFlier" valuePropName="checked" noStyle>
                <Checkbox>Mostrar flier</Checkbox>
              </Form.Item>
            ) : undefined
          }
        />
        <Space direction="vertical" style={{ width: '100%', marginBottom: 16 }} size="middle">
          {flierUrl && (
            <img
              src={flierUrl}
              alt="Vista previa del flier"
              style={{ width: '100%', maxHeight: 280, objectFit: 'contain', borderRadius: 8 }}
            />
          )}
          <Space wrap>
            <Upload
              accept="image/jpeg,image/png,image/webp,image/gif"
              showUploadList={false}
              beforeUpload={(file) => {
                void readImageAsDataUrl(file)
                  .then((data) => {
                    setFlierUrl(data);
                    form.setFieldValue('mostrarFlier', true);
                    message.success('Imagen cargada');
                  })
                  .catch((e: Error) => {
                    if (e.message === 'tamano') {
                      message.error('La imagen es demasiado grande (máx. ~2,5 MB)');
                    } else if (e.message === 'formato') {
                      message.error('Formato no permitido (JPG, PNG, WebP o GIF)');
                    } else {
                      message.error('No se pudo leer la imagen');
                    }
                  });
                return false;
              }}
            >
              <Button icon={<UploadOutlined />}>{flierUrl ? 'Reemplazar imagen' : 'Subir imagen'}</Button>
            </Upload>
            {flierUrl && (
              <Button
                danger
                icon={<DeleteOutlined />}
                onClick={() => {
                  setFlierUrl(null);
                  form.setFieldValue('mostrarFlier', false);
                }}
              >
                Quitar
              </Button>
            )}
          </Space>
        </Space>

        <SectionHeader
          title="Premios"
          checkbox={
            <Form.Item name="mostrarPremios" valuePropName="checked" noStyle>
              <Checkbox>Mostrar premios</Checkbox>
            </Form.Item>
          }
        />
        <Form.List
          name="premios"
          rules={[
            {
              validator: async (_, values) => {
                const list = (values as string[] | undefined) ?? [];
                if (!list.map((p) => String(p).trim()).filter(Boolean).length) {
                  throw new Error('Al menos un premio');
                }
              },
            },
          ]}
        >
          {(fields, { add, remove }, { errors }) => (
            <>
              {fields.map((field) => (
                <Flex key={field.key} gap={8} align="baseline" style={{ marginBottom: 8 }}>
                  <Form.Item
                    {...field}
                    style={{ flex: 1, marginBottom: 0 }}
                    rules={[{ required: true, message: 'Descripción del premio' }]}
                  >
                    <Input placeholder="Descripción del premio" />
                  </Form.Item>
                  <Button
                    type="text"
                    danger
                    icon={<MinusCircleOutlined />}
                    aria-label="Eliminar premio"
                    disabled={fields.length <= 1}
                    onClick={() => remove(field.name)}
                  />
                </Flex>
              ))}
              <Button type="dashed" onClick={() => add('')} block icon={<PlusOutlined />}>
                Agregar premio
              </Button>
              <Form.ErrorList errors={errors} />
            </>
          )}
        </Form.List>

        <div style={{ marginTop: 16 }}>
          <SectionHeader
            title="Precio"
            checkbox={
              <Form.Item name="mostrarPrecio" valuePropName="checked" noStyle>
                <Checkbox>Mostrar precio</Checkbox>
              </Form.Item>
            }
          />
          <Form.Item name="precio" style={{ marginBottom: 0 }}>
            <Input.TextArea rows={3} placeholder="Ej: valor por número, promociones…" />
          </Form.Item>
        </div>

        <div style={{ marginTop: 16 }}>
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid #f0f0f0',
              background: '#fafafa',
            }}
          >
            <SectionHeader
              title="Gestión de pago"
              checkbox={
                <Form.Item name="mostrarInfoPago" valuePropName="checked" noStyle>
                  <Checkbox>Mostrar información de pago</Checkbox>
                </Form.Item>
              }
            />
            {mostrarInfoPago && (
              <Flex vertical gap={0} style={{ marginTop: 2 }}>
                <Flex gap={8} wrap="wrap" align="start">
                  <Form.Item
                    name="pagoAlias"
                    label="Alias bancario"
                    required
                    rules={[
                      { required: true, whitespace: true, message: 'Ingresá el alias bancario' },
                      { max: 120, message: 'Máximo 120 caracteres' },
                    ]}
                    style={{ flex: '1 1 160px', marginBottom: 8, minWidth: 0 }}
                  >
                    <Input size="small" placeholder="Ej: mi.rifa.tyt" maxLength={120} />
                  </Form.Item>
                  <Form.Item
                    name="pagoWhatsapp"
                    label="Whatsapp"
                    required
                    rules={[
                      { required: true, whitespace: true, message: 'Ingresá el WhatsApp' },
                      { max: 40, message: 'Máximo 40 caracteres' },
                    ]}
                    style={{ flex: '1 1 160px', marginBottom: 8, minWidth: 0 }}
                  >
                    <Input size="small" placeholder="Ej: +54 9 11 1234-5678" maxLength={40} />
                  </Form.Item>
                </Flex>
                <Form.Item
                  name="pagoDestinatario"
                  label="Nombre del destinatario"
                  required
                  rules={[
                    {
                      required: true,
                      whitespace: true,
                      message: 'Ingresá el nombre del destinatario',
                    },
                    { max: 200, message: 'Máximo 200 caracteres' },
                  ]}
                  style={{ marginBottom: 0 }}
                >
                  <Input size="small" placeholder="Titular de la cuenta" maxLength={200} />
                </Form.Item>
              </Flex>
            )}
          </div>
        </div>

        <Form.Item
          name="cantidadNumeros"
          label="Cantidad de números"
          rules={[
            { required: true, type: 'number', min: minCantidadNumeros, message: 'Cantidad inválida' },
          ]}
          extra={
            rifa
              ? `Mínimo permitido: ${rifa.maxNumeroVendido} (máximo número vendido/reservado)`
              : undefined
          }
          style={{ marginTop: 16 }}
        >
          <InputNumber min={minCantidadNumeros} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="numerosPorFila"
          label="Números por fila (vista pública)"
          rules={[{ required: true, type: 'number', min: 4, max: 15 }]}
        >
          <InputNumber min={4} max={15} style={{ width: '100%' }} />
        </Form.Item>

        <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
          Sorteo y venta
        </Typography.Text>
        <Form.Item name="ganadoresNoReparticipan" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Checkbox>Los números ganadores no pueden volver a participar</Checkbox>
        </Form.Item>
        <Form.Item name="permitirRepetirTirada" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Checkbox>Permitir repetir tirada</Checkbox>
        </Form.Item>
        <Form.Item name="eliminarNumeroAnteriorSorteo" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Checkbox disabled={!permitirRepetir}>
            Eliminar número anterior del sorteo (al repetir una tirada)
          </Checkbox>
        </Form.Item>
        <Form.Item name="ventaCerrada" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Checkbox>Cerrar venta de números</Checkbox>
        </Form.Item>
        {rifa?.activa && (
          <Form.Item name="sorteoDesactivado" valuePropName="checked" style={{ marginBottom: 16 }}>
            <Checkbox>Desactivar sorteo</Checkbox>
          </Form.Item>
        )}

        <Button block style={{ marginBottom: 10 }} onClick={() => void onPreview()}>
          Previsualizar grilla
        </Button>
        <Button type="primary" block loading={saving} onClick={() => void onSave()}>
          Guardar cambios
        </Button>
      </Form>
      <Modal
        title="Previsualización de grilla"
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        footer={null}
        width={440}
      >
        <Typography.Paragraph type="secondary">
          Vista de layout; estados reales en la rifa guardada.
        </Typography.Paragraph>
        <NumberGrid
          numeros={previewNumeros}
          cols={cols}
          ventaCerrada={false}
          onCellClick={() => {}}
        />
      </Modal>
    </>
  );
}