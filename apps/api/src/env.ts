export type Env = {
  DATABASE_URL: string;
  SUPER_ADMIN_EMAIL: string;
  SESSION_SECRET: string;
  /** Origen del front en producción (p. ej. https://rifa-tyt.pages.dev), para CORS. */
  PUBLIC_WEB_URL?: string;
  /** `true` habilita POST /api/auth/mock-login (solo desarrollo). */
  MOCK_AUTH?: string;
};

export function requireEnv(env: Env): Env {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  if (!env.SUPER_ADMIN_EMAIL) throw new Error('SUPER_ADMIN_EMAIL is not set');
  if (!env.SESSION_SECRET) throw new Error('SESSION_SECRET is not set');
  return env;
}