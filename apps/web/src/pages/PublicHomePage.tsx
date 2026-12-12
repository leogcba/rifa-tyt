import { Alert, Card, Modal, Space, Tag, Typography, message } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import {
  ApiError,
  completeDni,
  fetchNumeroDetalle,
  fetchPublicConfig,
  fetchPublicHome,
  logout,
  mockLogin,
  reservarNumero,
  startOAuthLogin,
} from '../api/client';
import { consumeOAuthReturn } from '../lib/oauthReturn';
import type { EstadoNumero, OAuthProvider, PublicHomeResponse, PublicSession } from '../api/types';
import { NumberGrid } from '../components/NumberGrid';
import { SocialLoginModal } from '../components/SocialLoginModal';

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function socioLabel(apellido: string, nombre: string, dni: string) {
  return `${apellido}, ${nombre} (${dni})`;
}

export function PublicHomePage() {
  const [data, setData] = useState<PublicHomeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [mockAuth, setMockAuth] = useState(false);
  const [oauthEnabled, setOauthEnabled] = useState(false);
  const [enabledProviders, setEnabledProviders] = useState<OAuthProvider[]>([]);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginContext, setLoginContext] = useState<'reserve' | 'switch'>('reserve');
  const [needsDni, setNeedsDni] = useState(false);
  const [pendingProvider, setPendingProvider] = useState<OAuthProvider | null>(null);
  const [pendingNum, setPendingNum] = useState<number | null>(null);
  const [sheet, setSheet] = useState<{ num: number; title: string; body: string; canReserve: boolean } | null>(
    null
  );

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const home = await fetchPublicHome();
      setData(home);
    } catch {
      message.error('No se pudo cargar la rifa');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPublicConfig().then((c) => {
      setMockAuth(c.mockAuth);
      setOauthEnabled(c.oauthEnabled);
      setEnabledProviders(c.oauthProviders);
    });
    const ret = consumeOAuthReturn();
    if (ret?.ok) {
      reload().then(() => {
        if (ret.needsDni) {
          setLoginOpen(true);
          setNeedsDni(true);
        } else {
          message.success('Sesión iniciada');
        }
      });
    } else if (ret?.error) {
      message.error(`Login: ${ret.error}`);
    } else {
      reload();
    }
  }, [reload]);

  const session = data?.session ?? null;
  const raffle = data?.raffle;

  const openLogin = (ctx: 'reserve' | 'switch', num?: number) => {
    setLoginContext(ctx);
    setPendingNum(num ?? null);
    setNeedsDni(false);
    setPendingProvider(null);
    setLoginOpen(true);
  };

  const handleCell = async (numero: number, estado: EstadoNumero) => {
    if (estado === 'libre' && raffle && !raffle.ventaCerrada) {
      try {
        const det = await fetchNumeroDetalle(numero);
        if (det.estado !== 'libre') {
          await reload();
          return;
        }
        setSheet({
          num: numero,
          title: `Número ${numero}`,
          body: 'Este número está disponible para reservar.',
          canReserve: true,
        });
      } catch {
        message.error('No se pudo consultar el número');
      }
      return;
    }
    try {
      const det = await fetchNumeroDetalle(numero);
      if (det.estado === 'libre') {
        setSheet({
          num: numero,
          title: `Número ${numero}`,
          body: raffle?.ventaCerrada ? 'La venta de números está cerrada.' : 'Número disponible.',
          canReserve: false,
        });
        return;
      }
      const who = det.socio
        ? socioLabel(det.socio.apellido, det.socio.nombre, det.socio.dni)
        : `DNI ${det.socio}`;
      setSheet({
        num: numero,
        title: `Número ${numero}`,
        body:
          det.estado === 'pagado' ? `Comprado por: ${who}` : `Reservado por: ${who}`,
        canReserve: false,
      });
    } catch {
      message.error('No se pudo consultar el número');
    }
  };

  const confirmReserve = async () => {
    if (!sheet?.canReserve) return;
    const num = sheet.num;
    setSheet(null);
    if (!session?.dni) {
      openLogin('reserve', num);
      return;
    }
    try {
      await reservarNumero(num);
      message.success(`Número ${num} reservado`);
      await reload();
    } catch (e) {
      if (e instanceof ApiError) message.error(e.code);
      else message.error('Error al reservar');
    }
  };

  const afterSession = async (s: PublicSession, num: number | null) => {
    setLoginOpen(false);
    setNeedsDni(false);
    await reload();
    if (num != null && s.dni) {
      try {
        await reservarNumero(num);
        message.success(`Número ${num} reservado`);
        await reload();
      } catch (e) {
        if (e instanceof ApiError) message.error(e.code);
      }
    }
  };

  const onOAuth = (provider: OAuthProvider) => {
    startOAuthLogin(provider, { context: loginContext, returnTo: '/' });
  };

  const onProvider = async (provider: OAuthProvider) => {
    if (!mockAuth) return;
    try {
      const res = await mockLogin(provider);
      if (!res.session.dni) {
        setPendingProvider(provider);
        setNeedsDni(true);
        return;
      }
      await afterSession(res.session, pendingNum);
    } catch {
      message.error('Error de login');
    }
  };

  const onDniStep = async (dni: string) => {
    if (!/^\d{7,8}$/.test(dni)) {
      message.warning('DNI inválido');
      return;
    }
    try {
      const res = await completeDni(dni);
      await afterSession(res.session, pendingNum);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'name_required') {
        message.warning('Socio nuevo: completar datos en una próxima versión');
      } else message.error('No se pudo vincular el DNI');
    }
  };

  const onChangeUser = async () => {
    await logout();
    await reload();
    openLogin('switch');
  };

  if (loading && !data) {
    return <Card loading />;
  }

  if (!raffle) {
    return (
      <Card>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          Rifa TyT
        </Typography.Title>
        <Typography.Text type="secondary">No hay rifa activa en este momento.</Typography.Text>
      </Card>
    );
  }

  const precio = raffle.precio?.trim();

  return (
    <>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <div>
          <Typography.Title level={3} style={{ marginBottom: 4 }}>
            {raffle.nombre}
          </Typography.Title>
          <Typography.Text type="secondary">
            Sorteo: {formatDate(raffle.fechaSorteo)} · {raffle.cantidadNumeros} números ·{' '}
            {raffle.numerosPorFila} por fila
            {raffle.ventaCerrada ? ' · Venta cerrada' : ''}
          </Typography.Text>
        </div>

        {session?.dni && (
          <Card size="small">
            <Typography.Text strong>
              {session.apellido}, {session.nombre}
            </Typography.Text>
            <br />
            <Typography.Text type="secondary">DNI {session.dni}</Typography.Text>
            {data?.misNumeros && data.misNumeros.length > 0 && (
              <div style={{ marginTop: 8 }}>
                {data.misNumeros.map((n) => (
                  <Tag key={n.numero} color={n.estado === 'pagado' ? 'red' : 'gold'}>
                    #{n.numero}
                  </Tag>
                ))}
              </div>
            )}
            <div style={{ marginTop: 12 }}>
              <button type="button" onClick={onChangeUser} style={{ width: '100%' }}>
                Cambiar usuario
              </button>
            </div>
          </Card>
        )}

        <Card title="Premios" size="small">
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {raffle.premios.map((p) => (
              <li key={p.orden} style={{ marginBottom: 8 }}>
                <span>{p.descripcion}</span>
                {p.ganador && (
                  <Typography.Text type="secondary">
                    Ganador: <strong>#{p.ganador.numero}</strong> · {p.ganador.apellido},{' '}
                    {p.ganador.nombre}
                  </Typography.Text>
                )}
              </li>
            ))}
          </ul>
        </Card>

        {precio ? (
          <Card title="Precio" size="small">
            <Typography.Paragraph style={{ margin: 0, whiteSpace: 'pre-line' }} type="secondary">
              {precio}
            </Typography.Paragraph>
          </Card>
        ) : null}

        <Card size="small">
          {raffle.ventaCerrada && (
            <Alert
              type="warning"
              message="Venta de números finalizada"
              style={{ marginBottom: 12 }}
              showIcon
            />
          )}
          <Space size="small" wrap style={{ marginBottom: 12, fontSize: 12 }}>
            <Tag color="green">Disponible</Tag>
            <Tag color="gold">Reservado</Tag>
            <Tag color="red">Pagado</Tag>
          </Space>
          <NumberGrid
            numeros={data?.numeros ?? []}
            cols={raffle.numerosPorFila}
            ventaCerrada={raffle.ventaCerrada}
            onCellClick={handleCell}
          />
          <Typography.Paragraph type="secondary" style={{ textAlign: 'center', marginTop: 12, marginBottom: 0 }}>
            {raffle.ventaCerrada
              ? 'La venta finalizó. Podés consultar números reservados o pagados.'
              : 'Tocá un número disponible para reservarlo.'}
          </Typography.Paragraph>
        </Card>
      </Space>

      <Modal
        open={!!sheet}
        title={sheet?.title}
        onCancel={() => setSheet(null)}
        onOk={sheet?.canReserve ? confirmReserve : undefined}
        okText="Reservar"
        cancelText="Cerrar"
        footer={sheet?.canReserve ? undefined : null}
      >
        {sheet?.body}
      </Modal>

      <SocialLoginModal
        open={loginOpen}
        mockAuth={mockAuth}
        oauthEnabled={oauthEnabled}
        enabledProviders={enabledProviders}
        context={loginContext}
        needsDni={needsDni}
        providerLabel={pendingProvider ?? undefined}
        onCancel={() => {
          setLoginOpen(false);
          setPendingNum(null);
        }}
        onProvider={onProvider}
        onOAuth={onOAuth}
        onDniStep={onDniStep}
      />
    </>
  );
}