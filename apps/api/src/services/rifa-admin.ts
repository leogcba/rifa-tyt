import { parseFlierDataUrl, readFlierDataUrl } from '../lib/flier';
import type { SqlTag } from '../sql';

export async function validateNombreRifa(
  query: SqlTag,
  nombre: string,
  excludeRifaId?: string
): Promise<{ ok: true; nombre: string } | { ok: false; error: string }> {
  const trimmed = String(nombre ?? '').trim();
  if (!trimmed) return { ok: false, error: 'nombre_required' };
  if (trimmed.length > 200) return { ok: false, error: 'nombre_too_long' };

  const rows = excludeRifaId
    ? await query`
        SELECT id FROM rifa
        WHERE lower(btrim(nombre)) = lower(btrim(${trimmed}))
          AND id <> ${excludeRifaId}::uuid
        LIMIT 1
      `
    : await query`
        SELECT id FROM rifa
        WHERE lower(btrim(nombre)) = lower(btrim(${trimmed}))
        LIMIT 1
      `;
  if (rows.length) return { ok: false, error: 'nombre_duplicado' };
  return { ok: true, nombre: trimmed };
}

export type RifaDetail = {
  id: string;
  nombre: string;
  fechaSorteo: string;
  precio: string;
  cantidadNumeros: number;
  numerosPorFila: number;
  activa: boolean;
  permitirRepetirTirada: boolean;
  eliminarNumeroAnteriorSorteo: boolean;
  ventaCerrada: boolean;
  sorteoDesactivado: boolean;
  ganadoresNoReparticipan: boolean;
  premios: string[];
  maxNumeroVendido: number;
  flierUrl: string | null;
  mostrarFlier: boolean;
  mostrarPremios: boolean;
  mostrarPrecio: boolean;
  mostrarTitulo: boolean;
  mostrarFechaSorteo: boolean;
  mostrarInfoPago: boolean;
  pagoAlias: string;
  pagoWhatsapp: string;
  pagoDestinatario: string;
};

export async function fetchRifaDetail(query: SqlTag, rifaId: string): Promise<RifaDetail | null> {
  const rows = await query`
    SELECT id, nombre, fecha_sorteo, precio, cantidad_numeros, numeros_por_fila, activa,
           permitir_repetir_tirada, eliminar_numero_anterior_sorteo, venta_cerrada,
           sorteo_desactivado, ganadores_no_reparticipan,
           flier_url, flier_base64, flier_mime,
           mostrar_flier, mostrar_premios, mostrar_precio,
           mostrar_titulo, mostrar_fecha_sorteo,
           mostrar_info_pago, pago_alias, pago_whatsapp, pago_destinatario
    FROM rifa WHERE id = ${rifaId}::uuid
  `;
  if (!rows.length) return null;
  const r = rows[0];

  const premioRows = await query`
    SELECT descripcion FROM premio WHERE rifa_id = ${rifaId}::uuid ORDER BY orden ASC
  `;

  const maxRows = await query`
    SELECT COALESCE(MAX(numero), 0) AS m FROM numero_rifa
    WHERE rifa_id = ${rifaId}::uuid AND estado IN ('reservado', 'pagado')
  `;
  const maxNumeroVendido = Number((maxRows[0] as { m: number }).m);

  return {
    id: String(r.id),
    nombre: String(r.nombre),
    fechaSorteo: String(r.fecha_sorteo),
    precio: String(r.precio ?? ''),
    cantidadNumeros: Number(r.cantidad_numeros),
    numerosPorFila: Number(r.numeros_por_fila),
    activa: Boolean(r.activa),
    permitirRepetirTirada: Boolean(r.permitir_repetir_tirada),
    eliminarNumeroAnteriorSorteo: Boolean(r.eliminar_numero_anterior_sorteo),
    ventaCerrada: Boolean(r.venta_cerrada),
    sorteoDesactivado: Boolean(r.sorteo_desactivado),
    ganadoresNoReparticipan: Boolean(r.ganadores_no_reparticipan),
    premios: premioRows.map((p) => String((p as { descripcion: string }).descripcion)),
    maxNumeroVendido,
    flierUrl: readFlierDataUrl(r as { flier_base64?: string; flier_mime?: string; flier_url?: string }),
    mostrarFlier: Boolean(r.mostrar_flier),
    mostrarPremios: r.mostrar_premios !== false,
    mostrarPrecio: r.mostrar_precio !== false,
    mostrarTitulo: r.mostrar_titulo !== false,
    mostrarFechaSorteo: r.mostrar_fecha_sorteo !== false,
    mostrarInfoPago: Boolean(r.mostrar_info_pago),
    pagoAlias: String(r.pago_alias ?? ''),
    pagoWhatsapp: String(r.pago_whatsapp ?? ''),
    pagoDestinatario: String(r.pago_destinatario ?? ''),
  };
}

