import { Card, List, Modal, Space, Tag, Typography, message, Button } from 'antd';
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

  return (
    <Card
      title="Rifas"
      loading={loading}
      extra={
        <Button type="primary" onClick={() => void onNueva()}>
          Nueva rifa
        </Button>
      }
    >
      <List
        dataSource={rifas}
        renderItem={(r) => (
          <List.Item
            style={r.activa ? { background: 'rgba(22,119,255,0.06)', borderRadius: 8 } : undefined}
            actions={[
              <Link key="v" to={`/admin/rifas/${r.id}/vendidos`}>
                Números vendidos
              </Link>,
              <Link key="s" to={`/admin/rifas/${r.id}/sorteo`}>
                Sorteo
              </Link>,
              <Link key="e" to={`/admin/rifas/${r.id}/editar`}>
                Editar
              </Link>,
            ]}
          >
            <List.Item.Meta
              title={
                <Space wrap>
                  {r.nombre}
                  {r.activa && <Tag color="blue">Activa</Tag>}
                  {r.ventaCerrada && <Tag>Venta cerrada</Tag>}
                </Space>
              }
              description={`Sorteo ${formatDate(r.fechaSorteo)} · ${r.cantidadNumeros} números`}
            />
            <Space direction="vertical" align="end">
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
                      content: 'Se eliminarán datos de la rifa. ¿Continuar?',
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
          </List.Item>
        )}
      />
      {!rifas.length && !loading && (
        <Typography.Paragraph type="secondary">No hay rifas todavía.</Typography.Paragraph>
      )}
    </Card>
  );
}