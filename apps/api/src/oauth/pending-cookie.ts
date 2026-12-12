import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Context } from 'hono';
import { createHmacToken, parseHmacToken } from '../lib/hmac-token';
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
  secret: string
) {
  const token = await createHmacToken({ ...data, exp: Date.now() + TTL_MS }, secret);
  const secure = new URL(c.req.url).protocol === 'https:';
  setCookie(c, OAUTH_PENDING_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    path: '/',
    maxAge: TTL_MS / 1000,
  });
}

export async function consumeOAuthPending(c: Context, secret: string): Promise<OAuthPendingPayload | null> {
  const raw = getCookie(c, OAUTH_PENDING_COOKIE);
  deleteCookie(c, OAUTH_PENDING_COOKIE, { path: '/' });
  if (!raw) return null;
  return parseHmacToken<OAuthPendingPayload>(raw, secret);
}