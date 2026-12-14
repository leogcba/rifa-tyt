import { apiUrl, oauthApiUrl } from '../lib/env';
import type {
  NumeroDetalle,
  OAuthProvider,
  PublicHomeResponse,
  PublicSession,
  EstadoNumero,
  RifaDetail,
  RifaListItem,
  RifaUpdatePayload,
  SorteoRifaView,
  VendidoSocio,
} from './types';

async function parseJson<T>(res: Response): Promise<T> {
  let data: T & { error?: string };
  try {
    data = (await res.json()) as T & { error?: string };
  } catch {
    throw new ApiError(res.status, res.status === 502 ? 'api_unreachable' : 'invalid_response');
  }
  if (!res.ok) {
    throw new ApiError(res.status, data.error ?? res.statusText);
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

export type SiteConfig = {
  titulo: string;
  iconoUrl: string | null;
  sorteoDuracionSegundos: number;
};

export async function fetchSiteConfig() {
  return parseJson<SiteConfig>(await fetch(apiUrl('/api/config/sitio'), fetchOpts));
}

export async function fetchAdminConfiguracion() {
  return parseJson<{ config: SiteConfig }>(
    await fetch(apiUrl('/api/admin/configuracion'), fetchOpts)
  );
}

export async function updateAdminConfiguracion(body: {
  titulo: string;
  iconoUrl?: string | null;
  sorteoDuracionSegundos?: number;
}) {
  return parseJson<{ ok: boolean; config: SiteConfig }>(
    await fetch(apiUrl('/api/admin/configuracion'), {
      ...fetchOpts,
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  );
}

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

export async function fetchSocioPreview(dni: string) {
  return parseJson<{ found: boolean; apellido?: string; nombre?: string }>(
    await fetch(apiUrl(`/api/auth/socio-preview/${encodeURIComponent(dni)}`), fetchOpts)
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
    apellido?: string;
    nombre?: string;
  }>(await fetch(apiUrl('/api/admin/me'), fetchOpts));
}

export async function createAdminRifa() {
  return parseJson<{ id: string }>(
    await fetch(apiUrl('/api/admin/rifas'), { ...fetchOpts, method: 'POST' })
  );
}

export async function fetchAdminRifa(id: string) {
  return parseJson<{ rifa: RifaDetail }>(await fetch(apiUrl(`/api/admin/rifas/${id}`), fetchOpts));
}

export async function updateAdminRifa(id: string, body: RifaUpdatePayload) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl(`/api/admin/rifas/${id}`), {
      ...fetchOpts,
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  );
}

export async function activarAdminRifa(id: string) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl(`/api/admin/rifas/${id}/activar`), { ...fetchOpts, method: 'POST' })
  );
}

export async function desactivarAdminRifa(id: string) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl(`/api/admin/rifas/${id}/desactivar`), { ...fetchOpts, method: 'POST' })
  );
}

export async function deleteAdminRifa(id: string, confirmNombre: string) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl(`/api/admin/rifas/${id}`), {
      ...fetchOpts,
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmNombre }),
    })
  );
}

export async function fetchAdminRifaNumeros(id: string) {
  return parseJson<{
    numeros: { numero: number; estado: EstadoNumero }[];
    numerosPorFila: number;
    ventaCerrada: boolean;
  }>(await fetch(apiUrl(`/api/admin/rifas/${id}/numeros`), fetchOpts));
}

export async function fetchAdminVendidos(rifaId: string) {
  return parseJson<{
    rifa: { id: string; nombre: string; ventaCerrada: boolean };
    socios: VendidoSocio[];
  }>(await fetch(apiUrl(`/api/admin/rifas/${rifaId}/vendidos`), fetchOpts));
}

export async function marcarPagado(rifaId: string, numero: number) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl(`/api/admin/rifas/${rifaId}/numeros/${numero}/marcar-pagado`), {
      ...fetchOpts,
      method: 'POST',
    })
  );
}

export async function deshacerPago(rifaId: string, numero: number) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl(`/api/admin/rifas/${rifaId}/numeros/${numero}/deshacer-pago`), {
      ...fetchOpts,
      method: 'POST',
    })
  );
}

export async function cancelarReserva(rifaId: string, numero: number) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl(`/api/admin/rifas/${rifaId}/numeros/${numero}/cancelar-reserva`), {
      ...fetchOpts,
      method: 'POST',
    })
  );
}

export async function reestablecerAdminRifa(rifaId: string, confirmNombre: string) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl(`/api/admin/rifas/${rifaId}/reestablecer`), {
      ...fetchOpts,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmNombre }),
    })
  );
}

export async function lookupSocioByDni(dni: string) {
  return parseJson<{ found: boolean; apellido?: string; nombre?: string }>(
    await fetch(apiUrl(`/api/admin/socios/${encodeURIComponent(dni)}`), fetchOpts)
  );
}

export async function registroManualReserva(
  rifaId: string,
  body: { dni: string; apellido: string; nombre: string; numeros: number[] }
) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl(`/api/admin/rifas/${rifaId}/registro-manual`), {
      ...fetchOpts,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  );
}

export async function fetchAdminUsuarios() {
  return parseJson<{
    superAdministratorEmail: string;
    administradores: { email: string; createdAt: string }[];
  }>(await fetch(apiUrl('/api/admin/usuarios'), fetchOpts));
}

export async function addAdminUsuario(email: string) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl('/api/admin/usuarios'), {
      ...fetchOpts,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    })
  );
}

export async function fetchAdminSorteo(rifaId: string) {
  return parseJson<{ sorteo: SorteoRifaView }>(
    await fetch(apiUrl(`/api/admin/rifas/${rifaId}/sorteo`), fetchOpts)
  );
}

export async function ejecutarSorteo(rifaId: string, orden: number, repeat: boolean) {
  return parseJson<{
    ok: boolean;
    numero: number;
    apellido: string;
    nombre: string;
    premio: string;
    sorteadoAt: string;
    pool: number[];
  }>(
    await fetch(apiUrl(`/api/admin/rifas/${rifaId}/sorteo/tiradas/${orden}`), {
      ...fetchOpts,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repeat }),
    })
  );
}

export async function removeAdminUsuario(email: string) {
  return parseJson<{ ok: boolean }>(
    await fetch(apiUrl(`/api/admin/usuarios/${encodeURIComponent(email)}`), {
      ...fetchOpts,
      method: 'DELETE',
    })
  );
}