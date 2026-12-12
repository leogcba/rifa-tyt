import { Card, Typography } from 'antd';
import { Link, useParams } from 'react-router-dom';

export function AdminSorteoPage() {
  const { rifaId } = useParams<{ rifaId: string }>();
  return (
    <Card title="Sorteo">
      <Typography.Paragraph type="secondary">
        Tiradas, animación y persistencia de ganadores: siguiente iteración (API y UI según
        REQUERIMIENTOS.md §8).
      </Typography.Paragraph>
      <Link to="/admin/rifas">← Volver a Rifas</Link>
      {rifaId && (
        <Typography.Paragraph style={{ marginTop: 8 }}>
          Rifa: <code>{rifaId}</code>
        </Typography.Paragraph>
      )}
    </Card>
  );
}