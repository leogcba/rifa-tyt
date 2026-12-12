import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { Layout, Tag } from 'antd';
import { apiUrl } from './lib/env';
import { AdminHome } from './pages/AdminHome';
import { PublicHome } from './pages/PublicHome';

const { Header, Content } = Layout;

export function App() {
  const [apiStatus, setApiStatus] = useState<string>('…');

  useEffect(() => {
    fetch(apiUrl('/api/health'))
      .then((r) => r.json())
      .then((d) => setApiStatus(d.ok ? 'API ok' : 'API error'))
      .catch(() => setApiStatus('API no alcanzable (¿wrangler dev?)'));
  }, []);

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
        <Link to="/" style={{ color: 'inherit', fontWeight: 700, fontSize: 16 }}>
          Rifa TyT
        </Link>
        <Tag color={apiOk ? 'success' : 'warning'} style={{ margin: 0 }}>
          {apiStatus}
        </Tag>
      </Header>
      <Content style={{ padding: '24px 16px' }}>
        <div style={{ maxWidth: 480, margin: '0 auto' }}>
          <Routes>
            <Route path="/" element={<PublicHome />} />
            <Route path="/admin/*" element={<AdminHome />} />
          </Routes>
        </div>
      </Content>
    </Layout>
  );
}