import { Hono } from 'hono';
import { requireEnv, type Env } from '../env';
import { sql } from '../db';
import { normalizeDni, validateDni } from '../lib/dni';
import { normalizeEmail } from '../lib/email';
import { requireAdmin, type SessionVars } from '../middleware/admin';
import { requireSuperAdmin } from '../middleware/super-admin';
import { fetchActiveRaffle, fetchNumerosForRifa } from '../services/public-home';
import {
  createRifa,
  deleteRifa,
  fetchRifaDetail,
  setRifaActiva,
  updateRifa,
  type RifaUpdateInput,
} from '../services/rifa-admin';
import {
  cancelarReserva,
  deshacerPago,
  listVendidos,
  lookupSocio,
  markPagado,
  registroManual,
  reestablecerRifa,
} from '../services/vendidos';
import { executeDraw, fetchSorteoView } from '../services/sorteo';
import { fetchSitioConfig, updateSitioConfig } from '../services/sitio-config';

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
    SELECT id, nombre, fecha_sorteo, activa, venta_cerrada, cantidad_numeros, numeros_por_fila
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
        numeros_por_fila: number;
      };
      return {
        id: row.id,
        nombre: row.nombre,
        fechaSorteo: row.fecha_sorteo,
        activa: row.activa,
        ventaCerrada: row.venta_cerrada,
        cantidadNumeros: row.cantidad_numeros,
        numerosPorFila: row.numeros_por_fila,
      };
    }),
  });
});

adminRoutes.post('/rifas', async (c) => {
  try {
    const env = requireEnv(c.env);
    const query = sql(env.DATABASE_URL);
    const id = await createRifa(query);
    return c.json({ id });
  } catch (e) {
    console.error('createRifa', e);
    return c.json({ error: 'create_failed' }, 500);
  }
});

adminRoutes.get('/rifas/:id', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const rifa = await fetchRifaDetail(query, c.req.param('id'));
  if (!rifa) return c.json({ error: 'not_found' }, 404);
  return c.json({ rifa });
});

adminRoutes.patch('/rifas/:id', async (c) => {
  const env = requireEnv(c.env);
  const body = await c.req.json<RifaUpdateInput>();
  const query = sql(env.DATABASE_URL);
  const result = await updateRifa(query, c.req.param('id'), body);
  if (!result.ok) {
    const code = result.error;
    const status =
      code === 'not_found' ? 404 : code === 'nombre_duplicado' ? 409 : 400;
    return c.json({ error: code }, status);
  }
  return c.json({ ok: true });
});

adminRoutes.post('/rifas/:id/activar', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const result = await setRifaActiva(query, c.req.param('id'), true);
  if (!result.ok) return c.json({ error: result.error }, 404);
  return c.json({ ok: true });
});

adminRoutes.post('/rifas/:id/desactivar', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const result = await setRifaActiva(query, c.req.param('id'), false);
  if (!result.ok) return c.json({ error: result.error }, 404);
  return c.json({ ok: true });
});

adminRoutes.delete('/rifas/:id', async (c) => {
  const env = requireEnv(c.env);
  let confirmNombre = '';
  try {
    const body = await c.req.json<{ confirmNombre?: string }>();
    confirmNombre = String(body.confirmNombre ?? '');
  } catch {
  }
  const query = sql(env.DATABASE_URL);
  const result = await deleteRifa(query, c.req.param('id'), confirmNombre);
  if (!result.ok) {
    const status =
      result.error === 'not_found'
        ? 404
        : result.error === 'nombre_mismatch'
          ? 400
          : 409;
    return c.json({ error: result.error }, status);
  }
  return c.json({ ok: true });
});

adminRoutes.get('/rifas/:id/sorteo', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const view = await fetchSorteoView(query, c.req.param('id'));
  if (!view) return c.json({ error: 'not_found' }, 404);
  return c.json({ sorteo: view });
});

adminRoutes.post('/rifas/:id/sorteo/tiradas/:orden', async (c) => {
  const env = requireEnv(c.env);
  let repeat = false;
  try {
    const body = await c.req.json<{ repeat?: boolean }>();
    repeat = Boolean(body.repeat);
  } catch {
  }
  const orden = Math.floor(Number(c.req.param('orden')));
  if (!Number.isInteger(orden) || orden < 0) return c.json({ error: 'invalid_orden' }, 400);
  const query = sql(env.DATABASE_URL);
  const result = await executeDraw(query, c.req.param('id'), orden, repeat);
  if (!result.ok) {
    const status =
      result.error === 'not_found'
        ? 404
        : result.error === 'empty_pool' || result.error === 'already_drawn'
          ? 409
          : 400;
    return c.json({ error: result.error }, status);
  }
  return c.json(result);
});

adminRoutes.get('/rifas/:id/numeros', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const rifa = await fetchRifaDetail(query, c.req.param('id'));
  if (!rifa) return c.json({ error: 'not_found' }, 404);
  const numeros = await fetchNumerosForRifa(query, rifa.id, rifa.cantidadNumeros);
  return c.json({ numeros, numerosPorFila: rifa.numerosPorFila, ventaCerrada: rifa.ventaCerrada });
});

adminRoutes.get('/rifas/:id/vendidos', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const rifa = await fetchRifaDetail(query, c.req.param('id'));
  if (!rifa) return c.json({ error: 'not_found' }, 404);
  const socios = await listVendidos(query, rifa.id);
  return c.json({
    rifa: {
      id: rifa.id,
      nombre: rifa.nombre,
      ventaCerrada: rifa.ventaCerrada,
    },
    socios,
  });
});

