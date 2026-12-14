import type { SqlTag } from '../sql';

export type VendidoNumero = {
  numero: number;
  estado: 'reservado' | 'pagado';
  reservadoAt: string | null;
  pagadoAt: string | null;
};

export type VendidoSocio = {
  dni: string;
  apellido: string;
  nombre: string;
  numeros: VendidoNumero[];
};

export async function listVendidos(query: SqlTag, rifaId: string): Promise<VendidoSocio[]> {
  const rows = await query`
    SELECT nr.numero, nr.estado, nr.reservado_at, nr.pagado_at,
           s.dni, s.apellido, s.nombre
    FROM numero_rifa nr
    INNER JOIN socio s ON s.dni = nr.socio_dni
    WHERE nr.rifa_id = ${rifaId}::uuid AND nr.estado IN ('reservado', 'pagado')
    ORDER BY s.apellido ASC, s.nombre ASC, s.dni ASC, nr.numero ASC
  `;

  const byDni = new Map<string, VendidoSocio>();
  for (const row of rows) {
    const r = row as {
      numero: number;
      estado: 'reservado' | 'pagado';
      reservado_at: string | null;
      pagado_at: string | null;
      dni: string;
      apellido: string;
      nombre: string;
    };
    let g = byDni.get(r.dni);
    if (!g) {
      g = { dni: r.dni, apellido: r.apellido, nombre: r.nombre, numeros: [] };
      byDni.set(r.dni, g);
    }
    g.numeros.push({
      numero: r.numero,
      estado: r.estado,
      reservadoAt: r.reservado_at,
      pagadoAt: r.pagado_at,
    });
  }
  return Array.from(byDni.values());
}

export async function lookupSocio(
  query: SqlTag,
  dni: string
): Promise<{ found: false } | { found: true; apellido: string; nombre: string }> {
  const rows = await query`
    SELECT apellido, nombre FROM socio WHERE dni = ${dni} LIMIT 1
  `;
  if (!rows.length) return { found: false };
  const r = rows[0] as { apellido: string; nombre: string };
  return { found: true, apellido: r.apellido, nombre: r.nombre };
}

export async function upsertSocio(
  query: SqlTag,
  dni: string,
  apellido: string,
  nombre: string
) {
  await query`
    INSERT INTO socio (dni, apellido, nombre) VALUES (${dni}, ${apellido}, ${nombre})
    ON CONFLICT (dni) DO UPDATE SET
      apellido = EXCLUDED.apellido,
      nombre = EXCLUDED.nombre,
      updated_at = now()
  `;
}

export async function markPagado(
  query: SqlTag,
  rifaId: string,
  numero: number,
  adminEmail: string
): Promise<boolean> {
  const updated = await query`
    UPDATE numero_rifa
    SET estado = 'pagado', pagado_at = now(), pagado_por_email = ${adminEmail}
    WHERE rifa_id = ${rifaId}::uuid AND numero = ${numero} AND estado = 'reservado'
    RETURNING numero
  `;
  return updated.length > 0;
}

export async function deshacerPago(query: SqlTag, rifaId: string, numero: number): Promise<boolean> {
  const updated = await query`
    UPDATE numero_rifa
    SET estado = 'reservado', pagado_at = NULL, pagado_por_email = NULL
    WHERE rifa_id = ${rifaId}::uuid AND numero = ${numero} AND estado = 'pagado'
    RETURNING numero
  `;
  return updated.length > 0;
}

export async function cancelarReserva(query: SqlTag, rifaId: string, numero: number): Promise<boolean> {
  const updated = await query`
    UPDATE numero_rifa
    SET estado = 'libre', socio_dni = NULL, reservado_at = NULL, pagado_at = NULL, pagado_por_email = NULL
    WHERE rifa_id = ${rifaId}::uuid AND numero = ${numero} AND estado = 'reservado'
    RETURNING numero
  `;
  return updated.length > 0;
}

export async function registroManual(
  query: SqlTag,
  rifaId: string,
  input: { dni: string; apellido: string; nombre: string; numeros: number[] }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const rifaRows = await query`
    SELECT cantidad_numeros, venta_cerrada FROM rifa WHERE id = ${rifaId}::uuid
  `;
  if (!rifaRows.length) return { ok: false, error: 'not_found' };
  const rifa = rifaRows[0] as { cantidad_numeros: number; venta_cerrada: boolean };
  if (rifa.venta_cerrada) return { ok: false, error: 'venta_cerrada' };

  const numeros = [...new Set(input.numeros.map((n) => Math.floor(n)))].filter(
    (n) => Number.isInteger(n) && n >= 1 && n <= rifa.cantidad_numeros
  );
  if (!numeros.length) return { ok: false, error: 'no_numeros' };

  await upsertSocio(query, input.dni, input.apellido.trim(), input.nombre.trim());

  for (const numero of numeros) {
    const updated = await query`
      UPDATE numero_rifa
      SET estado = 'reservado', socio_dni = ${input.dni}, reservado_at = now(), pagado_at = NULL
      WHERE rifa_id = ${rifaId}::uuid AND numero = ${numero} AND estado = 'libre'
      RETURNING numero
    `;
    if (!updated.length) return { ok: false, error: 'not_available' };
  }
  return { ok: true };
}

/** Borra reservas, pagos y resultados de sorteo de la rifa (números a libre). */
export async function reestablecerRifa(
  query: SqlTag,
  rifaId: string,
  confirmNombre: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const rifaRows = await query`
    SELECT nombre FROM rifa WHERE id = ${rifaId}::uuid LIMIT 1
  `;
  if (!rifaRows.length) return { ok: false, error: 'not_found' };
  const nombre = String((rifaRows[0] as { nombre: string }).nombre);
  if (nombre.trim() !== String(confirmNombre ?? '').trim()) {
    return { ok: false, error: 'nombre_mismatch' };
  }

  await query`
    DELETE FROM sorteo_sorteado
    WHERE sorteo_tirada_id IN (
      SELECT id FROM sorteo_tirada WHERE rifa_id = ${rifaId}::uuid
    )
  `;
  await query`
    UPDATE sorteo_tirada
    SET ganador_numero = NULL, sorteado_at = NULL
    WHERE rifa_id = ${rifaId}::uuid
  `;
  await query`
    UPDATE numero_rifa
    SET
      estado = 'libre',
      socio_dni = NULL,
      reservado_at = NULL,
      pagado_at = NULL,
      pagado_por_email = NULL
    WHERE rifa_id = ${rifaId}::uuid AND estado IN ('reservado', 'pagado')
  `;

  return { ok: true };
}