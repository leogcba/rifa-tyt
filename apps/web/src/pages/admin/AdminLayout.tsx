import { MenuOutlined } from '@ant-design/icons';
import { Button, Drawer, Layout, Menu } from 'antd';
import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';

const { Header, Content } = Layout;

export function AdminLayout() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  const key = loc.pathname.includes('/vendidos') ? 'vendidos' : 'rifas';

  return (
    <Layout style={{ background: 'transparent' }}>
      <Header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '0 0 12px',
          height: 'auto',
          lineHeight: 1.4,
          background: 'transparent',
        }}
      >
        <Button icon={<MenuOutlined />} onClick={() => setOpen(true)} aria-label="Menú" />
        <strong>Administración</strong>
      </Header>
      <Content>
        <Outlet />
      </Content>
      <Drawer title="Menú" placement="left" onClose={() => setOpen(false)} open={open}>
        <Menu
          selectedKeys={[key]}
          items={[
            { key: 'rifas', label: 'Rifas', onClick: () => nav('/admin/rifas') },
            { key: 'vendidos', label: 'Números vendidos', onClick: () => nav('/admin/vendidos') },
          ]}
        />
        <Link to="/" onClick={() => setOpen(false)} style={{ display: 'block', marginTop: 16 }}>
          Ir al sitio público
        </Link>
      </Drawer>
    </Layout>
  );
}