import { createMiddleware } from 'hono/factory';
import { requireEnv, type Env } from '../env';
import { getSession, type SessionPayload } from '../session';
import { normalizeEmail } from '../lib/email';
import { sql } from '../db';

export type SessionVars = { session: SessionPayload };

export const requireAuth = createMiddleware<{ Bindings: Env; Variables: SessionVars }>(
  async (c, next) => {
    const env = requireEnv(c.env);
    const session = await getSession(c, env.SESSION_SECRET);
    if (!session) return c.json({ error: 'unauthorized' }, 401);
    c.set('session', session);
    await next();
  }
);

export const requireAdmin = createMiddleware<{ Bindings: Env; Variables: SessionVars }>(
  async (c, next) => {
    const env = requireEnv(c.env);
    const session = await getSession(c, env.SESSION_SECRET);
    if (!session) return c.json({ error: 'unauthorized' }, 401);

    const email = normalizeEmail(session.email);
    const superEmail = normalizeEmail(env.SUPER_ADMIN_EMAIL);
    if (email === superEmail) {
      c.set('session', session);
      await next();
      return;
    }

    const query = sql(env.DATABASE_URL);
    const rows = await query`
      SELECT 1 FROM administrador WHERE lower(email) = ${email} LIMIT 1
    `;
    if (!rows.length) return c.json({ error: 'forbidden' }, 403);
    c.set('session', session);
    await next();
  }
);