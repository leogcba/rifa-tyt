import { Alert, Input, Modal, Space, Typography } from 'antd';
import { useEffect, useState } from 'react';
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
  onDniStep: (dni: string) => Promise<void>;
  needsDni: boolean;
  providerLabel?: string;
};

const PROVIDERS: { id: OAuthProvider; label: string }[] = [
  { id: 'google', label: 'Google' },
  { id: 'microsoft', label: 'Microsoft' },
  { id: 'apple', label: 'Apple' },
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
  const [dni, setDni] = useState('');

  useEffect(() => {
    if (!open) setDni('');
  }, [open]);

  const title =
    context === 'admin'
      ? 'Acceso administración'
      : context === 'switch'
        ? 'Cambiar usuario'
        : 'Iniciar sesión';

  return (
    <Modal open={open} onCancel={onCancel} footer={null} title={title} destroyOnClose>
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
            <button
              key={p.id}
              type="button"
              onClick={() => onOAuth(p.id)}
              style={{
                width: '100%',
                padding: '12px 14px',
                borderRadius: 8,
                border: '1px solid #1565c0',
                background: '#e3f2fd',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              Continuar con {p.label}
            </button>
          ))}
          {mockAuth &&
            PROVIDERS.map((p) => (
            <button
              key={`mock-${p.id}`}
              type="button"
              onClick={() => onProvider(p.id)}
              style={{
                width: '100%',
                padding: '12px 14px',
                borderRadius: 8,
                border: '1px solid #d9d9d9',
                background: '#fff',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              Simular {p.label} (dev)
            </button>
          ))}
        </Space>
      ) : (
        <Space direction="vertical" style={{ width: '100%' }}>
          <Typography.Text type="secondary">
            {providerLabel ? `Cuenta ${providerLabel}. ` : ''}
            Ingresá tu DNI de socio (7 u 8 dígitos).
          </Typography.Text>
          <Input
            inputMode="numeric"
            maxLength={8}
            placeholder="DNI"
            value={dni}
            onChange={(e) => setDni(e.target.value.replace(/\D/g, ''))}
          />
          <button
            type="button"
            onClick={() => onDniStep(dni)}
            style={{
              width: '100%',
              padding: 12,
              borderRadius: 8,
              border: 'none',
              background: '#1565c0',
              color: '#fff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Continuar
          </button>
        </Space>
      )}
    </Modal>
  );
}