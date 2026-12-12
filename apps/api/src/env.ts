export type Env = {
  DATABASE_URL: string;
  SUPER_ADMIN_EMAIL: string;
  SESSION_SECRET: string;
  /** Origen del front en producción (p. ej. https://rifa-tyt.pages.dev), para CORS. */
  PUBLIC_WEB_URL?: string;
  /** `true` habilita POST /api/auth/mock-login (solo desarrollo). */
  MOCK_AUTH?: string;
  /** Origen público del Worker para redirect_uri OAuth (ej. https://….workers.dev). */
  OAUTH_REDIRECT_BASE_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  MICROSOFT_CLIENT_ID?: string;
  MICROSOFT_CLIENT_SECRET?: string;
  MICROSOFT_TENANT_ID?: string;
  APPLE_CLIENT_ID?: string;
  /** JWT estático (opcional) o usar APPLE_TEAM_ID + APPLE_KEY_ID + APPLE_PRIVATE_KEY */
  APPLE_CLIENT_SECRET?: string;
  APPLE_TEAM_ID?: string;
  APPLE_KEY_ID?: string;
  APPLE_PRIVATE_KEY?: string;
};

export function requireEnv(env: Env): Env {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  if (!env.SUPER_ADMIN_EMAIL) throw new Error('SUPER_ADMIN_EMAIL is not set');
  if (!env.SESSION_SECRET) throw new Error('SESSION_SECRET is not set');
  return env;
}