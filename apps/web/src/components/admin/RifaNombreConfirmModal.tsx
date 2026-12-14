import { Alert, Input, Modal, Typography } from 'antd';
import { useEffect, useState } from 'react';

export type RifaNombreConfirmConfig = {
  title: string;
  okText: string;
  alertMessage: string;
  alertDescription?: string;
  errorMessage: string;
};

type Props = {
  open: boolean;
  rifaNombre: string;
  config: RifaNombreConfirmConfig;
  onClose: () => void;
  onConfirm: (confirmNombre: string) => Promise<void>;
};

export function RifaNombreConfirmModal({
  open,
  rifaNombre,
  config,
  onClose,
  onConfirm,
}: Props) {
  const [typed, setTyped] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTyped('');
    setError(null);
    setLoading(false);
  }, [open, config.title]);

  const canConfirm = typed.trim() === rifaNombre.trim();

  const handleOk = async () => {
    if (!canConfirm) return;
    setLoading(true);
    setError(null);
    try {
      await onConfirm(typed.trim());
      onClose();
    } catch {
      setError(config.errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={config.title}
      open={open}
      onCancel={onClose}
      onOk={() => void handleOk()}
      okText={config.okText}
      okButtonProps={{ danger: true, disabled: !canConfirm, loading }}
      cancelButtonProps={{ disabled: loading }}
      destroyOnClose
    >
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
        message={config.alertMessage}
        description={config.alertDescription}
      />
      <Typography.Paragraph style={{ marginBottom: 8 }}>
        Escribí el nombre de la rifa para continuar:{' '}
        <Typography.Text strong>{rifaNombre}</Typography.Text>
      </Typography.Paragraph>
      <Input
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder={rifaNombre}
        disabled={loading}
        onPressEnter={() => {
          if (canConfirm) void handleOk();
        }}
        autoComplete="off"
      />
      {error && (
        <Typography.Paragraph type="danger" style={{ marginTop: 8, marginBottom: 0 }}>
          {error}
        </Typography.Paragraph>
      )}
    </Modal>
  );
}