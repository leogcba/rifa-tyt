import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout, Tag } from 'antd';
import { useSiteConfig } from './context/SiteConfigContext';
import { apiUrl } from './lib/env';
import { PublicHomePage } from './pages/PublicHomePage';
import { AdminGate } from './pages/admin/AdminGate';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminLandingRedirect } from './pages/admin/AdminLandingRedirect';
import { AdminRifasPage } from './pages/admin/AdminRifasPage';
import { AdminRifaEditPage } from './pages/admin/AdminRifaEditPage';
import { AdminSorteoPage } from './pages/admin/AdminSorteoPage';
import { AdminUsuariosPage } from './pages/admin/AdminUsuariosPage';
import { AdminVendidosPage } from './pages/admin/AdminVendidosPage';
import { AdminConfiguracionPage } from './pages/admin/AdminConfiguracionPage';

const { Header, Content } = Layout;

function AppContent() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  const { titulo, iconoUrl } = useSiteConfig();
  const [apiStatus, setApiStatus] = useState<string>('…');

  useEffect(() => {
    if (!isAdmin) return;
    fetch(apiUrl('/api/health'))
      .then((r) => r.json())
      .then((d) => setApiStatus(d.ok ? 'API ok' : 'API error'))
      .catch(() => setApiStatus('API no alcanzable'));
  }, [isAdmin]);

  const apiOk = apiStatus === 'API ok';

  return (
    <Layout style={{ minHeight: '100dvh' }}>
      <Header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingInline: 16,
          borderBottom: '1px solid #f0f0f0',
        }}
      >
        <Link
          to="/"
          style={{
            color: 'inherit',
            fontWeight: 700,
            fontSize: 16,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          {iconoUrl && (
            <img
              src={iconoUrl}
              alt=""
              width={24}
              height={24}
              style={{ objectFit: 'contain', flexShrink: 0 }}
            />
          )}
          {titulo}
        </Link>
        {isAdmin && (
          <Tag color={apiOk ? 'success' : 'warning'} style={{ margin: 0 }}>
            {apiStatus}
          </Tag>
        )}
      </Header>
      <Content style={{ padding: isAdmin ? '24px 16px' : '12px 16px 24px' }}>
        <div style={{ maxWidth: isAdmin ? 920 : 480, margin: '0 auto' }}>
          <Routes>
            <Route path="/" element={<PublicHomePage />} />
            <Route path="/admin" element={<AdminGate />}>
              <Route element={<AdminLayout />}>
                <Route index element={<AdminLandingRedirect />} />
                <Route path="rifas" element={<AdminRifasPage />} />
                <Route path="rifas/:rifaId/editar" element={<AdminRifaEditPage />} />
                <Route path="rifas/:rifaId/vendidos" element={<AdminVendidosPage />} />
                <Route path="rifas/:rifaId/sorteo" element={<AdminSorteoPage />} />
                <Route path="usuarios" element={<AdminUsuariosPage />} />
                <Route path="configuracion" element={<AdminConfiguracionPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </Content>
    </Layout>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="*" element={<AppContent />} />
    </Routes>
  );
}