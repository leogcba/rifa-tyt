import type { Context } from 'hono';
import type { Env } from '../env';
import { requestPublicOrigin } from './request-public-origin';

/** Front y API en distintos orígenes → la cookie de sesión no viaja en fetch cross-site. */
export function isCrossSiteWebAndApi(c: Context, env: Env): boolean {
  const web = env.PUBLIC_WEB_URL?.trim();
  if (!web) return false;
  try {
    return requestPublicOrigin(c, env) !== new URL(web).origin;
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