import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { isAllowedOrigin } from './cors';
import { requireEnv, type Env } from './env';
import { sql } from './db';
import { authRoutes } from './routes/auth';
import { publicRoutes } from './routes/public';
import { adminRoutes } from './routes/admin';
import { enabledProviders } from './oauth/config';
import { fetchSitioConfig } from './services/sitio-config';

type Bindings = Env;

const app = new Hono<{ Bindings: Bindings }>();

app.use('*', async (c, next) => {
  const corsMiddleware = cors({
    origin: (origin) => isAllowedOrigin(origin, c.env),
    credentials: true,
  });
  return corsMiddleware(c, next);
});

app.get('/api/health', async (c) => {
  const env = requireEnv(c.env);
  try {
    const query = sql(env.DATABASE_URL);
    await query`SELECT 1`;
    return c.json({ ok: true, db: 'up' });
  } catch (e) {
    return c.json({ ok: false, db: 'down', error: String(e) }, 503);
  }
});

app.get('/api/config/public', (c) => {
  const oauthProviders = enabledProviders(c.env);
  return c.json({
    oauthProviders,
    mockAuth: c.env.MOCK_AUTH === 'true',
    oauthEnabled: oauthProviders.length > 0,
  });
});

app.get('/api/config/sitio', async (c) => {
  const env = requireEnv(c.env);
  const query = sql(env.DATABASE_URL);
  const sitio = await fetchSitioConfig(query);
  return c.json(sitio);
});

app.route('/api/auth', authRoutes);
app.route('/api/public', publicRoutes);
app.route('/api/admin', adminRoutes);

app.notFound((c) => c.json({ error: 'not_found' }, 404));

export default app;