import { createMiddleware } from 'hono/factory';
import type { Env } from '../env';
import { requireEnv } from '../env';
import { normalizeEmail } from '../lib/email';
import type { SessionVars } from './admin';

export const requireSuperAdmin = createMiddleware<{ Bindings: Env; Variables: SessionVars }>(
  async (c, next) => {
    const env = requireEnv(c.env);
    const session = c.get('session');
    const email = normalizeEmail(session.email);
    if (email !== normalizeEmail(env.SUPER_ADMIN_EMAIL)) {
      return c.json({ error: 'forbidden' }, 403);
    }
    await next();
  }
);