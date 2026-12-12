import { Card, Typography } from 'antd';

const { Title, Paragraph } = Typography;

export function AdminHome() {
  return (
    <Card>
      <Title level={3} style={{ marginTop: 0 }}>
        Administración
      </Title>
      <Paragraph type="secondary" style={{ marginBottom: 0 }}>
        Ruta <code>/admin</code>. El acceso exige login social y email autorizado (ver requerimientos).
      </Paragraph>
    </Card>
  );
}