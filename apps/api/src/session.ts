import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Context } from 'hono';

export const SESSION_COOKIE = 'rifa_session';

export type OAuthProvider = 'google' | 'microsoft' | 'apple';

export type SessionPayload = {
  email: string;
  provider: OAuthProvider;
  dni?: string;
  apellido?: string;
  nombre?: string;
  exp: number;
};

const TTL_MS = 7 * 24 * 60 * 60 * 1000;

function encodeBase64Url(data: Uint8Array): string {
  let s = btoa(String.fromCharCode(...data));
  return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
}

async function sign(data: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await hmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return encodeBase64Url(new Uint8Array(sig));
}

export async function createSessionToken(
  partial: Omit<SessionPayload, 'exp'>,
  secret: string
): Promise<string> {
  const payload: SessionPayload = { ...partial, exp: Date.now() + TTL_MS };
  const body = encodeBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await sign(body, secret);
  return `${body}.${sig}`;
}

export async function parseSessionToken(token: string, secret: string): Promise<SessionPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = await sign(body, secret);
  if (sig.length !== expected.length) return null;
  let ok = 0;
  for (let i = 0; i < sig.length; i++) ok |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  if (ok !== 0) return null;
  try {
    const json = new TextDecoder().decode(decodeBase64Url(body));
    const payload = JSON.parse(json) as SessionPayload;
    if (!payload.exp || payload.exp < Date.now()) return null;
    if (!payload.email || !payload.provider) return null;
    return payload;
  } catch {
    return null;
  }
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