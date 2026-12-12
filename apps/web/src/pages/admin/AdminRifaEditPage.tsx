import {
  Button,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Skeleton,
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

  const permitirRepetir = Form.useWatch('permitirRepetirTirada', form) ?? false;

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

  useEffect(() => {
    if (!permitirRepetir) {
      form.setFieldValue('eliminarNumeroAnteriorSorteo', false);
    }
  }, [permitirRepetir, form]);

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
      message.error('Fecha inválida (dd/mm/aaaa)');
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
        eliminarNumeroAnteriorSorteo: v.permitirRepetirTirada
          ? v.eliminarNumeroAnteriorSorteo
          : false,
        ventaCerrada: v.ventaCerrada,
        sorteoDesactivado: rifa.activa ? v.sorteoDesactivado : rifa.sorteoDesactivado,
        ganadoresNoReparticipan: v.ganadoresNoReparticipan,
        premios,
      });
      message.success('Rifa guardada');
      nav('/admin/rifas');
    } catch {
      message.error('No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  const cols = Form.useWatch('numerosPorFila', form) ?? 10;

  if (loading) {
    return <Skeleton active paragraph={{ rows: 12 }} />;
  }

  return (
    <>
      <Link to="/admin/rifas">← Volver a Rifas</Link>
      {rifa && (
        <Typography.Paragraph style={{ marginTop: 12, marginBottom: 16, fontSize: 13 }}>
          Editando rifa <strong>{rifa.nombre}</strong> {rifa.activa ? '(activa)' : ''}
        </Typography.Paragraph>
      )}
      <Form form={form} layout="vertical" disabled={!rifa}>
        <Form.Item name="nombre" label="Nombre" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
        <Form.Item
          name="fechaSorteo"
          label="Fecha de la rifa"
          rules={sorteoDateFormRules()}
          extra="Solo informativo · formato dd/mm/aaaa"
        >
          <Input placeholder="dd/mm/aaaa" inputMode="numeric" autoComplete="off" />
        </Form.Item>
        <Form.Item name="premiosText" label="Premios (uno por línea)" rules={[{ required: true }]}>
          <Input.TextArea rows={4} />
        </Form.Item>
        <Form.Item name="precio" label="Precio">
          <Input.TextArea rows={3} placeholder="Ej: valor por número, promociones…" />
        </Form.Item>
        <Form.Item
          name="cantidadNumeros"
          label="Cantidad de números"
          rules={[{ required: true, type: 'number', min: 1 }]}
          extra={
            rifa
              ? `Mínimo permitido: ${rifa.maxNumeroVendido} (máximo número vendido/reservado)`
              : undefined
          }
        >
          <InputNumber min={1} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="numerosPorFila"
          label="Números por fila (vista pública)"
          rules={[{ required: true, type: 'number', min: 4, max: 15 }]}
        >
          <InputNumber min={4} max={15} style={{ width: '100%' }} />
        </Form.Item>

        <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
          Sorteo y venta
        </Typography.Text>
        <Form.Item name="ganadoresNoReparticipan" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Checkbox>Los números ganadores no pueden volver a participar</Checkbox>
        </Form.Item>
        <Form.Item name="permitirRepetirTirada" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Checkbox>Permitir repetir tirada</Checkbox>
        </Form.Item>
        <Form.Item name="eliminarNumeroAnteriorSorteo" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Checkbox disabled={!permitirRepetir}>
            Eliminar número anterior del sorteo (al repetir una tirada)
          </Checkbox>
        </Form.Item>
        <Form.Item name="ventaCerrada" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Checkbox>Cerrar venta de números</Checkbox>
        </Form.Item>
        {rifa?.activa && (
          <Form.Item name="sorteoDesactivado" valuePropName="checked" style={{ marginBottom: 16 }}>
            <Checkbox>Desactivar sorteo</Checkbox>
          </Form.Item>
        )}

        <Button block style={{ marginBottom: 10 }} onClick={() => void onPreview()}>
          Previsualizar grilla
        </Button>
        <Button type="primary" block loading={saving} onClick={() => void onSave()}>
          Guardar cambios
        </Button>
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
    </>
  );
}