async function insertNumerosLibres(query: SqlTag, rifaId: string, from: number, to: number) {
  if (from > to) return;
  await query`
    INSERT INTO numero_rifa (rifa_id, numero, estado)
    SELECT ${rifaId}::uuid, g.n, 'libre'::estado_numero
    FROM generate_series(${from}::int, ${to}::int) AS g(n)
    ON CONFLICT (rifa_id, numero) DO NOTHING
  `;
}

/** Quita filas libres por encima del nuevo tope (tras validar cantidad >= máx. vendido). */
async function removeNumerosLibresAbove(query: SqlTag, rifaId: string, cantidad: number) {
  await query`
    DELETE FROM numero_rifa
    WHERE rifa_id = ${rifaId}::uuid
      AND numero > ${cantidad}::int
      AND estado = 'libre'::estado_numero
  `;
}

export async function syncNumerosRifaCantidad(
  query: SqlTag,
  rifaId: string,
  cantidad: number
): Promise<void> {
  await insertNumerosLibres(query, rifaId, 1, cantidad);
  await removeNumerosLibresAbove(query, rifaId, cantidad);
}

export async function createRifa(query: SqlTag): Promise<string> {
  const future = new Date();
  future.setDate(future.getDate() + 30);
  const fechaSorteo = future.toISOString().slice(0, 10);

  const rows = await query`
    INSERT INTO rifa (
      nombre, fecha_sorteo, precio, cantidad_numeros, numeros_por_fila, activa
    )
    VALUES (
      'Nueva rifa ' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
      ${fechaSorteo}::date,
      '',
      100,
      10,
      false
    )
    RETURNING id
  `;
  const id = String((rows[0] as { id: string }).id);
  await query`
  INSERT INTO premio (rifa_id, orden, descripcion) VALUES (${id}::uuid, 0, 'Premio principal')
`;
  const premioId = await query`
    SELECT id FROM premio WHERE rifa_id = ${id}::uuid AND orden = 0 LIMIT 1
  `;
  await query`
    INSERT INTO sorteo_tirada (rifa_id, premio_id) VALUES (${id}::uuid, ${(premioId[0] as { id: string }).id}::uuid)
  `;
  await insertNumerosLibres(query, id, 1, 100);
  return id;
}

export type RifaUpdateInput = {
  nombre: string;
  fechaSorteo: string;
  precio: string;
  cantidadNumeros: number;
  numerosPorFila: number;
  permitirRepetirTirada: boolean;
  eliminarNumeroAnteriorSorteo: boolean;
  ventaCerrada: boolean;
  sorteoDesactivado: boolean;
  ganadoresNoReparticipan: boolean;
  premios: string[];
  flierUrl?: string | null;
  mostrarFlier: boolean;
  mostrarPremios: boolean;
  mostrarPrecio: boolean;
  mostrarTitulo: boolean;
  mostrarFechaSorteo: boolean;
  mostrarInfoPago: boolean;
  pagoAlias: string;
  pagoWhatsapp: string;
  pagoDestinatario: string;
};

