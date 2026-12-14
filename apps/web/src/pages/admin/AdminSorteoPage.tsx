import { PlayCircleOutlined, RedoOutlined } from '@ant-design/icons';
import { Button, Card, Empty, Skeleton, Space, Tag, Typography, message, Modal } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, ejecutarSorteo, fetchAdminSorteo } from '../../api/client';
import type { SorteoRifaView, TiradaSorteoView } from '../../api/types';
import { SorteoDrawModal } from '../../components/SorteoDrawModal';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { formatSorteoDate } from '../../lib/formatDate';
import { patchTiradaAfterDraw } from '../../lib/patchSorteo';

function hasValidWinner(t: TiradaSorteoView) {
  return (
    t.ganadorNumero != null &&
    t.sorteados.some((s) => s.estado === 'ganador' && s.numero === t.ganadorNumero)
  );
}

export function AdminSorteoPage() {
  const { sorteoDuracionSegundos } = useSiteConfig();
  const { rifaId } = useParams<{ rifaId: string }>();
  const [sorteo, setSorteo] = useState<SorteoRifaView | null>(null);
  const [booting, setBooting] = useState(true);
  const [drawBusy, setDrawBusy] = useState<number | null>(null);
  const [anim, setAnim] = useState<{
    premio: string;
    pool: number[];
    winner: { numero: number; apellido: string; nombre: string };
    orden: number;
    repeat: boolean;
    sorteadoAt: string;
  } | null>(null);

  const load = useCallback(async (initial = false) => {
    if (!rifaId) return;
    if (initial) setBooting(true);
    try {
      const { sorteo: s } = await fetchAdminSorteo(rifaId);
      setSorteo(s);
    } catch {
      if (initial) message.error('No se pudo cargar el sorteo');
    } finally {
      if (initial) setBooting(false);
    }
  }, [rifaId]);

  useEffect(() => {
    void load(true);
  }, [load]);

  const runDraw = (orden: number, repeat: boolean, tirada: TiradaSorteoView) => {
    if (!rifaId || !sorteo) return;
    const go = async () => {
      setDrawBusy(orden);
      try {
        const res = await ejecutarSorteo(rifaId, orden, repeat);
        setAnim({
          premio: res.premio,
          pool: res.pool,
          winner: { numero: res.numero, apellido: res.apellido, nombre: res.nombre },
          orden,
          repeat,
          sorteadoAt: res.sorteadoAt,
        });
      } catch (e) {
        const detail = e instanceof ApiError ? e.code : 'error';
        message.error(`No se pudo sortear (${detail})`);
      } finally {
        setDrawBusy(null);
      }
    };

    if (repeat) {
      Modal.confirm({
        title: 'Repetir tirada',
        content: (
          <>
            ¿Volver a sortear «{tirada.descripcion}»?
            {sorteo.eliminarNumeroAnteriorSorteo && tirada.ganadorNumero != null && (
              <Typography.Paragraph type="warning" style={{ marginTop: 8, marginBottom: 0 }}>
                El #{tirada.ganadorNumero} quedará anulado en esta tirada.
              </Typography.Paragraph>
            )}
          </>
        ),
        okText: 'Sortear',
        onOk: go,
      });
    } else {
      void go();
    }
  };

  if (!rifaId) return null;

  if (booting) {
    return <Skeleton active paragraph={{ rows: 6 }} />;
  }

  return (
    <>
      <Link to="/admin/rifas">← Volver a Rifas</Link>

      {sorteo?.sorteoDesactivado && (
        <Empty
          style={{ marginTop: 24 }}
          description="El sorteo está desactivado para esta rifa. Podés habilitarlo en Editar (rifa activa)."
        />
      )}

      {sorteo && !sorteo.sorteoDesactivado && (
        <Space direction="vertical" style={{ width: '100%', marginTop: 16 }} size="middle">
          <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Una tirada por premio, solo entre números <strong>pagados</strong> ({sorteo.paidCount}).
            {sorteo.permitirRepetirTirada ? ' Se permite repetir tirada.' : ''}
          </Typography.Paragraph>

          {sorteo.tiradas.map((t) => {
            const won = hasValidWinner(t);
            return (
              <Card
                key={t.tiradaId}
                size="small"
                type={won ? 'inner' : undefined}
                style={won ? { borderColor: '#52c41a' } : undefined}
              >
                <Typography.Text strong>{t.descripcion}</Typography.Text>
                {won ? (
                  <Typography.Paragraph style={{ marginBottom: 8 }}>
                    Ganador: <Tag color="success">#{t.ganadorNumero}</Tag>{' '}
                    {t.ganadorApellido}, {t.ganadorNombre}
                    <br />
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {formatSorteoDate(t.sorteadoAt)}
                    </Typography.Text>
                  </Typography.Paragraph>
                ) : (
                  <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
                    Sin tirar aún
                  </Typography.Paragraph>
                )}
                {t.sorteados.length > 0 && (
                  <Space wrap size={[4, 4]} style={{ marginBottom: 8 }}>
                    {t.sorteados.map((s, i) => (
                      <Tag
                        key={`${s.numero}-${i}`}
                        color={s.estado === 'ganador' ? 'success' : 'default'}
                      >
                        #{s.numero} ({s.estado})
                      </Tag>
                    ))}
                  </Space>
                )}
                <Space wrap>
                  {!won && (
                    <Button
                      type="primary"
                      icon={<PlayCircleOutlined />}
                      loading={drawBusy === t.orden}
                      onClick={() => runDraw(t.orden, false, t)}
                    >
                      Realizar tirada
                    </Button>
                  )}
                  {won && sorteo.permitirRepetirTirada && (
                    <Button
                      icon={<RedoOutlined />}
                      loading={drawBusy === t.orden}
                      onClick={() => runDraw(t.orden, true, t)}
                    >
                      Repetir tirada
                    </Button>
                  )}
                </Space>
              </Card>
            );
          })}
        </Space>
      )}

      <SorteoDrawModal
        open={!!anim}
        premio={anim?.premio ?? ''}
        pool={anim?.pool ?? []}
        winner={anim?.winner ?? { numero: 0, apellido: '', nombre: '' }}
        durationSeconds={sorteoDuracionSegundos}
        onClose={() => {
          if (anim && sorteo) {
            setSorteo((prev) =>
              prev
                ? patchTiradaAfterDraw(prev, anim.orden, {
                    numero: anim.winner.numero,
                    apellido: anim.winner.apellido,
                    nombre: anim.winner.nombre,
                    sorteadoAt: anim.sorteadoAt,
                    repeat: anim.repeat,
                  })
                : prev
            );
          }
          setAnim(null);
        }}
      />
    </>
  );
}