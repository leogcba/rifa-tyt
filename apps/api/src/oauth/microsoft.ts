import type { OAuthProviderConfig } from './config';
import type { Env } from '../env';

function tenant(env: Env): string {
  return env.MICROSOFT_TENANT_ID?.trim() || 'common';
}

export function microsoftAuthorizeUrl(
  env: Env,
  opts: {
    config: OAuthProviderConfig;
    redirectUri: string;
    state: string;
    codeChallenge: string;
  }
): string {
  const p = new URLSearchParams({
    client_id: opts.config.clientId,
    redirect_uri: opts.redirectUri,
    response_type: 'code',
    scope: 'openid profile email User.Read',
    state: opts.state,
    code_challenge: opts.codeChallenge,
    code_challenge_method: 'S256',
    response_mode: 'query',
  });
  return `https://login.microsoftonline.com/${tenant(env)}/oauth2/v2.0/authorize?${p}`;
}

export async function microsoftExchangeCode(
  env: Env,
  opts: {
    config: OAuthProviderConfig;
    redirectUri: string;
    code: string;
    codeVerifier: string;
  }
): Promise<{ accessToken: string }> {
  const body = new URLSearchParams({
    client_id: opts.config.clientId,
    client_secret: opts.config.clientSecret,
    code: opts.code,
    redirect_uri: opts.redirectUri,
    grant_type: 'authorization_code',
    code_verifier: opts.codeVerifier,
  });
  const res = await fetch(`https://login.microsoftonline.com/${tenant(env)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`microsoft_token_${res.status}`);
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error('microsoft_no_token');
  return { accessToken: data.access_token };
}

export async function microsoftUserInfo(accessToken: string): Promise<{
  sub: string;
  email: string;
  given_name?: string;
  family_name?: string;
  name?: string;
}> {
  const res = await fetch('https://graph.microsoft.com/oidc/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`microsoft_userinfo_${res.status}`);
  const data = (await res.json()) as {
    sub: string;
    email?: string;
    preferred_username?: string;
    given_name?: string;
    family_name?: string;
    name?: string;
  };
  const email = data.email || data.preferred_username || '';
  if (!email) throw new Error('microsoft_no_email');
  return { ...data, email };
}