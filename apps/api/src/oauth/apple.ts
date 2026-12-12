import type { Env } from '../env';
import type { OAuthProviderConfig } from './config';

const AUTH = 'https://appleid.apple.com/auth/authorize';
const TOKEN = 'https://appleid.apple.com/auth/token';

function base64UrlEncode(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function pemToPkcs8(pem: string): ArrayBuffer {
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const raw = atob(body);
  const buf = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) buf[i] = raw.charCodeAt(i);
  return buf.buffer;
}

export async function buildAppleClientSecret(env: Env, clientId: string): Promise<string> {
  const staticSecret = env.APPLE_CLIENT_SECRET?.trim();
  if (staticSecret) return staticSecret;

  const teamId = env.APPLE_TEAM_ID?.trim();
  const keyId = env.APPLE_KEY_ID?.trim();
  const privateKeyPem = env.APPLE_PRIVATE_KEY?.replace(/\\n/g, '\n').trim();
  if (!teamId || !keyId || !privateKeyPem) {
    throw new Error('apple_missing_jwt_config');
  }

  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'ES256', kid: keyId, typ: 'JWT' };
  const payload = {
    iss: teamId,
    iat: now,
    exp: now + 60 * 60 * 24 * 30,
    aud: 'https://appleid.apple.com',
    sub: clientId,
  };
  const headerPart = base64UrlEncode(JSON.stringify(header));
  const payloadPart = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${headerPart}.${payloadPart}`;

  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToPkcs8(privateKeyPem),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(signingInput)
  );
  const der = new Uint8Array(sig);
  const signature = base64UrlEncode(der);
  return `${signingInput}.${signature}`;
}

export function appleAuthorizeUrl(opts: {
  config: OAuthProviderConfig;
  redirectUri: string;
  state: string;
}): string {
  const p = new URLSearchParams({
    client_id: opts.config.clientId,
    redirect_uri: opts.redirectUri,
    response_type: 'code',
    scope: 'name email',
    response_mode: 'form_post',
    state: opts.state,
  });
  return `${AUTH}?${p}`;
}

export async function appleExchangeCode(opts: {
  env: Env;
  clientId: string;
  redirectUri: string;
  code: string;
}): Promise<{ idToken: string }> {
  const clientSecret = await buildAppleClientSecret(opts.env, opts.clientId);
  const body = new URLSearchParams({
    client_id: opts.clientId,
    client_secret: clientSecret,
    code: opts.code,
    redirect_uri: opts.redirectUri,
    grant_type: 'authorization_code',
  });
  const res = await fetch(TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`apple_token_${res.status}`);
  const data = (await res.json()) as { id_token?: string };
  if (!data.id_token) throw new Error('apple_no_id_token');
  return { idToken: data.id_token };
}

export function decodeJwtPayload<T = Record<string, unknown>>(jwt: string): T {
  const part = jwt.split('.')[1];
  if (!part) throw new Error('invalid_jwt');
  const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(json) as T;
}

export type AppleIdToken = {
  sub: string;
  email?: string;
  email_verified?: string | boolean;
};

export function appleUserFromIdToken(idToken: string): AppleIdToken {
  return decodeJwtPayload<AppleIdToken>(idToken);
}

export type AppleFirstUser = { name?: { firstName?: string; lastName?: string }; email?: string };

export function namesFromApple(first?: AppleFirstUser): { nombre: string; apellido: string } {
  if (!first?.name) return { nombre: '', apellido: '' };
  return {
    nombre: first.name.firstName?.trim() ?? '',
    apellido: first.name.lastName?.trim() ?? '',
  };
}