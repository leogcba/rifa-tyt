import type { Env } from './env';

const LOCAL_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

export function isAllowedOrigin(origin: string | undefined, env: Env): string | undefined {
  if (!origin) return undefined;

  if (LOCAL_ORIGINS.includes(origin)) return origin;

  if (origin === 'https://rifa-tyt.pages.dev' || /\.rifa-tyt\.pages\.dev$/.test(origin)) {
    return origin;
  }

  const extra = env.PUBLIC_WEB_URL?.trim();
  if (extra && origin === extra.replace(/\/$/, '')) return origin;

  return undefined;
}