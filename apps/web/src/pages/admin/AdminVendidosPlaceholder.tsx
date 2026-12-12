import { Card, Typography } from 'antd';

export function AdminVendidosPlaceholder() {
  return (
    <Card title="Números vendidos">
      <Typography.Paragraph type="secondary">
        Vista en desarrollo (chips por socio, filtros, registro manual y exportación según
        REQUERIMIENTOS.md).
      </Typography.Paragraph>
    </Card>
  );
}