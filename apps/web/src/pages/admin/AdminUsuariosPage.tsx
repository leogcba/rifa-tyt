import { Button, Card, Form, Input, List, Typography, message } from 'antd';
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
      if (me.role !== 'super') return;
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

  if (!booting && !isSuper) {
    return (
      <Card title="Usuarios">
        <Typography.Paragraph>
          Solo el SuperAdministrador puede gestionar administradores.
        </Typography.Paragraph>
        <Link to="/admin/rifas">Volver a Rifas</Link>
      </Card>
    );
  }

  return (
    <Card title="Usuarios" loading={booting}>
      <Typography.Paragraph>
        <strong>SuperAdministrador</strong> (solo lectura)
      </Typography.Paragraph>
      <Typography.Paragraph copyable>{superEmail}</Typography.Paragraph>
      <Typography.Title level={5}>Administradores</Typography.Title>
      <List
        dataSource={admins}
        locale={{ emptyText: 'Sin administradores adicionales' }}
        renderItem={(a) => (
          <List.Item
            actions={[
              <Button
                key="del"
                danger
                type="link"
                onClick={async () => {
                  try {
                    await removeAdminUsuario(a.email);
                    setAdmins((prev) => prev.filter((x) => x.email !== a.email));
                    message.success('Administrador quitado');
                  } catch {
                    message.error('No se pudo quitar');
                  }
                }}
              >
                Quitar
              </Button>,
            ]}
          >
            {a.email}
          </List.Item>
        )}
      />
      <Form form={form} layout="inline" style={{ marginTop: 16 }} onFinish={() => void onAdd()}>
        <Form.Item name="email" rules={[{ required: true, type: 'email' }]}>
          <Input placeholder="email@ejemplo.org" />
        </Form.Item>
        <Button type="primary" htmlType="submit">
          Agregar
        </Button>
      </Form>
    </Card>
  );
}