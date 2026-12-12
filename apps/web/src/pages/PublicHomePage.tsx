import { Alert, Button, Card, Descriptions, Drawer, Flex, List, Space, Tag, Typography, message } from 'antd';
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

  const onDniStep = async (dni: string, apellido?: string, nombre?: string) => {
    if (!/^\d{7,8}$/.test(dni)) {
      message.warning('DNI inválido');
      return;
    }
    try {
      const res = await completeDni(dni, apellido, nombre);
      await afterSession(res.session, pendingNum);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'name_required') {
        message.warning('Completá apellido y nombre para socios nuevos.');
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
        <Alert type="info" showIcon message="No hay rifa activa en este momento." />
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
          <Card size="small" title="Tu usuario">
            <Descriptions size="small" column={1}>
              <Descriptions.Item label="Socio">
                {session.apellido}, {session.nombre}
              </Descriptions.Item>
              <Descriptions.Item label="DNI">{session.dni}</Descriptions.Item>
            </Descriptions>
            {data?.misNumeros && data.misNumeros.length > 0 && (
              <Flex wrap gap={4} style={{ marginTop: 8 }}>
                {data.misNumeros.map((n) => (
                  <Tag key={n.numero} color={n.estado === 'pagado' ? 'red' : 'gold'}>
                    #{n.numero} {n.estado === 'pagado' ? 'pagado' : 'reservado'}
                  </Tag>
                ))}
              </Flex>
            )}
            <Button block style={{ marginTop: 12 }} onClick={() => void onChangeUser()}>
              Cambiar usuario
            </Button>
          </Card>
        )}

        <Card title="Premios" size="small">
          <List
            size="small"
            dataSource={raffle.premios}
            renderItem={(p) => (
              <List.Item style={{ display: 'block', paddingInline: 0 }}>
                <Typography.Text>{p.descripcion}</Typography.Text>
                {p.ganador && (
                  <Typography.Paragraph type="secondary" style={{ marginBottom: 0, marginTop: 4 }}>
                    Ganador: <strong>#{p.ganador.numero}</strong> · {p.ganador.apellido},{' '}
                    {p.ganador.nombre}
                  </Typography.Paragraph>
                )}
              </List.Item>
            )}
          />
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

      <Drawer
        open={!!sheet}
        title={sheet?.title}
        placement="bottom"
        height="auto"
        onClose={() => setSheet(null)}
        styles={{ body: { paddingBottom: 24 } }}
        extra={
          sheet?.canReserve ? (
            <Button type="primary" onClick={() => void confirmReserve()}>
              Reservar
            </Button>
          ) : null
        }
      >
        <Typography.Paragraph style={{ marginBottom: sheet?.canReserve ? 16 : 0 }}>
          {sheet?.body}
        </Typography.Paragraph>
        {sheet?.canReserve && session?.dni && (
          <Descriptions size="small" column={1} bordered style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Socio">
              {session.apellido}, {session.nombre}
            </Descriptions.Item>
            <Descriptions.Item label="DNI">{session.dni}</Descriptions.Item>
          </Descriptions>
        )}
        {sheet?.canReserve && !session?.dni && (
          <Alert type="info" showIcon message="Al reservar vas a iniciar sesión con tu cuenta social." />
        )}
        {sheet?.canReserve && (
          <Button type="primary" block size="large" onClick={() => void confirmReserve()}>
            {session?.dni ? 'Confirmar reserva' : 'Reservar'}
          </Button>
        )}
      </Drawer>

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