import { Alert, Card, Spin } from 'antd';
import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import {
  ApiError,
  completeDni,
  fetchAdminMe,
  fetchPublicConfig,
  logout,
  mockLogin,
} from '../../api/client';
import { SocialLoginModal } from '../../components/SocialLoginModal';
import type { OAuthProvider } from '../../api/types';

export function AdminGate() {
  const [status, setStatus] = useState<'loading' | 'denied' | 'ok'>('loading');
  const [mockAuth, setMockAuth] = useState(false);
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
    fetchPublicConfig().then((c) => setMockAuth(c.mockAuth));
    check();
  }, []);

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

  const onDni = async (dni: string) => {
    await completeDni(dni);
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
          context="admin"
          needsDni={needsDni}
          onCancel={async () => {
            await logout();
            setLoginOpen(false);
          }}
          onProvider={onProvider}
          onDniStep={onDni}
        />
      </>
    );
  }

  return <Outlet />;
}