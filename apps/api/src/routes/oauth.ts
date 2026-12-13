import type { Context, Hono } from 'hono';
import { requireEnv, type Env } from '../env';
import { randomUrlSafe, pkceChallenge } from '../lib/pkce';
import { requestPublicOrigin } from '../lib/request-public-origin';
import { callbackUrl, providerConfig, webBaseUrl } from '../oauth/config';
import { googleAuthorizeUrl, googleExchangeCode, googleUserInfo } from '../oauth/google';
import {
  microsoftAuthorizeUrl,
  microsoftExchangeCode,
  microsoftUserInfo,
} from '../oauth/microsoft';
import {
  appleAuthorizeUrl,
  appleExchangeCode,
  appleUserFromIdToken,
  namesFromApple,
  type AppleFirstUser,
} from '../oauth/apple';
import { consumeOAuthPending, setOAuthPending } from '../oauth/pending-cookie';
import { upsertCuentaSocialAfterOAuth } from '../services/cuenta-social';
import { sql } from '../db';
import { setSessionCookie, type OAuthProvider } from '../session';

type AuthApp = Hono<{ Bindings: Env }>;

function splitName(name?: string): { nombre: string; apellido: string } {
  if (!name?.trim()) return { nombre: '', apellido: '' };
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return { nombre: parts[0], apellido: '' };
  return { apellido: parts.pop()!, nombre: parts.join(' ') };
}

function safeReturnTo(raw: string | undefined, env: Env): string {
  const base = webBaseUrl(env);
  if (!raw?.trim()) return '/';
  try {
    const url = new URL(raw, base);
    if (url.origin !== new URL(base).origin) return '/';
    return `${url.pathname}${url.search}${url.hash}` || '/';
  } catch {
    if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
    return '/';
  }
}

function redirectWithOAuth(web: string, path: string, params: Record<string, string>) {
  const url = new URL(path, web);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  return Response.redirect(url.toString(), 302);
}

async function readCallback(
  c: Context<{ Bindings: Env }>,
  provider: OAuthProvider
): Promise<{ code?: string; state?: string; error?: string; appleUser?: AppleFirstUser }> {
  if (provider === 'apple' && c.req.method === 'POST') {
    const body = await c.req.parseBody();
    const err = body.error ? String(body.error) : undefined;
    const userRaw = body.user;
    let appleUser: AppleFirstUser | undefined;
    if (typeof userRaw === 'string' && userRaw.trim()) {
      try {
        appleUser = JSON.parse(userRaw) as AppleFirstUser;
      } catch {
        appleUser = undefined;
      }
    }
    return {
      code: body.code ? String(body.code) : undefined,
      state: body.state ? String(body.state) : undefined,
      error: err,
      appleUser,
    };
  }
  return {
    code: c.req.query('code'),
    state: c.req.query('state'),
    error: c.req.query('error'),
  };
}