adminRoutes.post('/rifas/:rifaId/numeros/:n/marcar-pagado', async (c) => {
  const env = requireEnv(c.env);
  const session = c.get('session');
  const numero = Math.floor(Number(c.req.param('n')));
  const query = sql(env.DATABASE_URL);
  const ok = await markPagado(query, c.req.param('rifaId'), numero, session.email);
  if (!ok) return c.json({ error: 'conflict' }, 409);
  return c.json({ ok: true });
});

adminRoutes.post('/rifas/:rifaId/numeros/:n/deshacer-pago', async (c) => {
  const env = requireEnv(c.env);
  const numero = Math.floor(Number(c.req.param('n')));
  const query = sql(env.DATABASE_URL);
  const ok = await deshacerPago(query, c.req.param('rifaId'), numero);
  if (!ok) return c.json({ error: 'conflict' }, 409);
  return c.json({ ok: true });
});

adminRoutes.post('/rifas/:rifaId/numeros/:n/cancelar-reserva', async (c) => {
  const env = requireEnv(c.env);
  const numero = Math.floor(Number(c.req.param('n')));
  const query = sql(env.DATABASE_URL);
  const ok = await cancelarReserva(query, c.req.param('rifaId'), numero);
  if (!ok) return c.json({ error: 'conflict' }, 409);
  return c.json({ ok: true });
});

adminRoutes.post('/rifas/:id/reestablecer', async (c) => {
  const env = requireEnv(c.env);
  const body = await c.req.json<{ confirmNombre?: string }>();
  const confirmNombre = String(body.confirmNombre ?? '');
  const query = sql(env.DATABASE_URL);
  const result = await reestablecerRifa(query, c.req.param('id'), confirmNombre);
  if (!result.ok) {
    const status = result.error === 'not_found' ? 404 : 400;
    return c.json({ error: result.error }, status);
  }
  return c.json({ ok: true });
});

adminRoutes.get('/socios/:dni', async (c) => {
  const env = requireEnv(c.env);
  const dni = normalizeDni(c.req.param('dni'));
  if (!validateDni(dni)) return c.json({ error: 'invalid_dni' }, 400);
  const query = sql(env.DATABASE_URL);
  const result = await lookupSocio(query, dni);
  return c.json(
    result.found
      ? { found: true, apellido: result.apellido, nombre: result.nombre }
      : { found: false }
  );
});

adminRoutes.post('/rifas/:id/registro-manual', async (c) => {
  const env = requireEnv(c.env);
  const body = await c.req.json<{
    dni?: string;
    apellido?: string;
    nombre?: string;
    numeros?: number[];
  }>();
  const dni = normalizeDni(String(body.dni ?? ''));
  if (!validateDni(dni)) return c.json({ error: 'invalid_dni' }, 400);
  const query = sql(env.DATABASE_URL);
  const result = await registroManual(query, c.req.param('id'), {
    dni,
    apellido: String(body.apellido ?? ''),
    nombre: String(body.nombre ?? ''),
    numeros: body.numeros ?? [],
  });
  if (!result.ok) {
    const status =
      result.error === 'not_found' ? 404 : result.error === 'venta_cerrada' ? 409 : 400;
    return c.json({ error: result.error }, status);
  }
  return c.json({ ok: true });
});

adminRoutes.get('/usuarios', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const rows = await query`SELECT email, created_at FROM administrador ORDER BY email ASC`;
  return c.json({
    superAdministratorEmail: env.SUPER_ADMIN_EMAIL,
    administradores: rows.map((r) => ({
      email: String((r as { email: string }).email),
      createdAt: String((r as { created_at: string }).created_at),
    })),
  });
});

adminRoutes.post('/usuarios', requireSuperAdmin, async (c) => {
  const env = requireEnv(c.env);
  const session = c.get('session');
  const body = await c.req.json<{ email?: string }>();
  const email = normalizeEmail(String(body.email ?? ''));
  if (!email.includes('@')) return c.json({ error: 'invalid_email' }, 400);
  if (email === normalizeEmail(env.SUPER_ADMIN_EMAIL)) {
    return c.json({ error: 'is_super' }, 400);
  }
  const query = sql(env.DATABASE_URL);
  await query`
    INSERT INTO administrador (email, created_by_email) VALUES (${email}, ${session.email})
    ON CONFLICT (email) DO NOTHING
  `;
  return c.json({ ok: true });
});

adminRoutes.get('/configuracion', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const config = await fetchSitioConfig(query);
  return c.json({ config });
});

adminRoutes.patch('/configuracion', async (c) => {
  const env = requireEnv(c.env);
  const body = await c.req.json<{
    titulo?: string;
    iconoUrl?: string | null;
    sorteoDuracionSegundos?: number;
  }>();
  const titulo = String(body.titulo ?? '').trim();
  if (!titulo) return c.json({ error: 'titulo_required' }, 400);
  const query = sql(env.DATABASE_URL);
  const result = await updateSitioConfig(query, {
    titulo,
    iconoUrl: body.iconoUrl,
    sorteoDuracionSegundos: body.sorteoDuracionSegundos,
  });
  if (!result.ok) return c.json({ error: result.error }, 400);
  const config = await fetchSitioConfig(query);
  return c.json({ ok: true, config });
});

adminRoutes.delete('/usuarios/:email', requireSuperAdmin, async (c) => {
  const env = requireEnv(c.env);
  const email = normalizeEmail(decodeURIComponent(c.req.param('email')));
  if (email === normalizeEmail(env.SUPER_ADMIN_EMAIL)) {
    return c.json({ error: 'is_super' }, 400);
  }
  const query = sql(env.DATABASE_URL);
  await query`DELETE FROM administrador WHERE lower(email) = ${email}`;
  return c.json({ ok: true });
});