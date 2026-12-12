import { Hono } from 'hono';
import { requireEnv, type Env } from '../env';
import { clearSessionCookie, getSession, setSessionCookie, type OAuthProvider } from '../session';
import { sql } from '../db';
import { normalizeEmail } from '../lib/email';
import { linkDniToCuentaSocial } from '../services/cuenta-social';
import { registerOAuthRoutes } from './oauth';

type Bindings = Env;

const MOCK_PROFILES: Record<
  OAuthProvider,
  { email: string; nombre: string; apellido: string }
> = {
  google: { email: 'socio@gmail.com', nombre: 'Laura', apellido: 'González' },
  microsoft: { email: 'admin@tyt.org', nombre: 'Carlos', apellido: 'Administrador' },
  apple: { email: 'socio@icloud.com', nombre: 'Ana', apellido: 'Rodríguez' },
};

function validateDni(dni: string): boolean {
  return /^\d{7,8}$/.test(dni);
}

export const authRoutes = new Hono<{ Bindings: Bindings }>();

authRoutes.get('/session', async (c) => {
  const env = requireEnv(c.env);
  const session = await getSession(c, env.SESSION_SECRET);
  if (!session) return c.json({ loggedIn: false });
  const { exp: _exp, ...publicSession } = session;
  return c.json({ loggedIn: true, session: publicSession });
});

authRoutes.get('/socio-preview/:dni', async (c) => {
  const env = requireEnv(c.env);
  const session = await getSession(c, env.SESSION_SECRET);
  if (!session) return c.json({ error: 'unauthorized' }, 401);
  const dni = c.req.param('dni').replace(/\D/g, '');
  if (!validateDni(dni)) return c.json({ error: 'invalid_dni' }, 400);
  const query = sql(env.DATABASE_URL);
  const rows = await query`SELECT apellido, nombre FROM socio WHERE dni = ${dni} LIMIT 1`;
  if (!rows.length) return c.json({ found: false });
  return c.json({
    found: true,
    apellido: String(rows[0].apellido),
    nombre: String(rows[0].nombre),
  });
});

authRoutes.post('/logout', async (c) => {
  const env = requireEnv(c.env);
  clearSessionCookie(c, env);
  return c.json({ ok: true });
});

/** Desarrollo / mock-up: sustituye OAuth hasta integrar proveedores reales. */
authRoutes.post('/mock-login', async (c) => {
  const env = requireEnv(c.env);
  if (c.env.MOCK_AUTH !== 'true') {
    return c.json({ error: 'mock_auth_disabled' }, 403);
  }

  const body = await c.req.json<{ provider?: OAuthProvider; dni?: string }>();
  const provider = body.provider;
  if (!provider || !MOCK_PROFILES[provider]) {
    return c.json({ error: 'invalid_provider' }, 400);
  }

  const profile = MOCK_PROFILES[provider];
  const email = normalizeEmail(profile.email);
  let dni = body.dni?.replace(/\D/g, '') ?? '';
  let apellido = profile.apellido;
  let nombre = profile.nombre;

  const query = sql(env.DATABASE_URL);

  if (dni) {
    if (!validateDni(dni)) return c.json({ error: 'invalid_dni' }, 400);
    const socios = await query`SELECT apellido, nombre FROM socio WHERE dni = ${dni}`;
    if (socios.length) {
      const s = socios[0] as { apellido: string; nombre: string };
      apellido = s.apellido;
      nombre = s.nombre;
    } else {
      await query`
        INSERT INTO socio (dni, apellido, nombre)
        VALUES (${dni}, ${apellido}, ${nombre})
        ON CONFLICT (dni) DO UPDATE SET updated_at = now()
      `;
    }
    await query`
      INSERT INTO cuenta_social (proveedor, email, proveedor_sub, socio_dni, nombre_perfil, apellido_perfil)
      VALUES (${provider}, ${email}, ${`mock-${provider}`}, ${dni}, ${nombre}, ${apellido})
      ON CONFLICT (proveedor, proveedor_sub) DO UPDATE SET
        socio_dni = EXCLUDED.socio_dni,
        email = EXCLUDED.email,
        updated_at = now()
    `;
  }

  const providerSub = `mock-${provider}`;
  await setSessionCookie(
    c,
    dni
      ? { email, provider, providerSub, dni, apellido, nombre }
      : { email, provider, providerSub, apellido, nombre },
    env
  );
  return c.json({
    ok: true,
    session: { email, provider, dni: dni || undefined, apellido, nombre },
  });
});

authRoutes.post('/complete-dni', async (c) => {
  const env = requireEnv(c.env);
  const session = await getSession(c, env.SESSION_SECRET);
  if (!session) return c.json({ error: 'unauthorized' }, 401);

  const providerSub = session.providerSub;
  if (!providerSub) return c.json({ error: 'invalid_session' }, 400);

  const body = await c.req.json<{ dni?: string; apellido?: string; nombre?: string }>();
  const dni = body.dni?.replace(/\D/g, '') ?? '';
  if (!validateDni(dni)) return c.json({ error: 'invalid_dni' }, 400);

  let apellido = (body.apellido || session.apellido || '').trim();
  let nombre = (body.nombre || session.nombre || '').trim();
  const query = sql(env.DATABASE_URL);

  const sociosBefore = await query`SELECT apellido, nombre FROM socio WHERE dni = ${dni} LIMIT 1`;
  if (!sociosBefore.length && (!apellido || !nombre)) {
    return c.json({ error: 'name_required' }, 400);
  }

  await linkDniToCuentaSocial(query, session.provider, providerSub, dni, apellido, nombre);

  const socios = await query`SELECT apellido, nombre FROM socio WHERE dni = ${dni} LIMIT 1`;
  if (socios.length) {
    apellido = String(socios[0].apellido);
    nombre = String(socios[0].nombre);
  }

  const { exp: _exp, ...base } = session;
  await setSessionCookie(c, { ...base, dni, apellido, nombre }, env);
  return c.json({
    ok: true,
    session: { email: session.email, provider: session.provider, dni, apellido, nombre },
  });
});

registerOAuthRoutes(authRoutes);