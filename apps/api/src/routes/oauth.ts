import type { Context, Hono } from 'hono';
import { requireEnv, type Env } from '../env';
import { randomUrlSafe, pkceChallenge } from '../lib/pkce';
import { callbackUrl, providerConfig, webBaseUrl } from '../oauth/config';
import { googleAuthorizeUrl, googleExchangeCode, googleUserInfo } from '../oauth/google';
import {
  microsoftAuthorizeUrl,
  microsoftExchangeCode,
  microsoftUserInfo,
} from '../oauth/microsoft';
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

async function handleOAuthCallback(c: Context<{ Bindings: Env }>, provider: OAuthProvider) {
  const env = requireEnv(c.env);
  const config = providerConfig(env, provider);
  if (!config) return redirectWithOAuth(webBaseUrl(env), '/', { oauth: 'error', reason: 'provider_disabled' });

  const err = c.req.query('error');
  if (err) {
    return redirectWithOAuth(webBaseUrl(env), '/', { oauth: 'error', reason: err });
  }

  const code = c.req.query('code');
  const state = c.req.query('state');
  if (!code || !state) {
    return redirectWithOAuth(webBaseUrl(env), '/', { oauth: 'error', reason: 'missing_code' });
  }

  const pending = await consumeOAuthPending(c, env.SESSION_SECRET);
  if (!pending || pending.state !== state || pending.provider !== provider) {
    return redirectWithOAuth(webBaseUrl(env), '/', { oauth: 'error', reason: 'invalid_state' });
  }

  const redirectUri = callbackUrl(env, c.req.url, provider);

  try {
    let accessToken: string;
    if (provider === 'google') {
      ({ accessToken } = await googleExchangeCode({
        config,
        redirectUri,
        code,
        codeVerifier: pending.codeVerifier,
      }));
    } else if (provider === 'microsoft') {
      ({ accessToken } = await microsoftExchangeCode(env, {
        config,
        redirectUri,
        code,
        codeVerifier: pending.codeVerifier,
      }));
    } else {
      return redirectWithOAuth(webBaseUrl(env), pending.returnTo, {
        oauth: 'error',
        reason: 'apple_not_implemented',
      });
    }

    const rawProfile =
      provider === 'google'
        ? await googleUserInfo(accessToken)
        : await microsoftUserInfo(accessToken);

    const fromNames = splitName(rawProfile.name);
    const nombre = rawProfile.given_name || fromNames.nombre || 'Socio';
    const apellido = rawProfile.family_name || fromNames.apellido || '';

    const query = sql(env.DATABASE_URL);
    const social = await upsertCuentaSocialAfterOAuth(query, provider, {
      sub: rawProfile.sub,
      email: rawProfile.email,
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
      env.SESSION_SECRET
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
      if (provider === 'apple') {
        return c.json(
          { error: 'apple_requires_extra_setup', hint: 'Ver docs/OAUTH.md' },
          501
        );
      }

      const returnTo = safeReturnTo(c.req.query('returnTo'), env);
      const context = (c.req.query('context') || 'reserve') as 'reserve' | 'admin' | 'switch';
      const state = randomUrlSafe(16);
      const codeVerifier = randomUrlSafe(48);
      const codeChallenge = await pkceChallenge(codeVerifier);

      await setOAuthPending(
        c,
        { state, codeVerifier, returnTo, context, provider },
        env.SESSION_SECRET
      );

      const redirectUri = callbackUrl(env, c.req.url, provider);
      const url =
        provider === 'google'
          ? googleAuthorizeUrl({ config, redirectUri, state, codeChallenge })
          : microsoftAuthorizeUrl(env, { config, redirectUri, state, codeChallenge });

      return c.redirect(url, 302);
    };

  authRoutes.get('/google/start', startHandler('google'));
  authRoutes.get('/google/callback', (c) => handleOAuthCallback(c, 'google'));
  authRoutes.get('/microsoft/start', startHandler('microsoft'));
  authRoutes.get('/microsoft/callback', (c) => handleOAuthCallback(c, 'microsoft'));
  authRoutes.get('/apple/start', startHandler('apple'));
  authRoutes.get('/apple/callback', (c) => handleOAuthCallback(c, 'apple'));
}