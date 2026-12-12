import { Hono } from 'hono';
import { requireEnv, type Env } from '../env';
import { sql } from '../db';
import { fetchActiveRaffle, fetchNumerosForRifa } from '../services/public-home';
import { getSession } from '../session';
import { requireAuth, type SessionVars } from '../middleware/admin';

type Bindings = Env;

export const publicRoutes = new Hono<{ Bindings: Bindings; Variables: SessionVars }>();

publicRoutes.get('/home', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const session = await getSession(c, env.SESSION_SECRET);

  const raffle = await fetchActiveRaffle(query);
  if (!raffle) {
    return c.json({ raffle: null, numeros: [], session: sessionToClient(session) });
  }

  const numeros = await fetchNumerosForRifa(query, raffle.id, raffle.cantidadNumeros);
  if (session?.dni) {
    const mine = await query`
      SELECT numero, estado FROM numero_rifa
      WHERE rifa_id = ${raffle.id}::uuid AND socio_dni = ${session.dni}
      ORDER BY numero ASC
    `;
    return c.json({
      raffle,
      numeros,
      session: sessionToClient(session),
      misNumeros: mine.map((r) => {
        const row = r as { numero: number; estado: string };
        return { numero: row.numero, estado: row.estado };
      }),
    });
  }

  return c.json({ raffle, numeros, session: sessionToClient(session) });
});

publicRoutes.get('/numero/:n', async (c) => {
  const env = requireEnv(c.env);
  const num = Number(c.req.param('n'));
  const query = sql(env.DATABASE_URL);

  const rifas = await query`SELECT id FROM rifa WHERE activa = true LIMIT 1`;
  if (!rifas.length) return c.json({ error: 'no_active_raffle' }, 404);
  const rifaId = (rifas[0] as { id: string }).id;

  const rows = await query`
    SELECT nr.estado, nr.socio_dni, s.apellido, s.nombre
    FROM numero_rifa nr
    LEFT JOIN socio s ON s.dni = nr.socio_dni
    WHERE nr.rifa_id = ${rifaId}::uuid AND nr.numero = ${num}
  `;
  if (!rows.length) {
    return c.json({ numero: num, estado: 'libre', socio: null });
  }
  const row = rows[0] as {
    estado: 'libre' | 'reservado' | 'pagado';
    socio_dni: string | null;
    apellido: string | null;
    nombre: string | null;
  };
  return c.json({
    numero: num,
    estado: row.estado,
    socio:
      row.socio_dni && row.estado !== 'libre'
        ? {
            dni: row.socio_dni,
            apellido: row.apellido ?? '',
            nombre: row.nombre ?? '',
          }
        : null,
  });
});

publicRoutes.post('/reservar', requireAuth, async (c) => {
  const env = requireEnv(c.env);
  const session = c.get('session');
  if (!session.dni) return c.json({ error: 'dni_required' }, 400);

  const body = await c.req.json<{ numero?: number }>();
  const numero = Math.floor(Number(body.numero));
  if (!Number.isInteger(numero) || numero < 1) {
    return c.json({ error: 'invalid_numero' }, 400);
  }

  const query = sql(env.DATABASE_URL);
  const rifas = await query`
    SELECT id, cantidad_numeros, venta_cerrada FROM rifa WHERE activa = true LIMIT 1
  `;
  if (!rifas.length) return c.json({ error: 'no_active_raffle' }, 404);
  const rifa = rifas[0] as { id: string; cantidad_numeros: number; venta_cerrada: boolean };
  if (rifa.venta_cerrada) return c.json({ error: 'venta_cerrada' }, 409);
  if (numero > rifa.cantidad_numeros) return c.json({ error: 'invalid_numero' }, 400);

  const updated = await query`
    UPDATE numero_rifa
    SET estado = 'reservado', socio_dni = ${session.dni}, reservado_at = now(), pagado_at = NULL
    WHERE rifa_id = ${rifa.id}::uuid AND numero = ${numero} AND estado = 'libre'
    RETURNING numero
  `;
  if (!updated.length) return c.json({ error: 'not_available' }, 409);

  return c.json({ ok: true, numero });
});

function sessionToClient(session: Awaited<ReturnType<typeof getSession>>) {
  if (!session) return null;
  const { exp: _e, ...rest } = session;
  return rest;
}