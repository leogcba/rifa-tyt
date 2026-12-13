import { Button, Modal, Progress, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';

type Props = {
  open: boolean;
  premio: string;
  pool: number[];
  winner: { numero: number; apellido: string; nombre: string };
  durationSeconds?: number;
  onClose: () => void;
};

export function SorteoDrawModal({
  open,
  premio,
  pool,
  winner,
  durationSeconds = 3,
  onClose,
}: Props) {
  const [displayNum, setDisplayNum] = useState(winner.numero);
  const [phase, setPhase] = useState<'running' | 'done'>('running');
  const [percent, setPercent] = useState(0);
  const started = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const animMs = Math.max(1000, Math.round(durationSeconds) * 1000);
    setPhase('running');
    setPercent(0);
    started.current = Date.now();
    const animNums = pool.length ? pool : [winner.numero];

    const tick = setInterval(() => {
      const pick = animNums[Math.floor(Math.random() * animNums.length)];
      setDisplayNum(pick);
      const elapsed = Date.now() - (started.current ?? Date.now());
      setPercent(Math.min(100, (elapsed / animMs) * 100));
    }, 80);

    const done = setTimeout(() => {
      clearInterval(tick);
      setDisplayNum(winner.numero);
      setPercent(100);
      setPhase('done');
    }, animMs);

    return () => {
      clearInterval(tick);
      clearTimeout(done);
    };
  }, [open, pool, winner.numero, durationSeconds]);

  return (
    <Modal
      open={open}
      closable={false}
      footer={
        phase === 'done' ? (
          <Button type="primary" block size="large" onClick={onClose}>
            Cerrar
          </Button>
        ) : null
      }
      title={premio}
      centered
    >
      <Typography.Title level={2} style={{ textAlign: 'center', margin: '8px 0' }}>
        {phase === 'done' ? '¡Número ganador!' : 'Sorteando…'}
      </Typography.Title>
      <Typography.Title
        level={1}
        style={{ textAlign: 'center', fontSize: 56, margin: '16px 0', color: '#1677ff' }}
      >
        #{displayNum}
      </Typography.Title>
      {phase === 'done' && (
        <Typography.Paragraph style={{ textAlign: 'center', marginBottom: 16 }}>
          {winner.apellido}, {winner.nombre}
        </Typography.Paragraph>
      )}
      <Progress percent={Math.round(percent)} showInfo={false} strokeColor="#1677ff" />
    </Modal>
  );
}