import type { SqlTag } from '../sql';

export type SorteadoEntry = {
  numero: number;
  sorteadoAt: string;
  estado: 'ganador' | 'anulado';
};

export type TiradaSorteoView = {
  orden: number;
  tiradaId: string;
  premioId: string;
  descripcion: string;
  ganadorNumero: number | null;
  ganadorApellido: string | null;
  ganadorNombre: string | null;
  sorteadoAt: string | null;
  sorteados: SorteadoEntry[];
};

export type SorteoRifaView = {
  rifaId: string;
  nombre: string;
  sorteoDesactivado: boolean;
  permitirRepetirTirada: boolean;
  eliminarNumeroAnteriorSorteo: boolean;
  ganadoresNoReparticipan: boolean;
  cantidadNumeros: number;
  paidCount: number;
  tiradas: TiradaSorteoView[];
};

function pickRandom<T>(items: T[]): T {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return items[buf[0] % items.length];
}

export async function fetchSorteoView(query: SqlTag, rifaId: string): Promise<SorteoRifaView | null> {
  const rifaRows = await query`
    SELECT nombre, sorteo_desactivado, permitir_repetir_tirada, eliminar_numero_anterior_sorteo,
           ganadores_no_reparticipan, cantidad_numeros
    FROM rifa WHERE id = ${rifaId}::uuid
  `;
  if (!rifaRows.length) return null;
  const rifa = rifaRows[0];

  const paidRows = await query`
    SELECT COUNT(*)::int AS c FROM numero_rifa
    WHERE rifa_id = ${rifaId}::uuid AND estado = 'pagado'
  `;
  const paidCount = Number((paidRows[0] as { c: number }).c);

  const premioRows = await query`
    SELECT p.orden, p.id AS premio_id, p.descripcion,
           st.id AS tirada_id, st.ganador_numero, st.sorteado_at,
           s.apellido, s.nombre
    FROM premio p
    INNER JOIN sorteo_tirada st ON st.premio_id = p.id
    LEFT JOIN numero_rifa nr ON nr.rifa_id = p.rifa_id AND nr.numero = st.ganador_numero
    LEFT JOIN socio s ON s.dni = nr.socio_dni
    WHERE p.rifa_id = ${rifaId}::uuid
    ORDER BY p.orden ASC
  `;

  const tiradas: TiradaSorteoView[] = [];
  for (const row of premioRows) {
    const r = row as {
      orden: number;
      premio_id: string;
      descripcion: string;
      tirada_id: string;
      ganador_numero: number | null;
      sorteado_at: string | null;
      apellido: string | null;
      nombre: string | null;
    };
    const histRows = await query`
      SELECT numero, estado, sorteado_at FROM sorteo_sorteado
      WHERE sorteo_tirada_id = ${r.tirada_id}::uuid
      ORDER BY sorteado_at ASC
    `;
    tiradas.push({
      orden: Number(r.orden),
      premioId: String(r.premio_id),
      tiradaId: String(r.tirada_id),
      descripcion: String(r.descripcion),
      ganadorNumero: r.ganador_numero != null ? Number(r.ganador_numero) : null,
      ganadorApellido: r.apellido != null ? String(r.apellido) : null,
      ganadorNombre: r.nombre != null ? String(r.nombre) : null,
      sorteadoAt: r.sorteado_at,
      sorteados: histRows.map((h) => {
        const x = h as { numero: number; estado: 'ganador' | 'anulado'; sorteado_at: string };
        return {
          numero: Number(x.numero),
          sorteadoAt: String(x.sorteado_at),
          estado: x.estado,
        };
      }),
    });
  }

  return {
    rifaId,
    nombre: String(rifa.nombre),
    sorteoDesactivado: Boolean(rifa.sorteo_desactivado),
    permitirRepetirTirada: Boolean(rifa.permitir_repetir_tirada),
    eliminarNumeroAnteriorSorteo: Boolean(rifa.eliminar_numero_anterior_sorteo),
    ganadoresNoReparticipan: Boolean(rifa.ganadores_no_reparticipan),
    cantidadNumeros: Number(rifa.cantidad_numeros),
    paidCount,
    tiradas,
  };
}

async function getPaidNumbers(query: SqlTag, rifaId: string): Promise<number[]> {
  const rows = await query`
    SELECT numero FROM numero_rifa
    WHERE rifa_id = ${rifaId}::uuid AND estado = 'pagado'
    ORDER BY numero ASC
  `;
  return rows.map((r) => Number((r as { numero: number }).numero));
}

