import { Card, List, Tag, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { fetchAdminRifas } from '../../api/client';
import type { RifaListItem } from '../../api/types';

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function AdminRifasPage() {
  const [rifas, setRifas] = useState<RifaListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAdminRifas()
      .then((r) => setRifas(r.rifas))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Card title="Rifas" loading={loading}>
      <Typography.Paragraph type="secondary">
        Edición, números vendidos y sorteo: próximos pasos de implementación.
      </Typography.Paragraph>
      <List
        dataSource={rifas}
        renderItem={(r) => (
          <List.Item>
            <List.Item.Meta
              title={
                <>
                  {r.nombre}{' '}
                  {r.activa && <Tag color="blue">Activa</Tag>}
                  {r.ventaCerrada && <Tag>Venta cerrada</Tag>}
                </>
              }
              description={`Sorteo ${formatDate(r.fechaSorteo)} · ${r.cantidadNumeros} números`}
            />
          </List.Item>
        )}
      />
    </Card>
  );
}