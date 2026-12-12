import type { Context } from 'hono';
import type { Env } from '../env';

/** Front (Pages) y API (Worker) en distinto origen → cookies SameSite=Lax no viajan en fetch. */
export function isCrossSiteWebAndApi(c: Context, env: Env): boolean {
  const web = env.PUBLIC_WEB_URL?.trim();
  if (!web) return false;
  try {
    return new URL(c.req.url).origin !== new URL(web).origin;
  } catch {
    return false;
  }
}

export type CookiePolicy = { secure: boolean; sameSite: 'Lax' | 'None' };

export function cookiePolicy(c: Context, env: Env): CookiePolicy {
  const secure = new URL(c.req.url).protocol === 'https:';
  if (secure && isCrossSiteWebAndApi(c, env)) {
    return { secure: true, sameSite: 'None' };
  }
  return { secure, sameSite: 'Lax' };
}