export async function buildDrawPoolNumbers(
  query: SqlTag,
  view: SorteoRifaView,
  prizeIndex: number
): Promise<number[]> {
  const paid = await getPaidNumbers(query, view.rifaId);
  const excluded = new Set<number>();

  view.tiradas.forEach((t, idx) => {
    if (idx !== prizeIndex && t.ganadorNumero != null) excluded.add(t.ganadorNumero);
    if (idx !== prizeIndex && view.ganadoresNoReparticipan) {
      t.sorteados.forEach((s) => {
        if (s.estado === 'ganador') excluded.add(s.numero);
      });
    }
  });

  const current = view.tiradas[prizeIndex];
  if (
    current &&
    view.eliminarNumeroAnteriorSorteo &&
    current.ganadorNumero != null
  ) {
    excluded.add(current.ganadorNumero);
  }

  return paid.filter((n) => !excluded.has(n));
}

export function tiradaTieneGanador(t: TiradaSorteoView | undefined): boolean {
  return !!t?.ganadorNumero && t.sorteados.some((s) => s.estado === 'ganador' && s.numero === t.ganadorNumero);
}

export async function executeDraw(
  query: SqlTag,
  rifaId: string,
  premioOrden: number,
  repeat: boolean
): Promise<
  | {
      ok: true;
      numero: number;
      apellido: string;
      nombre: string;
      premio: string;
      sorteadoAt: string;
      pool: number[];
    }
  | { ok: false; error: string }
> {
  const view = await fetchSorteoView(query, rifaId);
  if (!view) return { ok: false, error: 'not_found' };
  if (view.sorteoDesactivado) return { ok: false, error: 'sorteo_disabled' };

  const idx = view.tiradas.findIndex((t) => t.orden === premioOrden);
  if (idx < 0) return { ok: false, error: 'invalid_premio' };

  const tirada = view.tiradas[idx];
  const hasWinner = tiradaTieneGanador(tirada);
  if (hasWinner && !view.permitirRepetirTirada) return { ok: false, error: 'already_drawn' };
  if (repeat && !hasWinner) return { ok: false, error: 'nothing_to_repeat' };
  if (!repeat && hasWinner) return { ok: false, error: 'already_drawn' };

  const pool = await buildDrawPoolNumbers(query, view, idx);
  if (!pool.length) return { ok: false, error: 'empty_pool' };

  const numero = pickRandom(pool);
  const now = new Date().toISOString();

  const socioRows = await query`
    SELECT s.apellido, s.nombre FROM numero_rifa nr
    INNER JOIN socio s ON s.dni = nr.socio_dni
    WHERE nr.rifa_id = ${rifaId}::uuid AND nr.numero = ${numero} AND nr.estado = 'pagado'
    LIMIT 1
  `;
  const apellido = socioRows.length ? String(socioRows[0].apellido) : '';
  const nombre = socioRows.length ? String(socioRows[0].nombre) : '';

  const prevNum = tirada.ganadorNumero;
  if (prevNum != null) {
    const active = await query`
      SELECT id FROM sorteo_sorteado
      WHERE sorteo_tirada_id = ${tirada.tiradaId}::uuid AND numero = ${prevNum} AND estado = 'ganador'
      LIMIT 1
    `;
    if (active.length) {
      await query`
        UPDATE sorteo_sorteado SET estado = 'anulado'
        WHERE id = ${(active[0] as { id: string }).id}::uuid
      `;
    } else {
      await query`
        INSERT INTO sorteo_sorteado (sorteo_tirada_id, numero, estado, sorteado_at)
        VALUES (${tirada.tiradaId}::uuid, ${prevNum}, 'anulado', ${tirada.sorteadoAt ?? now})
      `;
    }
  }

  await query`
    INSERT INTO sorteo_sorteado (sorteo_tirada_id, numero, estado, sorteado_at)
    VALUES (${tirada.tiradaId}::uuid, ${numero}, 'ganador', ${now})
  `;
  await query`
    UPDATE sorteo_tirada
    SET ganador_numero = ${numero}, sorteado_at = ${now}
    WHERE id = ${tirada.tiradaId}::uuid
  `;

  return {
    ok: true,
    numero,
    apellido,
    nombre,
    premio: tirada.descripcion,
    sorteadoAt: now,
    pool,
  };
}