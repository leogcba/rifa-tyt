import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Context } from 'hono';
import { createHmacToken, parseHmacToken } from './lib/hmac-token';
import { cookiePolicy } from './lib/cookie-policy';
import type { Env } from './env';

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

export async function setSessionCookie(c: Context, payload: Omit<SessionPayload, 'exp'>, env: Env) {
  const token = await createSessionToken(payload, env.SESSION_SECRET);
  const policy = cookiePolicy(c, env);
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: policy.secure,
    sameSite: policy.sameSite,
    path: '/',
    maxAge: TTL_MS / 1000,
  });
}

export function clearSessionCookie(c: Context, env: Env) {
  const policy = cookiePolicy(c, env);
  deleteCookie(c, SESSION_COOKIE, {
    path: '/',
    secure: policy.secure,
    sameSite: policy.sameSite,
  });
}