import { AppleOutlined, GoogleOutlined, WindowsOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, Modal, Space, Typography, message } from 'antd';
import { ApiError } from '../api/client';
import { useEffect, useState, type ReactNode } from 'react';
import { fetchSocioPreview } from '../api/client';
import { dniFormRules, dniInputProps, isValidDni, normalizeDniInput } from '../lib/dni';
import type { OAuthProvider } from '../api/types';

type Props = {
  open: boolean;
  mockAuth: boolean;
  oauthEnabled: boolean;
  enabledProviders: OAuthProvider[];
  context: 'reserve' | 'admin' | 'switch';
  onCancel: () => void;
  onProvider: (provider: OAuthProvider) => Promise<void>;
  onOAuth: (provider: OAuthProvider) => void;
  onDniStep: (dni: string, apellido?: string, nombre?: string) => Promise<void>;
  needsDni: boolean;
  providerLabel?: string;
};

const PROVIDERS: {
  id: OAuthProvider;
  label: string;
  icon: ReactNode;
  oauthStyle?: React.CSSProperties;
}[] = [
  { id: 'google', label: 'Google', icon: <GoogleOutlined />, oauthStyle: { borderColor: '#4285f4', color: '#4285f4' } },
  { id: 'microsoft', label: 'Microsoft', icon: <WindowsOutlined />, oauthStyle: { borderColor: '#0078d4', color: '#0078d4' } },
  { id: 'apple', label: 'Apple', icon: <AppleOutlined />, oauthStyle: { borderColor: '#000', color: '#000' } },
];

export function SocialLoginModal({
  open,
  mockAuth,
  oauthEnabled,
  enabledProviders,
  context,
  onCancel,
  onProvider,
  onOAuth,
  onDniStep,
  needsDni,
  providerLabel,
}: Props) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [dniHint, setDniHint] = useState<string | null>(null);
  const [needsNames, setNeedsNames] = useState(false);

  useEffect(() => {
    if (!open) {
      form.resetFields();
      setDniHint(null);
      setNeedsNames(false);
    }
  }, [open, form]);

  const title =
    context === 'admin'
      ? 'Acceso administración'
      : context === 'switch'
        ? 'Cambiar usuario'
        : 'Iniciar sesión';

  const onDniBlur = async () => {
    const dni = normalizeDniInput(String(form.getFieldValue('dni') ?? ''));
    if (!isValidDni(dni)) {
      setDniHint(null);
      setNeedsNames(false);
      return;
    }
    try {
      const preview = await fetchSocioPreview(dni);
      if (preview.found) {
        form.setFieldsValue({ apellido: preview.apellido, nombre: preview.nombre });
        setNeedsNames(false);
        setDniHint('Socio registrado — datos cargados automáticamente.');
      } else {
        setNeedsNames(true);
        setDniHint('Socio nuevo — ingresá apellido y nombre.');
      }
    } catch {
      setNeedsNames(true);
      setDniHint(null);
    }
  };

  const submitDni = async () => {
    const v = await form.validateFields();
    const dni = normalizeDniInput(String(v.dni));
    setSubmitting(true);
    try {
      await onDniStep(dni, v.apellido?.trim(), v.nombre?.trim());
    } catch (e) {
      if (e instanceof ApiError && e.code === 'name_required') {
        setNeedsNames(true);
        message.warning('Completá apellido y nombre.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      footer={null}
      title={title}
      destroyOnClose
      aria-labelledby="social-login-title"
    >
      {!needsDni ? (
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          {context === 'admin' && (
            <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
              Usá una cuenta habilitada como administrador.
            </Typography.Paragraph>
          )}
          {!oauthEnabled && !mockAuth && (
            <Alert type="warning" message="OAuth no configurado en el servidor." showIcon />
          )}
          {mockAuth && (
            <Alert type="info" message="Modo desarrollo: también podés usar login simulado." showIcon />
          )}
          {PROVIDERS.filter((p) => oauthEnabled && enabledProviders.includes(p.id)).map((p) => (
            <Button
              key={p.id}
              block
              size="large"
              icon={p.icon}
              onClick={() => onOAuth(p.id)}
              style={p.oauthStyle}
            >
              Continuar con {p.label}
            </Button>
          ))}
          {mockAuth &&
            PROVIDERS.map((p) => (
              <Button key={`mock-${p.id}`} block onClick={() => void onProvider(p.id)}>
                Simular {p.label} (dev)
              </Button>
            ))}
        </Space>
      ) : (
        <Form form={form} layout="vertical" onFinish={() => void submitDni()}>
          <Typography.Text type="secondary">
            {providerLabel ? `Cuenta ${providerLabel}. ` : ''}
            Vinculá tu DNI de socio (7 u 8 dígitos).
          </Typography.Text>
          <Form.Item
            name="dni"
            label="DNI"
            rules={dniFormRules}
            normalize={normalizeDniInput}
            style={{ marginTop: 12 }}
          >
            <Input {...dniInputProps} onBlur={() => void onDniBlur()} />
          </Form.Item>
          {dniHint && (
            <Typography.Paragraph type="secondary" style={{ marginTop: -8 }}>
              {dniHint}
            </Typography.Paragraph>
          )}
          {needsNames && (
            <>
              <Form.Item name="apellido" label="Apellido" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="nombre" label="Nombre" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </>
          )}
          <Button type="primary" htmlType="submit" block size="large" loading={submitting}>
            Continuar
          </Button>
        </Form>
      )}
    </Modal>
  );
}