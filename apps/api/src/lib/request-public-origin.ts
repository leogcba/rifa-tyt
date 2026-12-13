import type { Context } from 'hono';
import type { Env } from '../env';

/**
 * Origen público que ve el navegador (Pages o Worker directo).
 * Con proxy Pages → Worker, usar OAUTH_REDIRECT_BASE_URL o X-Forwarded-*.
 */
export function requestPublicOrigin(c: Context, env: Env): string {
  const explicit = env.OAUTH_REDIRECT_BASE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, '');

  const forwardedHost = c.req.header('X-Forwarded-Host')?.split(',')[0]?.trim();
  if (forwardedHost) {
    const proto = c.req.header('X-Forwarded-Proto')?.split(',')[0]?.trim() || 'https';
    return `${proto}://${forwardedHost}`;
  }

  return new URL(c.req.url).origin;
}