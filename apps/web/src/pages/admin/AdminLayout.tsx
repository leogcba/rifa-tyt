import { MenuOutlined } from '@ant-design/icons';
import { Button, Drawer, Layout, Menu, Spin, Typography } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { fetchAdminRifa } from '../../api/client';

const { Header, Content } = Layout;

function useAdminSectionLabel(): { label: string; loading: boolean } {
  const loc = useLocation();
  const matchVendidos = useMatch('/admin/rifas/:rifaId/vendidos');
  const matchSorteo = useMatch('/admin/rifas/:rifaId/sorteo');
  const rifaId =
    matchVendidos?.params.rifaId ?? matchSorteo?.params.rifaId ?? undefined;
  const [rifaNombre, setRifaNombre] = useState('');
  const [loadingRifa, setLoadingRifa] = useState(false);

  useEffect(() => {
    if (!rifaId) {
      setRifaNombre('');
      return;
    }
    let cancelled = false;
    setLoadingRifa(true);
    fetchAdminRifa(rifaId)
      .then((r) => {
        if (!cancelled) setRifaNombre(r.rifa.nombre);
      })
      .catch(() => {
        if (!cancelled) setRifaNombre('');
      })
      .finally(() => {
        if (!cancelled) setLoadingRifa(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rifaId]);

  const label = useMemo(() => {
    if (loc.pathname === '/admin/rifas' || loc.pathname === '/admin') return 'Rifas';
    if (loc.pathname.startsWith('/admin/usuarios')) return 'Usuarios';
    if (loc.pathname.startsWith('/admin/configuracion')) return 'Configuración';
    if (matchVendidos) {
      return rifaNombre ? `Números vendidos · ${rifaNombre}` : 'Números vendidos';
    }
    if (matchSorteo) {
      return rifaNombre ? `Sorteo · ${rifaNombre}` : 'Sorteo';
    }
    if (loc.pathname.includes('/editar')) return 'Editar rifa';
    return 'Administración';
  }, [loc.pathname, matchVendidos, matchSorteo, rifaNombre]);

  return { label, loading: loadingRifa && !!rifaId };
}

export function AdminLayout() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  const { label: sectionLabel, loading: sectionLoading } = useAdminSectionLabel();

  const selectedMenuKey = useMemo(() => {
    if (loc.pathname === '/admin/rifas') return 'rifas';
    if (loc.pathname === '/admin/usuarios') return 'usuarios';
    if (loc.pathname === '/admin/configuracion') return 'configuracion';
    return undefined;
  }, [loc.pathname]);

  return (
    <Layout style={{ background: 'transparent' }}>
      <Header
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          padding: '0 0 12px',
          height: 'auto',
          lineHeight: 1.4,
          background: 'transparent',
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <Typography.Title level={4} style={{ margin: 0 }}>
            Administración
          </Typography.Title>
          {sectionLoading ? (
            <Spin size="small" style={{ marginTop: 4 }} />
          ) : (
            <Typography.Text type="secondary" style={{ fontSize: 13 }}>
              {sectionLabel}
            </Typography.Text>
          )}
        </div>
        <Button icon={<MenuOutlined />} onClick={() => setOpen(true)} aria-label="Menú de administración" />
      </Header>
      <Content>
        <Outlet />
      </Content>
      <Drawer title="Menú" placement="right" onClose={() => setOpen(false)} open={open}>
        <Menu
          selectedKeys={selectedMenuKey ? [selectedMenuKey] : []}
          items={[
            {
              key: 'rifas',
              label: 'Rifas',
              onClick: () => {
                setOpen(false);
                nav('/admin/rifas');
              },
            },
            {
              key: 'usuarios',
              label: 'Usuarios',
              onClick: () => {
                setOpen(false);
                nav('/admin/usuarios');
              },
            },
            {
              key: 'configuracion',
              label: 'Configuración',
              onClick: () => {
                setOpen(false);
                nav('/admin/configuracion');
              },
            },
          ]}
        />
      </Drawer>
    </Layout>
  );
}