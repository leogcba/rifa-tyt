import { PlusOutlined } from '@ant-design/icons';
import { Button, Card, Modal, Space, Table, Tag, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  activarAdminRifa,
  createAdminRifa,
  deleteAdminRifa,
  desactivarAdminRifa,
  fetchAdminRifas,
} from '../../api/client';
import type { RifaListItem } from '../../api/types';

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function AdminRifasPage() {
  const [rifas, setRifas] = useState<RifaListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const nav = useNavigate();

  const reload = () =>
    fetchAdminRifas()
      .then((r) => setRifas(r.rifas))
      .finally(() => setLoading(false));

  useEffect(() => {
    void reload();
  }, []);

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
              onClick={() =>
                desactivarAdminRifa(r.id)
                  .then(reload)
                  .catch(() => message.error('Error'))
              }
            >
              Desactivar
            </Button>
          ) : (
            <Button
              size="small"
              type="primary"
              onClick={() =>
                activarAdminRifa(r.id)
                  .then(reload)
                  .catch(() => message.error('Error'))
              }
            >
              Activar
            </Button>
          )}
          {!r.activa && (
            <Button
              size="small"
              danger
              type="link"
              onClick={() =>
                Modal.confirm({
                  title: 'Dar de baja la rifa',
                  content: 'Se eliminarán todos los datos de esta rifa.',
                  okButtonProps: { danger: true },
                  onOk: () =>
                    deleteAdminRifa(r.id)
                      .then(reload)
                      .catch(() => message.error('No se pudo eliminar')),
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
        loading={loading}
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