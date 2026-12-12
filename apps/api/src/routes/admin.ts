import { Hono } from 'hono';
import { requireEnv, type Env } from '../env';
import { sql } from '../db';
import { normalizeEmail } from '../lib/email';
import { requireAdmin, type SessionVars } from '../middleware/admin';
import { fetchActiveRaffle } from '../services/public-home';

type Bindings = Env;

export const adminRoutes = new Hono<{ Bindings: Bindings; Variables: SessionVars }>();

adminRoutes.use('*', requireAdmin);

adminRoutes.get('/me', async (c) => {
  const env = requireEnv(c.env);
  const session = c.get('session');
  const email = normalizeEmail(session.email);
  const isSuper = email === normalizeEmail(env.SUPER_ADMIN_EMAIL);
  return c.json({
    email: session.email,
    role: isSuper ? 'super' : 'admin',
    dni: session.dni,
    nombre: session.nombre,
    apellido: session.apellido,
  });
});

adminRoutes.get('/landing', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const active = await fetchActiveRaffle(query);
  return c.json({
    defaultView: active ? 'vendidos' : 'rifas',
    rifaActivaId: active?.id ?? null,
  });
});

adminRoutes.get('/rifas', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const rows = await query`
    SELECT id, nombre, fecha_sorteo, activa, venta_cerrada, cantidad_numeros
    FROM rifa
    ORDER BY activa DESC, fecha_sorteo DESC, nombre ASC
  `;
  return c.json({
    rifas: rows.map((r) => {
      const row = r as {
        id: string;
        nombre: string;
        fecha_sorteo: string;
        activa: boolean;
        venta_cerrada: boolean;
        cantidad_numeros: number;
      };
      return {
        id: row.id,
        nombre: row.nombre,
        fechaSorteo: row.fecha_sorteo,
        activa: row.activa,
        ventaCerrada: row.venta_cerrada,
        cantidadNumeros: row.cantidad_numeros,
      };
    }),
  });
});