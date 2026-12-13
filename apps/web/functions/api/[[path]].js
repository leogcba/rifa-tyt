/**
 * Proxy same-origin /api/* → Worker.
 * Evita cookies de sesión cross-site (pages.dev ↔ workers.dev).
 */
const DEFAULT_API = 'https://rifa-tyt-api.leog-cba.workers.dev';

/** @type {import('@cloudflare/workers-types').PagesFunction} */
export async function onRequest(context) {
  const target = String(context.env.API_PROXY_TARGET || DEFAULT_API).replace(/\/$/, '');
  const incoming = new URL(context.request.url);
  const dest = new URL(`${incoming.pathname}${incoming.search}`, target);

  const headers = new Headers(context.request.headers);
  headers.set('X-Forwarded-Host', incoming.host);
  headers.set('X-Forwarded-Proto', incoming.protocol.replace(':', ''));

  /** @type {RequestInit} */
  const init = {
    method: context.request.method,
    headers,
    redirect: 'manual',
  };

  if (context.request.method !== 'GET' && context.request.method !== 'HEAD') {
    init.body = context.request.body;
  }

  return fetch(dest.toString(), init);
}