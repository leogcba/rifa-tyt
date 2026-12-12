import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Context } from 'hono';
import { createHmacToken, parseHmacToken } from '../lib/hmac-token';
import { cookiePolicy } from '../lib/cookie-policy';
import type { Env } from '../env';
import type { OAuthProvider } from '../session';

export const OAUTH_PENDING_COOKIE = 'oauth_pending';
const TTL_MS = 10 * 60 * 1000;

export type OAuthPendingPayload = {
  state: string;
  codeVerifier: string;
  returnTo: string;
  context: 'reserve' | 'admin' | 'switch';
  provider: OAuthProvider;
  exp: number;
};

export async function setOAuthPending(
  c: Context,
  data: Omit<OAuthPendingPayload, 'exp'>,
  env: Env
) {
  const token = await createHmacToken({ ...data, exp: Date.now() + TTL_MS }, env.SESSION_SECRET);
  const policy = cookiePolicy(c, env);
  setCookie(c, OAUTH_PENDING_COOKIE, token, {
    httpOnly: true,
    secure: policy.secure,
    sameSite: policy.sameSite,
    path: '/',
    maxAge: TTL_MS / 1000,
  });
}

export async function consumeOAuthPending(c: Context, env: Env): Promise<OAuthPendingPayload | null> {
  const raw = getCookie(c, OAUTH_PENDING_COOKIE);
  const policy = cookiePolicy(c, env);
  deleteCookie(c, OAUTH_PENDING_COOKIE, { path: '/', secure: policy.secure, sameSite: policy.sameSite });
  if (!raw) return null;
  return parseHmacToken<OAuthPendingPayload>(raw, env.SESSION_SECRET);
}