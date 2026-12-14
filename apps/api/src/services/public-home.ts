export type PublicPremio = {
  orden: number;
  descripcion: string;
  ganador: { numero: number; apellido: string; nombre: string } | null;
};

export type PublicRaffle = {
  id: string;
  nombre: string;
  fechaSorteo: string;
  precio: string;
  cantidadNumeros: number;
  numerosPorFila: number;
  ventaCerrada: boolean;
  premios: PublicPremio[];
  flierUrl: string | null;
  mostrarFlier: boolean;
  mostrarPremios: boolean;
  mostrarPrecio: boolean;
  mostrarTitulo: boolean;
  mostrarFechaSorteo: boolean;
  mostrarInfoPago: boolean;
  infoPago: {
    alias: string;
    whatsapp: string;
    destinatario: string;
  } | null;
};

export type PublicNumero = {
  numero: number;
  estado: 'libre' | 'reservado' | 'pagado';
};

import { readFlierDataUrl } from '../lib/flier';
import type { SqlTag } from '../sql';

export async function fetchActiveRaffle(query: SqlTag): Promise<PublicRaffle | null> {
  const rifas = await query`
    SELECT id, nombre, fecha_sorteo, precio, cantidad_numeros, numeros_por_fila, venta_cerrada,
           flier_url, flier_base64, flier_mime,
           mostrar_flier, mostrar_premios, mostrar_precio,
           mostrar_titulo, mostrar_fecha_sorteo,
           mostrar_info_pago, pago_alias, pago_whatsapp, pago_destinatario
    FROM rifa WHERE activa = true LIMIT 1
  `;
  if (!rifas.length) return null;
  const r = rifas[0];

  const premioRows = await query`
    SELECT p.orden, p.descripcion, p.id AS premio_id,
           st.ganador_numero,
           s.apellido, s.nombre
    FROM premio p
    LEFT JOIN sorteo_tirada st ON st.premio_id = p.id
    LEFT JOIN numero_rifa nr ON nr.rifa_id = p.rifa_id AND nr.numero = st.ganador_numero
    LEFT JOIN socio s ON s.dni = nr.socio_dni
    WHERE p.rifa_id = ${r.id}::uuid
    ORDER BY p.orden ASC
  `;

  const premios: PublicPremio[] = premioRows.map((row) => {
    const ganadorNumero = row.ganador_numero as number | null;
    const ganador =
      ganadorNumero != null
        ? {
            numero: ganadorNumero,
            apellido: String(row.apellido ?? ''),
            nombre: String(row.nombre ?? ''),
          }
        : null;
    return {
      orden: Number(row.orden),
      descripcion: String(row.descripcion),
      ganador,
    };
  });

  return {
    id: String(r.id),
    nombre: String(r.nombre),
    fechaSorteo: String(r.fecha_sorteo),
    precio: String(r.precio ?? ''),
    cantidadNumeros: Number(r.cantidad_numeros),
    numerosPorFila: Number(r.numeros_por_fila),
    ventaCerrada: Boolean(r.venta_cerrada),
    premios,
    flierUrl: readFlierDataUrl(r as { flier_base64?: string; flier_mime?: string; flier_url?: string }),
    mostrarFlier: Boolean(r.mostrar_flier),
    mostrarPremios: r.mostrar_premios !== false,
    mostrarPrecio: r.mostrar_precio !== false,
    mostrarTitulo: r.mostrar_titulo !== false,
    mostrarFechaSorteo: r.mostrar_fecha_sorteo !== false,
    mostrarInfoPago: Boolean(r.mostrar_info_pago),
    infoPago:
      r.mostrar_info_pago && String(r.pago_alias ?? '').trim()
        ? {
            alias: String(r.pago_alias ?? '').trim(),
            whatsapp: String(r.pago_whatsapp ?? '').trim(),
            destinatario: String(r.pago_destinatario ?? '').trim(),
          }
        : null,
  };
}

export async function fetchNumerosForRifa(
  query: SqlTag,
  rifaId: string,
  cantidad: number
): Promise<PublicNumero[]> {
  const rows = await query`
    SELECT numero, estado FROM numero_rifa
    WHERE rifa_id = ${rifaId}::uuid AND numero <= ${cantidad}::int
    ORDER BY numero ASC
  `;
  const byNum = new Map<number, PublicNumero['estado']>();
  for (const row of rows) {
    byNum.set(Number((row as { numero: number }).numero), (row as { estado: string }).estado as PublicNumero['estado']);
  }
  return Array.from({ length: cantidad }, (_, i) => {
    const numero = i + 1;
    return { numero, estado: byNum.get(numero) ?? 'libre' };
  });
}