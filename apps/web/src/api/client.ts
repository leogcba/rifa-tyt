import { apiUrl, oauthApiUrl } from '../lib/env';
import type {
  NumeroDetalle,
  OAuthProvider,
  PublicHomeResponse,
  PublicSession,
  RifaListItem,
} from './types';

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new ApiError(res.status, (data as { error?: string }).error ?? res.statusText);
  }
  return data as T;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string
  ) {
    super(code);
  }
}

const fetchOpts: RequestInit = { credentials: 'include' };

export async function fetchPublicConfig() {
  return parseJson<{
    oauthProviders: OAuthProvider[];
    mockAuth: boolean;
    oauthEnabled: boolean;
  }>(await fetch(apiUrl('/api/config/public'), fetchOpts));
}

export function startOAuthLogin(
  provider: OAuthProvider,
  opts: { returnTo?: string; context: 'reserve' | 'admin' | 'switch' }
) {
  const returnTo = opts.returnTo ?? `${window.location.pathname}${window.location.search}`;
  const q = new URLSearchParams({
    returnTo,
    context: opts.context,
  });
  window.location.href = oauthApiUrl(`/api/auth/${provider}/start?${q}`);
}

export async function fetchPublicHome(): Promise<PublicHomeResponse> {
  return parseJson(await fetch(apiUrl('/api/public/home'), fetchOpts));
}

export async function fetchNumeroDetalle(numero: number): Promise<NumeroDetalle> {
  return parseJson(await fetch(apiUrl(`/api/public/numero/${numero}`), fetchOpts));
}

export async function reservarNumero(numero: number) {
  return parseJson<{ ok: boolean; numero: number }>(
    await fetch(apiUrl('/api/public/reservar'), {
      ...fetchOpts,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numero }),
    })
  );
}

export async function fetchAuthSession() {
  return parseJson<{ loggedIn: boolean; session?: PublicSession }>(
    await fetch(apiUrl('/api/auth/session'), fetchOpts)
  );
}

export async function mockLogin(provider: OAuthProvider, dni?: string) {
  return parseJson<{ ok: boolean; session: PublicSession }>(
    await fetch(apiUrl('/api/auth/mock-login'), {
      ...fetchOpts,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, dni }),
    })
  );
}

export async function completeDni(dni: string, apellido?: string, nombre?: string) {
  // Works after OAuth or mock login (session cookie)
  return parseJson<{ ok: boolean; session: PublicSession }>(
    await fetch(apiUrl('/api/auth/complete-dni'), {
      ...fetchOpts,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dni, apellido, nombre }),
    })
  );
}

export async function logout() {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl('/api/auth/logout'), { ...fetchOpts, method: 'POST' })
  );
}

export async function fetchAdminRifas() {
  return parseJson<{ rifas: RifaListItem[] }>(
    await fetch(apiUrl('/api/admin/rifas'), fetchOpts)
  );
}

export async function fetchAdminLanding() {
  return parseJson<{ defaultView: 'vendidos' | 'rifas'; rifaActivaId: string | null }>(
    await fetch(apiUrl('/api/admin/landing'), fetchOpts)
  );
}

export async function fetchAdminMe() {
  return parseJson<{
    email: string;
    role: 'super' | 'admin';
    dni?: string;
  }>(await fetch(apiUrl('/api/admin/me'), fetchOpts));
}