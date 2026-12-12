import { PlusOutlined } from '@ant-design/icons';
import { Button, Card, Modal, Space, Table, Tag, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  activarAdminRifa,
  createAdminRifa,
  deleteAdminRifa,
  desactivarAdminRifa,
  fetchAdminRifas,
} from '../../api/client';
import type { RifaListItem } from '../../api/types';
import { patchRifaActiva, patchRifaRemoved } from '../../lib/patchRifasList';

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function AdminRifasPage() {
  const [rifas, setRifas] = useState<RifaListItem[]>([]);
  const [booting, setBooting] = useState(true);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const nav = useNavigate();

  const reload = useCallback(async (initial = false) => {
    if (initial) setBooting(true);
    try {
      const r = await fetchAdminRifas();
      setRifas(r.rifas);
    } finally {
      if (initial) setBooting(false);
    }
  }, []);

  useEffect(() => {
    void reload(true);
  }, [reload]);

  const onNueva = async () => {
    try {
      const { id } = await createAdminRifa();
      nav(`/admin/rifas/${id}/editar`);
    } catch {
      message.error('No se pudo crear la rifa');
    }
  };

  const columns: ColumnsType<RifaListItem> = [
    {
      title: 'Rifa',
      dataIndex: 'nombre',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <Typography.Text strong={r.activa}>{r.nombre}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Sorteo {formatDate(r.fechaSorteo)} · {r.cantidadNumeros} números
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: 'Estado',
      width: 160,
      render: (_, r) => (
        <Space wrap>
          {r.activa && <Tag color="blue">Activa</Tag>}
          {r.ventaCerrada && <Tag>Venta cerrada</Tag>}
        </Space>
      ),
    },
    {
      title: 'Acciones',
      width: 320,
      render: (_, r) => (
        <Space wrap size="small">
          <Link to={`/admin/rifas/${r.id}/vendidos`}>Vendidos</Link>
          <Link to={`/admin/rifas/${r.id}/sorteo`}>Sorteo</Link>
          <Link to={`/admin/rifas/${r.id}/editar`}>Editar</Link>
          {r.activa ? (
            <Button
              size="small"
              loading={rowBusy === `${r.id}-off`}
              onClick={async () => {
                setRowBusy(`${r.id}-off`);
                try {
                  await desactivarAdminRifa(r.id);
                  setRifas((prev) => patchRifaActiva(prev, r.id, false));
                } catch {
                  message.error('Error');
                } finally {
                  setRowBusy(null);
                }
              }}
            >
              Desactivar
            </Button>
          ) : (
            <Button
              size="small"
              type="primary"
              loading={rowBusy === `${r.id}-on`}
              onClick={async () => {
                setRowBusy(`${r.id}-on`);
                try {
                  await activarAdminRifa(r.id);
                  setRifas((prev) => patchRifaActiva(prev, r.id, true));
                } catch {
                  message.error('Error');
                } finally {
                  setRowBusy(null);
                }
              }}
            >
              Activar
            </Button>
          )}
          {!r.activa && (
            <Button
              size="small"
              danger
              type="link"
              loading={rowBusy === `${r.id}-del`}
              onClick={() =>
                Modal.confirm({
                  title: 'Dar de baja la rifa',
                  content: 'Se eliminarán todos los datos de esta rifa.',
                  okButtonProps: { danger: true },
                  onOk: async () => {
                    setRowBusy(`${r.id}-del`);
                    try {
                      await deleteAdminRifa(r.id);
                      setRifas((prev) => patchRifaRemoved(prev, r.id));
                      message.success('Rifa eliminada');
                    } catch {
                      message.error('No se pudo eliminar');
                    } finally {
                      setRowBusy(null);
                    }
                  },
                })
              }
            >
              Baja
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title="Rifas"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => void onNueva()}>
          Nueva rifa
        </Button>
      }
    >
      <Table
        rowKey="id"
        loading={booting}
        columns={columns}
        dataSource={rifas}
        pagination={false}
        size="middle"
        rowClassName={(r) => (r.activa ? 'rifa-row-activa' : '')}
        locale={{ emptyText: 'No hay rifas — creá la primera.' }}
      />
    </Card>
  );
}