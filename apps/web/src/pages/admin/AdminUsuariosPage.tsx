import { Button, Form, Input, Modal, Skeleton, Space, Tag, Typography, message } from 'antd';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  addAdminUsuario,
  fetchAdminMe,
  fetchAdminUsuarios,
  removeAdminUsuario,
} from '../../api/client';

export function AdminUsuariosPage() {
  const [superEmail, setSuperEmail] = useState('');
  const [admins, setAdmins] = useState<{ email: string; createdAt: string }[]>([]);
  const [booting, setBooting] = useState(true);
  const [isSuper, setIsSuper] = useState(false);
  const [form] = Form.useForm();

  const load = async (initial = false) => {
    if (initial) setBooting(true);
    try {
      const me = await fetchAdminMe();
      setIsSuper(me.role === 'super');
      const data = await fetchAdminUsuarios();
      setSuperEmail(data.superAdministratorEmail);
      setAdmins(data.administradores);
    } catch {
      if (initial) message.error('No se pudo cargar usuarios');
    } finally {
      if (initial) setBooting(false);
    }
  };

  useEffect(() => {
    void load(true);
  }, []);

  const onAdd = async () => {
    const email = String(form.getFieldValue('email') ?? '').trim().toLowerCase();
    if (!email) return;
    try {
      await addAdminUsuario(email);
      form.resetFields();
      setAdmins((prev) =>
        prev.some((a) => a.email.toLowerCase() === email)
          ? prev
          : [...prev, { email, createdAt: new Date().toISOString() }].sort((a, b) =>
              a.email.localeCompare(b.email)
            )
      );
      message.success('Administrador agregado');
    } catch {
      message.error('No se pudo agregar');
    }
  };

  if (booting) {
    return <Skeleton active paragraph={{ rows: 8 }} />;
  }

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <Typography.Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 13 }}>
        Solo el email se registra acá; nombre, apellido y DNI se completan al primer inicio de sesión
        social. El socio se identifica de forma única por <strong>DNI</strong> (varios perfiles sociales
        pueden compartir DNI).
      </Typography.Paragraph>

      <div className="admin-list-card admin-list-card-active">
        <Space wrap>
          <Typography.Text strong>{superEmail}</Typography.Text>
          <Tag color="blue">SuperAdministrador</Tag>
        </Space>
        <Typography.Paragraph type="secondary" className="admin-rifa-meta" style={{ marginBottom: 0 }}>
          Definido en la configuración del servidor. No se puede modificar ni eliminar.
        </Typography.Paragraph>
      </div>

      {admins.length ? (
        admins.map((a) => (
          <div key={a.email} className="admin-list-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <Space wrap>
                <Typography.Text strong>{a.email}</Typography.Text>
                <Tag>Administrador</Tag>
              </Space>
              {isSuper && (
                <Button
                  type="link"
                  danger
                  onClick={() =>
                    Modal.confirm({
                      title: 'Quitar administrador',
                      content: `¿Quitar acceso de administración a ${a.email}?`,
                      onOk: async () => {
                        try {
                          await removeAdminUsuario(a.email);
                          setAdmins((prev) => prev.filter((x) => x.email !== a.email));
                          message.success('Administrador quitado');
                        } catch {
                          message.error('No se pudo quitar');
                        }
                      },
                    })
                  }
                >
                  Quitar
                </Button>
              )}
            </div>
          </div>
        ))
      ) : (
        <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
          No hay otros administradores cargados.
        </Typography.Paragraph>
      )}

      {isSuper ? (
        <>
          <Typography.Text style={{ fontSize: 13 }}>Agregar administrador (email)</Typography.Text>
          <Form form={form} layout="inline" style={{ width: '100%', flexWrap: 'wrap' }} onFinish={() => void onAdd()}>
            <Form.Item name="email" rules={[{ required: true, type: 'email' }]} style={{ flex: 1, minWidth: 200 }}>
              <Input placeholder="persona@dominio.com" autoComplete="off" />
            </Form.Item>
            <Button type="primary" htmlType="submit">
              Agregar
            </Button>
          </Form>
        </>
      ) : (
        <Typography.Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 13 }}>
          Solo el SuperAdministrador puede agregar o quitar administradores.
        </Typography.Paragraph>
      )}

      <Link to="/admin/rifas">← Volver a Rifas</Link>
    </Space>
  );
}