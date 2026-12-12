import {
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Space,
  Typography,
  message,
} from 'antd';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchAdminRifa, fetchAdminRifaNumeros, updateAdminRifa } from '../../api/client';
import type { EstadoNumero, RifaDetail } from '../../api/types';
import { NumberGrid } from '../../components/NumberGrid';
import { formatSorteoDate, parseSorteoDateInput, sorteoDateFormRules } from '../../lib/formatDate';

type FormValues = {
  nombre: string;
  fechaSorteo: string;
  premiosText: string;
  precio: string;
  cantidadNumeros: number;
  numerosPorFila: number;
  permitirRepetirTirada: boolean;
  eliminarNumeroAnteriorSorteo: boolean;
  ventaCerrada: boolean;
  sorteoDesactivado: boolean;
  ganadoresNoReparticipan: boolean;
};

export function AdminRifaEditPage() {
  const { rifaId } = useParams<{ rifaId: string }>();
  const nav = useNavigate();
  const [form] = Form.useForm<FormValues>();
  const [rifa, setRifa] = useState<RifaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewNumeros, setPreviewNumeros] = useState<{ numero: number; estado: EstadoNumero }[]>(
    []
  );

  useEffect(() => {
    if (!rifaId) return;
    fetchAdminRifa(rifaId)
      .then(({ rifa: r }) => {
        setRifa(r);
        form.setFieldsValue({
          nombre: r.nombre,
          fechaSorteo: formatSorteoDate(r.fechaSorteo),
          premiosText: r.premios.join('\n'),
          precio: r.precio,
          cantidadNumeros: r.cantidadNumeros,
          numerosPorFila: r.numerosPorFila,
          permitirRepetirTirada: r.permitirRepetirTirada,
          eliminarNumeroAnteriorSorteo: r.eliminarNumeroAnteriorSorteo,
          ventaCerrada: r.ventaCerrada,
          sorteoDesactivado: r.sorteoDesactivado,
          ganadoresNoReparticipan: r.ganadoresNoReparticipan,
        });
      })
      .finally(() => setLoading(false));
  }, [rifaId, form]);

  const onPreview = async () => {
    try {
      const v = await form.validateFields(['cantidadNumeros', 'numerosPorFila']);
      const cantidad = v.cantidadNumeros as number;
      const cols = v.numerosPorFila as number;
      setPreviewNumeros(
        Array.from({ length: cantidad }, (_, i) => ({ numero: i + 1, estado: 'libre' as const }))
      );
      setPreviewOpen(true);
      if (rifaId) {
        const live = await fetchAdminRifaNumeros(rifaId).catch(() => null);
        if (live) setPreviewNumeros(live.numeros);
      }
      void cols;
    } catch {
      /* validation */
    }
  };

  const onSave = async () => {
    if (!rifaId || !rifa) return;
    const v = await form.validateFields();
    const premios = String(v.premiosText)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!premios.length) {
      message.error('Agregá al menos un premio.');
      return;
    }
  if (v.cantidadNumeros < rifa.maxNumeroVendido) {
      message.error(`La cantidad no puede ser menor que ${rifa.maxNumeroVendido} (número vendido).`);
      return;
    }
    const fechaIso = parseSorteoDateInput(v.fechaSorteo);
    if (!fechaIso) {
      message.error('Fecha del sorteo inválida (dd/mm/aaaa)');
      return;
    }
    setSaving(true);
    try {
      await updateAdminRifa(rifaId, {
        nombre: v.nombre,
        fechaSorteo: fechaIso,
        precio: v.precio,
        cantidadNumeros: v.cantidadNumeros,
        numerosPorFila: v.numerosPorFila,
        permitirRepetirTirada: v.permitirRepetirTirada,
        eliminarNumeroAnteriorSorteo: v.eliminarNumeroAnteriorSorteo,
        ventaCerrada: v.ventaCerrada,
        sorteoDesactivado: rifa.activa ? v.sorteoDesactivado : rifa.sorteoDesactivado,
        ganadoresNoReparticipan: v.ganadoresNoReparticipan,
        premios,
      });
      message.success('Cambios guardados');
      nav('/admin/rifas');
    } catch {
      message.error('No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  const cols = Form.useWatch('numerosPorFila', form) ?? 10;

  return (
    <Card
      loading={loading}
      title="Editar rifa"
      extra={
        <Link to="/admin/rifas">Volver a Rifas</Link>
      }
    >
      <Form form={form} layout="vertical" disabled={!rifa}>
        <Form.Item name="nombre" label="Nombre" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
        <Form.Item
          name="fechaSorteo"
          label="Fecha del sorteo"
          rules={sorteoDateFormRules()}
          extra="Solo informativo · formato dd/mm/aaaa"
        >
          <Input placeholder="dd/mm/aaaa" inputMode="numeric" autoComplete="off" />
        </Form.Item>
        <Form.Item name="premiosText" label="Premios (una línea por premio)" rules={[{ required: true }]}>
          <Input.TextArea rows={4} />
        </Form.Item>
        <Form.Item name="precio" label="Precio (texto libre)">
          <Input.TextArea rows={3} placeholder="Opcional; card en el sitio público" />
        </Form.Item>
        <Form.Item
          name="cantidadNumeros"
          label="Cantidad de números"
          rules={[{ required: true, type: 'number', min: 1 }]}
          extra={
            rifa ? `Mínimo ${rifa.maxNumeroVendido} por números ya vendidos` : undefined
          }
        >
          <InputNumber min={1} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="numerosPorFila"
          label="Números por fila"
          rules={[{ required: true, type: 'number', min: 4, max: 15 }]}
        >
          <InputNumber min={4} max={15} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="ganadoresNoReparticipan" valuePropName="checked">
          <Checkbox>Ganadores no reparticipan en otras tiradas</Checkbox>
        </Form.Item>
        <Form.Item name="permitirRepetirTirada" valuePropName="checked">
          <Checkbox>Permitir repetir tirada</Checkbox>
        </Form.Item>
        <Form.Item name="eliminarNumeroAnteriorSorteo" valuePropName="checked">
          <Checkbox>Eliminar número anterior al repetir</Checkbox>
        </Form.Item>
        <Form.Item name="ventaCerrada" valuePropName="checked">
          <Checkbox>Cerrar venta de números</Checkbox>
        </Form.Item>
        {rifa?.activa && (
          <Form.Item name="sorteoDesactivado" valuePropName="checked">
            <Checkbox>Desactivar sorteo</Checkbox>
          </Form.Item>
        )}
        <Space wrap style={{ marginTop: 8 }}>
          <Button type="primary" loading={saving} onClick={() => void onSave()}>
            Guardar cambios
          </Button>
          <Button onClick={() => void onPreview()}>Previsualizar grilla</Button>
        </Space>
      </Form>
      <Modal
        title="Previsualización de grilla"
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        footer={null}
        width={440}
      >
        <Typography.Paragraph type="secondary">
          Vista de layout; estados reales en la rifa guardada.
        </Typography.Paragraph>
        <NumberGrid
          numeros={previewNumeros}
          cols={cols}
          ventaCerrada={false}
          onCellClick={() => {}}
        />
      </Modal>
    </Card>
  );
}