export async function updateRifa(
  query: SqlTag,
  rifaId: string,
  input: RifaUpdateInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const detail = await fetchRifaDetail(query, rifaId);
  if (!detail) return { ok: false, error: 'not_found' };

  const cantidad = Math.floor(input.cantidadNumeros);
  const minCantidad = Math.max(1, detail.maxNumeroVendido);
  if (!Number.isFinite(cantidad) || cantidad < minCantidad) {
    return { ok: false, error: 'cantidad_invalida' };
  }
  const cols = Math.floor(input.numerosPorFila);
  if (cols < 4 || cols > 15) return { ok: false, error: 'cols_invalid' };

  const premios = input.premios.map((p) => p.trim()).filter(Boolean);
  if (!premios.length) return { ok: false, error: 'premios_required' };

  let flierBase64: string | null = null;
  let flierMime: string | null = null;
  if (input.flierUrl !== undefined) {
    if (input.flierUrl == null || input.flierUrl === '') {
      flierBase64 = null;
      flierMime = null;
    } else {
      const parsed = parseFlierDataUrl(input.flierUrl);
      if (parsed === 'invalid' || parsed === null) {
        return { ok: false, error: 'flier_invalid' };
      }
      flierBase64 = parsed.base64;
      flierMime = parsed.mime;
    }
  } else if (detail.flierUrl) {
    const parsed = parseFlierDataUrl(detail.flierUrl);
    if (parsed && parsed !== 'invalid') {
      flierBase64 = parsed.base64;
      flierMime = parsed.mime;
    }
  }
  const mostrarFlier = Boolean(input.mostrarFlier) && !!flierBase64;

  const nombreCheck = await validateNombreRifa(query, input.nombre, rifaId);
  if (!nombreCheck.ok) return { ok: false, error: nombreCheck.error };
  const nombre = nombreCheck.nombre;

  const mostrarInfoPago = Boolean(input.mostrarInfoPago);
  const pagoAlias = String(input.pagoAlias ?? '').trim();
  const pagoWhatsapp = String(input.pagoWhatsapp ?? '').trim();
  const pagoDestinatario = String(input.pagoDestinatario ?? '').trim();
  if (mostrarInfoPago) {
    if (!pagoAlias || !pagoWhatsapp || !pagoDestinatario) {
      return { ok: false, error: 'pago_campos_required' };
    }
    if (
      pagoAlias.length > 120 ||
      pagoWhatsapp.length > 40 ||
      pagoDestinatario.length > 200
    ) {
      return { ok: false, error: 'pago_campos_invalid' };
    }
  }

  await query`
    UPDATE rifa SET
      nombre = ${nombre},
      fecha_sorteo = ${input.fechaSorteo}::date,
      precio = ${input.precio},
      cantidad_numeros = ${cantidad},
      numeros_por_fila = ${cols},
      permitir_repetir_tirada = ${input.permitirRepetirTirada},
      eliminar_numero_anterior_sorteo = ${input.eliminarNumeroAnteriorSorteo},
      venta_cerrada = ${input.ventaCerrada},
      sorteo_desactivado = ${input.sorteoDesactivado},
      ganadores_no_reparticipan = ${input.ganadoresNoReparticipan},
      flier_url = NULL,
      flier_base64 = ${flierBase64},
      flier_mime = ${flierMime},
      mostrar_flier = ${mostrarFlier},
      mostrar_premios = ${input.mostrarPremios},
      mostrar_precio = ${input.mostrarPrecio},
      mostrar_titulo = ${input.mostrarTitulo},
      mostrar_fecha_sorteo = ${input.mostrarFechaSorteo},
      mostrar_info_pago = ${mostrarInfoPago},
      pago_alias = ${pagoAlias},
      pago_whatsapp = ${pagoWhatsapp},
      pago_destinatario = ${pagoDestinatario},
      updated_at = now()
    WHERE id = ${rifaId}::uuid
  `;

  if (cantidad !== detail.cantidadNumeros) {
    if (cantidad < detail.cantidadNumeros) {
      const bloqueados = await query`
        SELECT numero FROM numero_rifa
        WHERE rifa_id = ${rifaId}::uuid
          AND numero > ${cantidad}::int
          AND estado <> 'libre'::estado_numero
        LIMIT 1
      `;
      if (bloqueados.length) return { ok: false, error: 'cantidad_invalida' };
    }
    await syncNumerosRifaCantidad(query, rifaId, cantidad);
  }

  const existingPremios = await query`
    SELECT id, orden FROM premio WHERE rifa_id = ${rifaId}::uuid ORDER BY orden ASC
  `;

  for (let i = 0; i < premios.length; i++) {
    const desc = premios[i];
    if (i < existingPremios.length) {
      const pid = (existingPremios[i] as { id: string }).id;
      await query`UPDATE premio SET descripcion = ${desc}, orden = ${i} WHERE id = ${pid}::uuid`;
    } else {
      const inserted = await query`
        INSERT INTO premio (rifa_id, orden, descripcion) VALUES (${rifaId}::uuid, ${i}, ${desc})
        RETURNING id
      `;
      const newId = (inserted[0] as { id: string }).id;
      await query`
        INSERT INTO sorteo_tirada (rifa_id, premio_id) VALUES (${rifaId}::uuid, ${newId}::uuid)
      `;
    }
  }

  if (premios.length < existingPremios.length) {
    for (let i = premios.length; i < existingPremios.length; i++) {
      const pid = (existingPremios[i] as { id: string }).id;
      await query`DELETE FROM premio WHERE id = ${pid}::uuid`;
    }
  }

  return { ok: true };
}

export async function setRifaActiva(
  query: SqlTag,
  rifaId: string,
  activa: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  const rows = await query`SELECT id, activa FROM rifa WHERE id = ${rifaId}::uuid`;
  if (!rows.length) return { ok: false, error: 'not_found' };

  if (activa) {
    await query`UPDATE rifa SET activa = false WHERE activa = true`;
    await query`UPDATE rifa SET activa = true, updated_at = now() WHERE id = ${rifaId}::uuid`;
  } else {
    await query`UPDATE rifa SET activa = false, updated_at = now() WHERE id = ${rifaId}::uuid`;
  }
  return { ok: true };
}

export async function deleteRifa(
  query: SqlTag,
  rifaId: string,
  confirmNombre: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const rows = await query`SELECT activa, nombre FROM rifa WHERE id = ${rifaId}::uuid`;
  if (!rows.length) return { ok: false, error: 'not_found' };
  const row = rows[0] as { activa: boolean; nombre: string };
  if (String(row.nombre).trim() !== String(confirmNombre ?? '').trim()) {
    return { ok: false, error: 'nombre_mismatch' };
  }
  if (row.activa) return { ok: false, error: 'activa' };
  await query`DELETE FROM rifa WHERE id = ${rifaId}::uuid`;
  return { ok: true };
}