async function handleOAuthCallback(c: Context<{ Bindings: Env }>, provider: OAuthProvider) {
  const env = requireEnv(c.env);
  const config = providerConfig(env, provider);
  if (!config) return redirectWithOAuth(webBaseUrl(env), '/', { oauth: 'error', reason: 'provider_disabled' });

  const incoming = await readCallback(c, provider);
  if (incoming.error) {
    return redirectWithOAuth(webBaseUrl(env), '/', { oauth: 'error', reason: incoming.error });
  }

  const code = incoming.code;
  const state = incoming.state;
  if (!code || !state) {
    return redirectWithOAuth(webBaseUrl(env), '/', { oauth: 'error', reason: 'missing_code' });
  }

  const pending = await consumeOAuthPending(c, env);
  if (!pending || pending.state !== state || pending.provider !== provider) {
    return redirectWithOAuth(webBaseUrl(env), '/', { oauth: 'error', reason: 'invalid_state' });
  }

  const publicOrigin = requestPublicOrigin(c, env);
  const redirectUri = callbackUrl(publicOrigin, provider);

  try {
    let sub = '';
    let email = '';
    let nombre = '';
    let apellido = '';

    if (provider === 'google') {
      const { accessToken } = await googleExchangeCode({
        config,
        redirectUri,
        code,
        codeVerifier: pending.codeVerifier,
      });
      const rawProfile = await googleUserInfo(accessToken);
      sub = rawProfile.sub;
      email = rawProfile.email;
      const fromNames = splitName(rawProfile.name);
      nombre = rawProfile.given_name || fromNames.nombre || 'Socio';
      apellido = rawProfile.family_name || fromNames.apellido || '';
    } else if (provider === 'microsoft') {
      const { accessToken } = await microsoftExchangeCode(env, {
        config,
        redirectUri,
        code,
        codeVerifier: pending.codeVerifier,
      });
      const rawProfile = await microsoftUserInfo(accessToken);
      sub = rawProfile.sub;
      email = rawProfile.email;
      const fromNames = splitName(rawProfile.name);
      nombre = rawProfile.given_name || fromNames.nombre || 'Socio';
      apellido = rawProfile.family_name || fromNames.apellido || '';
    } else {
      const { idToken } = await appleExchangeCode({
        env,
        clientId: config.clientId,
        redirectUri,
        code,
      });
      const claims = appleUserFromIdToken(idToken);
      sub = claims.sub;
      email = claims.email ?? incoming.appleUser?.email ?? '';
      if (!email) email = `${claims.sub}@privaterelay.appleid.com`;
      const fromApple = namesFromApple(incoming.appleUser);
      nombre = fromApple.nombre || 'Socio';
      apellido = fromApple.apellido;
    }

    const query = sql(env.DATABASE_URL);
    const social = await upsertCuentaSocialAfterOAuth(query, provider, {
      sub,
      email,
      nombre,
      apellido,
    });

    await setSessionCookie(
      c,
      {
        email: social.email,
        provider,
        providerSub: social.providerSub,
        apellido: social.apellido,
        nombre: social.nombre,
        dni: social.dni,
      },
      env
    );

    const params: Record<string, string> = { oauth: 'ok' };
    if (!social.dni) params.needs_dni = '1';
    return redirectWithOAuth(webBaseUrl(env), pending.returnTo, params);
  } catch (e) {
    const reason = e instanceof Error ? e.message : 'oauth_failed';
    return redirectWithOAuth(webBaseUrl(env), pending.returnTo, { oauth: 'error', reason });
  }
}

export function registerOAuthRoutes(authRoutes: AuthApp) {
  const startHandler =
    (provider: OAuthProvider) => async (c: Context<{ Bindings: Env }>) => {
      const env = requireEnv(c.env);
      const config = providerConfig(env, provider);
      if (!config) {
        return c.json({ error: 'provider_not_configured' }, 503);
      }

      const returnTo = safeReturnTo(c.req.query('returnTo'), env);
      const context = (c.req.query('context') || 'reserve') as 'reserve' | 'admin' | 'switch';
      const state = randomUrlSafe(16);
      const codeVerifier = randomUrlSafe(48);
      const codeChallenge = await pkceChallenge(codeVerifier);

      await setOAuthPending(c, { state, codeVerifier, returnTo, context, provider }, env);

      const publicOrigin = requestPublicOrigin(c, env);
  const redirectUri = callbackUrl(publicOrigin, provider);
      let url: string;
      if (provider === 'google') {
        url = googleAuthorizeUrl({ config, redirectUri, state, codeChallenge });
      } else if (provider === 'microsoft') {
        url = microsoftAuthorizeUrl(env, { config, redirectUri, state, codeChallenge });
      } else {
        url = appleAuthorizeUrl({ config, redirectUri, state });
      }

      return c.redirect(url, 302);
    };

  authRoutes.get('/google/start', startHandler('google'));
  authRoutes.get('/google/callback', (c) => handleOAuthCallback(c, 'google'));
  authRoutes.get('/microsoft/start', startHandler('microsoft'));
  authRoutes.get('/microsoft/callback', (c) => handleOAuthCallback(c, 'microsoft'));
  authRoutes.get('/apple/start', startHandler('apple'));
  authRoutes.post('/apple/callback', (c) => handleOAuthCallback(c, 'apple'));
}