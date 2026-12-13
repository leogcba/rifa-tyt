import { DeleteOutlined, UploadOutlined } from '@ant-design/icons';
import { Button, Form, Input, InputNumber, Skeleton, Space, Typography, Upload, message } from 'antd';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAdminConfiguracion, updateAdminConfiguracion } from '../../api/client';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { readImageAsDataUrl } from '../../lib/readImageFile';

type FormValues = { titulo: string; sorteoDuracionSegundos: number };

export function AdminConfiguracionPage() {
  const [form] = Form.useForm<FormValues>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [iconoUrl, setIconoUrl] = useState<string | null>(null);
  const { reload: reloadSiteConfig } = useSiteConfig();

  useEffect(() => {
    fetchAdminConfiguracion()
      .then(({ config }) => {
        form.setFieldsValue({
          titulo: config.titulo,
          sorteoDuracionSegundos: config.sorteoDuracionSegundos ?? 3,
        });
        setIconoUrl(config.iconoUrl);
      })
      .catch(() => message.error('No se pudo cargar la configuración'))
      .finally(() => setLoading(false));
  }, [form]);

  const onSave = async () => {
    const v = await form.validateFields();
    setSaving(true);
    try {
      await updateAdminConfiguracion({
        titulo: v.titulo,
        iconoUrl,
        sorteoDuracionSegundos: v.sorteoDuracionSegundos,
      });
      await reloadSiteConfig();
      message.success('Configuración guardada');
    } catch {
      message.error('No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Skeleton active paragraph={{ rows: 6 }} />;

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <Typography.Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 13 }}>
        Título del sitio e ícono se muestran en la pestaña del navegador y en el encabezado del sitio público.
      </Typography.Paragraph>

      <Form form={form} layout="vertical">
        <Form.Item
          name="titulo"
          label="Título del sitio"
          rules={[{ required: true, message: 'Ingresá un título' }, { max: 200 }]}
        >
          <Input placeholder="Ej: Rifa TyT" />
        </Form.Item>

        <Form.Item
          name="sorteoDuracionSegundos"
          label="Duración del sorteo en segundos"
          rules={[
            { required: true, message: 'Ingresá la duración' },
            {
              type: 'number',
              min: 1,
              max: 120,
              message: 'Entre 1 y 120 segundos',
            },
          ]}
          extra="Tiempo que dura la animación al ejecutar un sorteo en administración."
        >
          <InputNumber min={1} max={120} precision={0} style={{ width: '100%' }} />
        </Form.Item>

        <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
          Ícono
        </Typography.Text>
        <Space direction="vertical" style={{ width: '100%', marginBottom: 16 }} size="middle">
          {iconoUrl && (
            <img
              src={iconoUrl}
              alt=""
              style={{ width: 48, height: 48, objectFit: 'contain', borderRadius: 8 }}
            />
          )}
          <Space wrap>
            <Upload
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/x-icon,.ico"
              showUploadList={false}
              beforeUpload={(file) => {
                void readImageAsDataUrl(file, 600_000)
                  .then((data) => {
                    setIconoUrl(data);
                    message.success('Ícono cargado');
                  })
                  .catch((e: Error) => {
                    if (e.message === 'tamano') {
                      message.error('Imagen demasiado grande (máx. ~600 KB)');
                    } else if (e.message === 'formato') {
                      message.error('Formato no permitido');
                    } else {
                      message.error('No se pudo leer la imagen');
                    }
                  });
                return false;
              }}
            >
              <Button icon={<UploadOutlined />}>{iconoUrl ? 'Reemplazar ícono' : 'Subir ícono'}</Button>
            </Upload>
            {iconoUrl && (
              <Button danger icon={<DeleteOutlined />} onClick={() => setIconoUrl(null)}>
                Quitar
              </Button>
            )}
          </Space>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            PNG, JPG, WebP, GIF, SVG o ICO. Se guarda en base64 en la base de datos.
          </Typography.Text>
        </Space>

        <Button type="primary" loading={saving} onClick={() => void onSave()}>
          Guardar cambios
        </Button>
      </Form>

      <Link to="/admin/rifas">← Volver a Rifas</Link>
    </Space>
  );
}