/** Base URL de la API; vacío = mismo origen (proxy /api en dev, dominio + Worker en prod). */
export function apiBaseUrl(): string {
  return import.meta.env.VITE_API_URL?.replace(/\/$/, '') ?? '';
}

export function apiUrl(path: string): string {
  const base = apiBaseUrl();
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
}

/**
 * OAuth redirects must hit the API host (Worker), not only the Vite proxy.
 * En local: definir VITE_API_URL=http://127.0.0.1:8787 en .env
 */
export function oauthApiUrl(path: string): string {
  const base = apiBaseUrl();
  if (base) return apiUrl(path);
  if (import.meta.env.DEV) return `http://127.0.0.1:8787${path.startsWith('/') ? path : `/${path}`}`;
  return apiUrl(path);
}