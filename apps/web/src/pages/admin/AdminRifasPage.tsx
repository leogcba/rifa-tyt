import { Button, Modal, Skeleton, Space, Tag, Typography, message } from 'antd';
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
import { formatSorteoDate } from '../../lib/formatDate';
import { patchRifaActiva, patchRifaRemoved } from '../../lib/patchRifasList';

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

  if (booting) {
    return <Skeleton active paragraph={{ rows: 6 }} />;
  }

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <Typography.Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 13 }}>
        Puede haber cero o una rifa activa. Al activar otra, la actual se desactiva.
      </Typography.Paragraph>

      {!rifas.length && (
        <Typography.Paragraph type="secondary">No hay rifas — creá la primera.</Typography.Paragraph>
      )}

      {rifas.map((r) => (
        <div
          key={r.id}
          className={`admin-list-card${r.activa ? ' admin-list-card-active' : ''}`}
        >
          <div className="admin-rifa-card-inner">
            <div className="admin-rifa-card-meta">
              <Space wrap align="start">
                <Typography.Text strong>{r.nombre}</Typography.Text>
                <Tag color={r.activa ? 'blue' : undefined}>{r.activa ? 'Activa' : 'Inactiva'}</Tag>
              </Space>
              <Typography.Paragraph type="secondary" className="admin-rifa-meta" style={{ marginBottom: 0 }}>
                Sorteo {formatSorteoDate(r.fechaSorteo)} · {r.cantidadNumeros} núm. ·{' '}
                {r.numerosPorFila ?? 10}/fila
                {r.ventaCerrada ? ' · Venta cerrada' : ''}
              </Typography.Paragraph>
            </div>
            <Space direction="vertical" size={4} className="admin-rifa-actions">
              <Link to={`/admin/rifas/${r.id}/vendidos`}>
                <Button size="small" block>
                  Números vendidos
                </Button>
              </Link>
              <Link to={`/admin/rifas/${r.id}/sorteo`}>
                <Button size="small" block>
                  Sorteo
                </Button>
              </Link>
              {!r.activa && (
                <Button
                  size="small"
                  type="primary"
                  block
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
              <Link to={`/admin/rifas/${r.id}/editar`}>
                <Button size="small" block type="default">
                  Editar
                </Button>
              </Link>
              {r.activa && (
                <Button
                  size="small"
                  block
                  loading={rowBusy === `${r.id}-off`}
                  onClick={() =>
                    Modal.confirm({
                      title: 'Desactivar rifa',
                      content: '¿Dejar la rifa sin estado activo?',
                      onOk: async () => {
                        setRowBusy(`${r.id}-off`);
                        try {
                          await desactivarAdminRifa(r.id);
                          setRifas((prev) => patchRifaActiva(prev, r.id, false));
                        } catch {
                          message.error('Error');
                        } finally {
                          setRowBusy(null);
                        }
                      },
                    })
                  }
                >
                  Desactivar
                </Button>
              )}
              {!r.activa && (
                <Button
                  size="small"
                  block
                  danger
                  type="text"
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
          </div>
        </div>
      ))}

      <Button type="primary" block onClick={() => void onNueva()}>
        + Alta de rifa
      </Button>
    </Space>
  );
}