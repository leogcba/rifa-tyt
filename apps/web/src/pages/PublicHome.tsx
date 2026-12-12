import { Card, Typography } from 'antd';

const { Title, Paragraph } = Typography;

export function PublicHome() {
  return (
    <Card>
      <Title level={3} style={{ marginTop: 0 }}>
        Vista pública
      </Title>
      <Paragraph type="secondary" style={{ marginBottom: 0 }}>
        Implementación en curso según el mock-up en <code>/docs</code> y <code>/mockup</code>.
      </Paragraph>
    </Card>
  );
}