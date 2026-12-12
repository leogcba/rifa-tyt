/** Limpia ?oauth=… tras callback del proveedor y devuelve flags. */
export function consumeOAuthReturn(): { ok: boolean; needsDni: boolean; error?: string } | null {
  const sp = new URLSearchParams(window.location.search);
  const oauth = sp.get('oauth');
  if (!oauth) return null;

  const needsDni = sp.get('needs_dni') === '1';
  const error = sp.get('reason') ?? undefined;
  window.history.replaceState({}, '', window.location.pathname);

  if (oauth === 'ok') return { ok: true, needsDni };
  if (oauth === 'error') return { ok: false, needsDni: false, error };
  return null;
}