import { Alert, Card, Spin, message } from 'antd';
import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import {
  ApiError,
  completeDni,
  fetchAdminMe,
  fetchPublicConfig,
  logout,
  mockLogin,
  startOAuthLogin,
} from '../../api/client';
import { consumeOAuthReturn } from '../../lib/oauthReturn';
import { SocialLoginModal } from '../../components/SocialLoginModal';
import type { OAuthProvider } from '../../api/types';

export function AdminGate() {
  const [status, setStatus] = useState<'loading' | 'denied' | 'ok'>('loading');
  const [mockAuth, setMockAuth] = useState(false);
  const [oauthEnabled, setOauthEnabled] = useState(false);
  const [enabledProviders, setEnabledProviders] = useState<OAuthProvider[]>([]);
  const [loginOpen, setLoginOpen] = useState(false);
  const [needsDni, setNeedsDni] = useState(false);
  const [deniedMsg, setDeniedMsg] = useState('');

  const check = async () => {
    setStatus('loading');
    try {
      await fetchAdminMe();
      setStatus('ok');
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        setDeniedMsg(e.status === 403 ? 'Tu cuenta no está habilitada como administrador.' : 'Iniciá sesión.');
        setStatus('denied');
        setLoginOpen(true);
      } else {
        setDeniedMsg('Error al validar acceso.');
        setStatus('denied');
      }
    }
  };

  useEffect(() => {
    fetchPublicConfig().then((c) => {
      setMockAuth(c.mockAuth);
      setOauthEnabled(c.oauthEnabled);
      setEnabledProviders(c.oauthProviders);
    });
    const ret = consumeOAuthReturn();
    if (ret?.ok) {
      check().then(() => {
        if (ret.needsDni) {
          setLoginOpen(true);
          setNeedsDni(true);
        }
      });
    } else if (ret?.error) {
      message.error(`Login: ${ret.error}`);
      check();
    } else {
      check();
    }
  }, []);

  const onOAuth = (provider: OAuthProvider) => {
    startOAuthLogin(provider, { context: 'admin', returnTo: '/admin' });
  };

  const onProvider = async (provider: OAuthProvider) => {
    try {
      const res = await mockLogin(provider);
      if (!res.session.dni) {
        setNeedsDni(true);
        return;
      }
      setLoginOpen(false);
      setNeedsDni(false);
      await check();
    } catch {
      setDeniedMsg('Error de login');
    }
  };

  const onDni = async (dni: string, apellido?: string, nombre?: string) => {
    await completeDni(dni, apellido, nombre);
    setLoginOpen(false);
    setNeedsDni(false);
    await check();
  };

  if (status === 'loading') {
    return (
      <Card>
        <Spin />
      </Card>
    );
  }

  if (status === 'denied') {
    return (
      <>
        <Card>
          <Alert type="error" message="Acceso denegado" description={deniedMsg} />
        </Card>
        <SocialLoginModal
          open={loginOpen}
          mockAuth={mockAuth}
          oauthEnabled={oauthEnabled}
          enabledProviders={enabledProviders}
          context="admin"
          needsDni={needsDni}
          onCancel={async () => {
            await logout();
            setLoginOpen(false);
          }}
          onProvider={onProvider}
          onOAuth={onOAuth}
          onDniStep={onDni}
        />
      </>
    );
  }

  return <Outlet />;
}