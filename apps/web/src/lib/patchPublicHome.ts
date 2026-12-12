import type { EstadoNumero, PublicHomeResponse, PublicSession } from '../api/types';

export function patchNumeroEstado(
  data: PublicHomeResponse,
  numero: number,
  estado: EstadoNumero
): PublicHomeResponse {
  return {
    ...data,
    numeros: data.numeros.map((n) => (n.numero === numero ? { numero, estado } : n)),
  };
}

export function patchSession(data: PublicHomeResponse, session: PublicSession | null): PublicHomeResponse {
  return { ...data, session };
}

export function patchAfterReserve(
  data: PublicHomeResponse,
  numero: number,
  session: PublicSession
): PublicHomeResponse {
  const numeros = data.numeros.map((n) =>
    n.numero === numero ? { numero, estado: 'reservado' as const } : n
  );
  const prev = data.misNumeros ?? [];
  const exists = prev.some((m) => m.numero === numero);
  const misNumeros = exists
    ? prev.map((m) => (m.numero === numero ? { numero, estado: 'reservado' } : m))
    : [...prev, { numero, estado: 'reservado' }].sort((a, b) => a.numero - b.numero);
  return { ...data, session, numeros, misNumeros };
}

export function patchAfterLogout(data: PublicHomeResponse): PublicHomeResponse {
  return { ...data, session: null, misNumeros: [] };
}