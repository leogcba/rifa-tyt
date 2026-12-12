import type { Env } from '../env';
import type { OAuthProvider } from '../session';

export type OAuthProviderConfig = {
  clientId: string;
  clientSecret: string;
};

export function oauthRedirectBase(env: Env, requestUrl: string): string {
  const explicit = env.OAUTH_REDIRECT_BASE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, '');
  const url = new URL(requestUrl);
  return `${url.protocol}//${url.host}`;
}

export function callbackUrl(env: Env, requestUrl: string, provider: OAuthProvider): string {
  return `${oauthRedirectBase(env, requestUrl)}/api/auth/${provider}/callback`;
}

export function webBaseUrl(env: Env): string {
  return (env.PUBLIC_WEB_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
}

export function providerConfig(env: Env, provider: OAuthProvider): OAuthProviderConfig | null {
  if (provider === 'google') {
    const clientId = env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) return null;
    return { clientId, clientSecret };
  }
  if (provider === 'microsoft') {
    const clientId = env.MICROSOFT_CLIENT_ID?.trim();
    const clientSecret = env.MICROSOFT_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) return null;
    return { clientId, clientSecret };
  }
  if (provider === 'apple') {
    const clientId = env.APPLE_CLIENT_ID?.trim();
    if (!clientId) return null;
    const hasStatic = !!env.APPLE_CLIENT_SECRET?.trim();
    const hasJwt =
      !!env.APPLE_TEAM_ID?.trim() &&
      !!env.APPLE_KEY_ID?.trim() &&
      !!env.APPLE_PRIVATE_KEY?.trim();
    if (!hasStatic && !hasJwt) return null;
    return { clientId, clientSecret: env.APPLE_CLIENT_SECRET?.trim() ?? 'jwt' };
  }
  return null;
}

export function enabledProviders(env: Env): OAuthProvider[] {
  const out: OAuthProvider[] = [];
  if (providerConfig(env, 'google')) out.push('google');
  if (providerConfig(env, 'microsoft')) out.push('microsoft');
  if (providerConfig(env, 'apple')) out.push('apple');
  return out;
}