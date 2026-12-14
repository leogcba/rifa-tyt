import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  MoreOutlined,
  PauseCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  TrophyOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { Button, Dropdown, Modal, Skeleton, Space, Tag, Typography, message } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ApiError,
  activarAdminRifa,
  createAdminRifa,
  desactivarAdminRifa,
  fetchAdminRifas,
} from '../../api/client';
import type { RifaListItem } from '../../api/types';
import { EliminarRifaModal } from '../../components/admin/EliminarRifaModal';
import { ReestablecerRifaModal } from '../../components/admin/ReestablecerRifaModal';
import { formatSorteoDate } from '../../lib/formatDate';
import { patchRifaActiva, patchRifaRemoved } from '../../lib/patchRifasList';

export function AdminRifasPage() {
  const [rifas, setRifas] = useState<RifaListItem[]>([]);
  const [booting, setBooting] = useState(true);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [resetTarget, setResetTarget] = useState<{ id: string; nombre: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; nombre: string } | null>(null);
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
    setCreating(true);
    try {
      const { id } = await createAdminRifa();
      if (!id) {
        message.error('La API no devolvió el id de la rifa');
        return;
      }
      nav(`/admin/rifas/${id}/editar`);
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.code === 'forbidden' || e.status === 403) {
          message.error('Tu cuenta no tiene permisos de administrador');
        } else if (e.code === 'api_unreachable') {
          message.error('No se pudo conectar con la API. ¿Está corriendo el servidor?');
        } else if (e.code === 'create_failed') {
          message.error('Error al crear la rifa en el servidor');
        } else {
          message.error(`No se pudo crear la rifa (${e.code})`);
        }
      } else {
        message.error('No se pudo crear la rifa');
      }
    } finally {
      setCreating(false);
    }
  };

  const buildMoreMenu = (r: RifaListItem): MenuProps => {
    const items: MenuProps['items'] = [
      {
        key: 'editar',
        icon: <EditOutlined />,
        label: 'Editar',
        onClick: () => nav(`/admin/rifas/${r.id}/editar`),
      },
    ];

    if (r.activa) {
      items.push({
        key: 'desactivar',
        icon: <PauseCircleOutlined />,
        label: 'Desactivar',
        disabled: rowBusy === `${r.id}-off`,
        onClick: () =>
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
          }),
      });
    } else {
      items.push(
        {
          key: 'activar',
          icon: <CheckCircleOutlined />,
          label: 'Activar',
          disabled: rowBusy === `${r.id}-on`,
          onClick: async () => {
            setRowBusy(`${r.id}-on`);
            try {
              await activarAdminRifa(r.id);
              setRifas((prev) => patchRifaActiva(prev, r.id, true));
            } catch {
              message.error('Error');
            } finally {
              setRowBusy(null);
            }
          },
        },
        {
          key: 'vendidos',
          icon: <UnorderedListOutlined />,
          label: 'Números vendidos',
          onClick: () => nav(`/admin/rifas/${r.id}/vendidos`),
        },
        {
          key: 'sorteo',
          icon: <TrophyOutlined />,
          label: 'Sorteo',
          onClick: () => nav(`/admin/rifas/${r.id}/sorteo`),
        }
      );
    }

    items.push(
      { type: 'divider' },
      {
        key: 'reestablecer',
        icon: <ReloadOutlined />,
        label: 'Reestablecer…',
        danger: true,
        onClick: () => setResetTarget({ id: r.id, nombre: r.nombre }),
      }
    );

    if (!r.activa) {
      items.push({
        key: 'eliminar',
        icon: <DeleteOutlined />,
        label: 'Eliminar',
        danger: true,
        onClick: () => setDeleteTarget({ id: r.id, nombre: r.nombre }),
      });
    }

    return { items };
  };

  if (booting) {
    return <Skeleton active paragraph={{ rows: 6 }} />;
  }

  return (
    <>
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
                <Space wrap align="center" size={[8, 4]}>
                  <Typography.Text strong className="admin-rifa-card-title">
                    {r.nombre}
                  </Typography.Text>
                  <Tag color={r.activa ? 'blue' : 'default'} className="admin-rifa-status-tag">
                    {r.activa ? 'Activa' : 'Inactiva'}
                  </Tag>
                </Space>
                <Typography.Paragraph type="secondary" className="admin-rifa-meta" style={{ marginBottom: 0 }}>
                  Sorteo {formatSorteoDate(r.fechaSorteo)} · {r.cantidadNumeros} núm. ·{' '}
                  {r.numerosPorFila ?? 10}/fila
                  {r.ventaCerrada ? ' · Venta cerrada' : ''}
                </Typography.Paragraph>
              </div>
              <div
                className={`admin-rifa-toolbar${r.activa ? '' : ' admin-rifa-toolbar-only-more'}`}
              >
                {r.activa && (
                  <>
                    <Button
                      type="primary"
                      className="admin-rifa-toolbar-vendidos"
                      icon={<UnorderedListOutlined />}
                      onClick={() => nav(`/admin/rifas/${r.id}/vendidos`)}
                    >
                      Números vendidos
                    </Button>
                    <Button
                      color="gold"
                      variant="solid"
                      className="admin-rifa-toolbar-sorteo"
                      icon={<TrophyOutlined />}
                      onClick={() => nav(`/admin/rifas/${r.id}/sorteo`)}
                    >
                      Sorteo
                    </Button>
                  </>
                )}
                <Dropdown menu={buildMoreMenu(r)} trigger={['click']} placement="bottomRight">
                  <Button
                    className="admin-rifa-toolbar-more"
                    icon={<MoreOutlined />}
                    aria-label="Más acciones"
                  />
                </Dropdown>
              </div>
            </div>
          </div>
        ))}

        <Button
          type="primary"
          block
          className="admin-rifa-alta-btn"
          icon={<PlusOutlined />}
          loading={creating}
          onClick={() => void onNueva()}
        >
          Alta de rifa
        </Button>
      </Space>

      <ReestablecerRifaModal
        open={!!resetTarget}
        rifaId={resetTarget?.id}
        rifaNombre={resetTarget?.nombre ?? ''}
        onClose={() => setResetTarget(null)}
        onSuccess={() => {
          message.success('Rifa reestablecida');
          void reload();
        }}
      />

      <EliminarRifaModal
        open={!!deleteTarget}
        rifaId={deleteTarget?.id}
        rifaNombre={deleteTarget?.nombre ?? ''}
        onClose={() => setDeleteTarget(null)}
        onSuccess={() => {
          if (deleteTarget) {
            setRifas((prev) => patchRifaRemoved(prev, deleteTarget.id));
          }
          message.success('Rifa eliminada');
          setDeleteTarget(null);
        }}
      />
    </>
  );
}