import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Context } from 'hono';
import { createHmacToken, parseHmacToken } from './lib/hmac-token';

export const SESSION_COOKIE = 'rifa_session';

export type OAuthProvider = 'google' | 'microsoft' | 'apple';

export type SessionPayload = {
  email: string;
  provider: OAuthProvider;
  providerSub?: string;
  dni?: string;
  apellido?: string;
  nombre?: string;
  exp: number;
};

const TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createSessionToken(
  partial: Omit<SessionPayload, 'exp'>,
  secret: string
): Promise<string> {
  return createHmacToken({ ...partial, exp: Date.now() + TTL_MS }, secret);
}

export async function parseSessionToken(token: string, secret: string): Promise<SessionPayload | null> {
  const payload = await parseHmacToken<SessionPayload>(token, secret);
  if (!payload?.email || !payload.provider) return null;
  return payload;
}

export async function getSession(c: Context, secret: string): Promise<SessionPayload | null> {
  const raw = getCookie(c, SESSION_COOKIE);
  if (!raw) return null;
  return parseSessionToken(raw, secret);
}

export async function setSessionCookie(c: Context, payload: Omit<SessionPayload, 'exp'>, secret: string) {
  const token = await createSessionToken(payload, secret);
  const secure = new URL(c.req.url).protocol === 'https:';
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    path: '/',
    maxAge: TTL_MS / 1000,
  });
}

export function clearSessionCookie(c: Context) {
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
}