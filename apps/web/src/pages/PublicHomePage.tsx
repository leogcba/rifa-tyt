import { CopyOutlined, UserSwitchOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Drawer, Flex, List, Space, Tag, Typography, message } from 'antd';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { isValidDni } from '../lib/dni';
import { formatSorteoDate } from '../lib/formatDate';
import {
  clearPendingReserveNum,
  getPendingReserveNum,
  setPendingReserveNum,
} from '../lib/pendingReserve';
import {
  patchAfterLogout,
  patchAfterReserve,
  patchNumeroEstado,
  patchSession,
} from '../lib/patchPublicHome';
import type { EstadoNumero, OAuthProvider, PublicHomeResponse, PublicSession } from '../api/types';
import { NumberGrid } from '../components/NumberGrid';
import { SocialLoginModal } from '../components/SocialLoginModal';
import { WhatsAppIcon } from '../components/WhatsAppIcon';
import { whatsAppChatUrl } from '../lib/whatsappLink';

function socioLabel(apellido: string, nombre: string, dni: string) {
  return `${apellido}, ${nombre} (${dni})`;
}

export function PublicHomePage() {
  const [data, setData] = useState<PublicHomeResponse | null>(null);
  const [booting, setBooting] = useState(true);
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
  const [reserving, setReserving] = useState(false);
  const [pagoPulseToken, setPagoPulseToken] = useState(0);
  const userCardRef = useRef<HTMLDivElement>(null);

  const scrollToUserCard = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        userCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }, []);

  /** Solo muestra skeleton en la carga inicial; el resto de refrescos son en silencio. */
  const refreshHome = useCallback(async (opts?: { initial?: boolean }) => {
    const initial = opts?.initial ?? false;
    if (initial) setBooting(true);
    try {
      const home = await fetchPublicHome();
      setData(home);
    } catch {
      if (initial) message.error('No se pudo cargar la rifa');
    } finally {
      if (initial) setBooting(false);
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
      void refreshHome().then(() => {
        const pending = getPendingReserveNum();
        if (ret.needsDni) {
          setLoginOpen(true);
          setNeedsDni(true);
          setLoginContext('reserve');
          if (pending != null) setPendingNum(pending);
        } else {
          message.success('Sesión iniciada');
          if (pending != null) {
            openReserveSheet(pending);
            clearPendingReserveNum();
            setPendingNum(null);
          }
        }
      });
    } else if (ret?.error) {
      message.error(`Login: ${ret.error}`);
      void refreshHome({ initial: true });
    } else {
      void refreshHome({ initial: true });
    }
  }, [refreshHome]);

  const session = data?.session ?? null;
  const raffle = data?.raffle;

  const numerosConPremio = useMemo(() => {
    const set = new Set<number>();
    for (const p of raffle?.premios ?? []) {
      if (p.ganador?.numero != null) set.add(p.ganador.numero);
    }
    return set;
  }, [raffle?.premios]);

  const openReserveSheet = (num: number) => {
    setSheet({
      num,
      title: `Número ${num}`,
      body: 'Este número está disponible para reservar.',
      canReserve: true,
    });
  };

  const openLogin = (ctx: 'reserve' | 'switch', num?: number) => {
    setLoginContext(ctx);
    const n = num ?? null;
    setPendingNum(n);
    if (ctx === 'reserve' && n != null) setPendingReserveNum(n);
    else if (ctx === 'switch') clearPendingReserveNum();
    setNeedsDni(false);
    setPendingProvider(null);
    setLoginOpen(true);
  };

  const applyReserve = async (num: number, sess: PublicSession) => {
    await reservarNumero(num);
    setData((prev) => (prev ? patchAfterReserve(prev, num, sess) : prev));
    setPagoPulseToken((t) => t + 1);
    message.success(`Número ${num} reservado`);
    scrollToUserCard();
  };

  const openGanadorSheet = (numero: number): boolean => {
    if (!raffle) return false;
    const wins = raffle.premios.filter((p) => p.ganador?.numero === numero);
    if (!wins.length) return false;
    const g = wins[0].ganador!;
    const premioLines = wins.map((p) => `• ${p.descripcion}`).join('\n');
    setSheet({
      num: numero,
      title: `Número ${numero} — Ganador`,
      body: `${wins.length > 1 ? 'Premios' : 'Premio'}:\n${premioLines}\n\nGanador: ${g.apellido}, ${g.nombre}`,
      canReserve: false,
    });
    return true;
  };

  const handleCell = async (numero: number, estado: EstadoNumero) => {
    if (openGanadorSheet(numero)) return;

    if (estado === 'libre' && raffle && !raffle.ventaCerrada) {
      try {
        const det = await fetchNumeroDetalle(numero);
        if (det.estado !== 'libre') {
          setData((prev) => (prev ? patchNumeroEstado(prev, numero, det.estado) : prev));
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
    if (!sheet?.canReserve || reserving) return;
    const num = sheet.num;
    if (!session?.dni) {
      setSheet(null);
      openLogin('reserve', num);
      return;
    }
    setReserving(true);
    try {
      setSheet(null);
      clearPendingReserveNum();
      setPendingNum(null);
      await applyReserve(num, session);
    } catch (e) {
      if (e instanceof ApiError) message.error(e.code);
      else message.error('Error al reservar');
    } finally {
      setReserving(false);
    }
  };

  const afterSession = async (s: PublicSession, num: number | null) => {
    setLoginOpen(false);
    setNeedsDni(false);
    const reserveNum = num ?? getPendingReserveNum();
    setPendingNum(null);
    if (!data) {
      await refreshHome();
    }
    setData((prev) => (prev ? patchSession(prev, s) : prev));
    if (reserveNum != null && s.dni) {
      openReserveSheet(reserveNum);
      clearPendingReserveNum();
    }
  };

  const onOAuth = (provider: OAuthProvider) => {
    if (loginContext === 'reserve' && pendingNum != null) {
      setPendingReserveNum(pendingNum);
    }
    startOAuthLogin(provider, { context: loginContext, returnTo: '/' });
  };

  const onProvider = async (provider: OAuthProvider) => {
    if (!mockAuth) return;
    try {
      const res = await mockLogin(provider);
      if (!res.session.dni) {
        setPendingProvider(provider);
        setNeedsDni(true);
        setData((prev) => (prev ? patchSession(prev, res.session) : prev));
        return;
      }
      await afterSession(res.session, pendingNum);
    } catch {
      message.error('Error de login');
    }
  };

  const onDniStep = async (dni: string, apellido?: string, nombre?: string) => {
    if (!isValidDni(dni)) {
      message.warning('El DNI debe tener 7 u 8 dígitos');
      return;
    }
    try {
      const res = await completeDni(dni, apellido, nombre);
      await afterSession(res.session, pendingNum);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'name_required') {
        message.warning('Completá apellido y nombre para socios nuevos.');
      } else message.error('No se pudo vincular el DNI');
      throw e;
    }
  };

  const onChangeUser = async () => {
    await logout();
    setData((prev) => (prev ? patchAfterLogout(prev) : prev));
    openLogin('switch');
  };

  if (booting && !data) {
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
  const misNumeros = data?.misNumeros ?? [];
  const misReservados = misNumeros.filter((n) => n.estado === 'reservado');
  const misPagados = misNumeros.filter((n) => n.estado === 'pagado');
  const infoPago = raffle.infoPago;
  const showPagoReserva =
    Boolean(session?.dni) && misReservados.length > 0 && raffle.mostrarInfoPago && infoPago;
  const whatsappUrl = infoPago ? whatsAppChatUrl(infoPago.whatsapp) : null;

  const copyPagoAlias = async () => {
    if (!infoPago) return;
    try {
      await navigator.clipboard.writeText(infoPago.alias);
      message.success('Alias copiado');
    } catch {
      message.error('No se pudo copiar el alias');
    }
  };

  return (
    <>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <div>
          {raffle.mostrarTitulo && (
            <Typography.Title level={3} style={{ marginTop: 0, marginBottom: 4 }}>
              {raffle.nombre}
            </Typography.Title>
          )}
          {(raffle.mostrarFechaSorteo || raffle.ventaCerrada) && (
            <Typography.Text type="secondary">
              {raffle.mostrarFechaSorteo && <>Sorteo: {formatSorteoDate(raffle.fechaSorteo)}</>}
              {raffle.mostrarFechaSorteo && raffle.ventaCerrada && ' · '}
              {raffle.ventaCerrada && 'Venta cerrada'}
            </Typography.Text>
          )}
        </div>

        {raffle.mostrarFlier && raffle.flierUrl && (
          <div className="pub-flier-wrap">
            <img className="pub-flier" src={raffle.flierUrl} alt={`Flier ${raffle.nombre}`} />
          </div>
        )}

        {session?.dni && (() => {
          const sinNumeros = misReservados.length === 0 && misPagados.length === 0;

          const numPills = (nums: typeof misNumeros, color: 'gold' | 'red') => (
            <Flex wrap gap={6}>
              {nums.map((n) => (
                <Tag key={n.numero} color={color}>
                  #{n.numero}
                </Tag>
              ))}
            </Flex>
          );

          return (
            <div ref={userCardRef} className="pub-user-card-anchor">
            <Card
              size="small"
              title={socioLabel(session.apellido ?? '', session.nombre ?? '', session.dni)}
              extra={
                <Button
                  size="small"
                  type="default"
                  icon={<UserSwitchOutlined />}
                  onClick={() => void onChangeUser()}
                >
                  Cambiar usuario
                </Button>
              }
            >
              {sinNumeros ? (
                <Typography.Text type="secondary">Aún no has reservado números</Typography.Text>
              ) : (
                <div className="pub-user-num-lists">
                  {misReservados.length > 0 && (
                    <>
                      <Typography.Text type="secondary" className="pub-user-num-label">
                        Reservados
                      </Typography.Text>
                      {numPills(misReservados, 'gold')}
                      {showPagoReserva && infoPago && (
                        <div
                          key={pagoPulseToken ? `pago-pulse-${pagoPulseToken}` : 'pago-box'}
                          className={
                            pagoPulseToken
                              ? 'pub-pago-reserva-box pub-pago-reserva-box--pulse'
                              : 'pub-pago-reserva-box'
                          }
                        >
                          <Typography.Paragraph style={{ marginBottom: 12 }}>
                            Para confirmar la reserva, transferir el costo de los números a{' '}
                            <Typography.Text strong>{infoPago.destinatario}</Typography.Text>, al
                            siguiente alias:{' '}
                            <Button
                              type="default"
                              size="small"
                              icon={<CopyOutlined />}
                              onClick={() => void copyPagoAlias()}
                              aria-label={`Copiar alias ${infoPago.alias}`}
                              style={{ marginTop: 6, maxWidth: '100%' }}
                            >
                              <span className="pub-pago-alias-btn-text">{infoPago.alias}</span>
                            </Button>
                          </Typography.Paragraph>
                          <Button
                            type="primary"
                            block
                            className="pub-wa-comprobante-btn"
                            icon={<WhatsAppIcon />}
                            href={whatsappUrl ?? undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            disabled={!whatsappUrl}
                          >
                            Enviar comprobante
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                  {misPagados.length > 0 && (
                    <>
                      <Typography.Text type="secondary" className="pub-user-num-label">
                        Pagados
                      </Typography.Text>
                      {numPills(misPagados, 'red')}
                    </>
                  )}
                </div>
              )}
            </Card>
            </div>
          );
        })()}

        {raffle.mostrarPremios && (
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
        )}

        {raffle.mostrarPrecio && precio ? (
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
            numerosConPremio={numerosConPremio}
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
      >
        <Typography.Paragraph
          style={{ marginBottom: sheet?.canReserve ? 16 : 0, whiteSpace: 'pre-line' }}
        >
          {sheet?.body}
        </Typography.Paragraph>
        {sheet?.canReserve && !session?.dni && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message="Al reservar vas a iniciar sesión con tu cuenta social."
          />
        )}
        {sheet?.canReserve && (
          <Button
            type="primary"
            block
            size="large"
            loading={reserving}
            onClick={() => void confirmReserve()}
          >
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
          clearPendingReserveNum();
        }}
        onProvider={onProvider}
        onOAuth={onOAuth}
        onDniStep={onDniStep}
      />
    </>
  );
}