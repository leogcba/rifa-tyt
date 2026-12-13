import { flierDataUrl, parseIconDataUrl } from '../lib/flier';
import type { SqlTag } from '../sql';

export type SitioConfigView = {
  titulo: string;
  iconoUrl: string | null;
  sorteoDuracionSegundos: number;
};

export const DEFAULT_SORTEO_DURACION_SEGUNDOS = 3;
const MIN_SORTEO_DURACION_SEGUNDOS = 1;
const MAX_SORTEO_DURACION_SEGUNDOS = 120;

const DEFAULT: SitioConfigView = {
  titulo: 'Rifa TyT',
  iconoUrl: null,
  sorteoDuracionSegundos: DEFAULT_SORTEO_DURACION_SEGUNDOS,
};

function normalizeSorteoDuracionSegundos(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_SORTEO_DURACION_SEGUNDOS;
  const rounded = Math.round(n);
  if (rounded < MIN_SORTEO_DURACION_SEGUNDOS || rounded > MAX_SORTEO_DURACION_SEGUNDOS) {
    return DEFAULT_SORTEO_DURACION_SEGUNDOS;
  }
  return rounded;
}

export async function fetchSitioConfig(query: SqlTag): Promise<SitioConfigView> {
  const rows = await query`
    SELECT titulo, icono_base64, icono_mime, sorteo_duracion_segundos
    FROM sitio_config WHERE id = 1 LIMIT 1
  `;
  if (!rows.length) return DEFAULT;
  const r = rows[0] as {
    titulo: string;
    icono_base64: string | null;
    icono_mime: string | null;
    sorteo_duracion_segundos?: number | null;
  };
  const titulo = String(r.titulo || 'Rifa TyT').trim() || 'Rifa TyT';
  const iconoUrl = flierDataUrl(
    r.icono_mime != null ? String(r.icono_mime) : null,
    r.icono_base64 != null ? String(r.icono_base64) : null
  );
  const sorteoDuracionSegundos = normalizeSorteoDuracionSegundos(r.sorteo_duracion_segundos);
  return { titulo, iconoUrl, sorteoDuracionSegundos };
}

export async function updateSitioConfig(
  query: SqlTag,
  input: { titulo: string; iconoUrl?: string | null; sorteoDuracionSegundos?: number }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const titulo = input.titulo.trim() || 'Rifa TyT';
  if (titulo.length > 200) return { ok: false, error: 'titulo_too_long' };

  let sorteoDuracionSegundos = DEFAULT_SORTEO_DURACION_SEGUNDOS;
  if (input.sorteoDuracionSegundos !== undefined) {
    const n = Math.round(Number(input.sorteoDuracionSegundos));
    if (
      !Number.isFinite(n) ||
      n < MIN_SORTEO_DURACION_SEGUNDOS ||
      n > MAX_SORTEO_DURACION_SEGUNDOS
    ) {
      return { ok: false, error: 'sorteo_duracion_invalid' };
    }
    sorteoDuracionSegundos = n;
  }

  let iconoBase64: string | null = null;
  let iconoMime: string | null = null;

  if (input.iconoUrl !== undefined) {
    if (input.iconoUrl == null || input.iconoUrl === '') {
      iconoBase64 = null;
      iconoMime = null;
    } else {
      const parsed = parseIconDataUrl(input.iconoUrl);
      if (parsed === 'invalid' || parsed === null) return { ok: false, error: 'icono_invalid' };
      iconoBase64 = parsed.base64;
      iconoMime = parsed.mime;
    }
  } else {
    const rows = await query`
      SELECT icono_base64, icono_mime, sorteo_duracion_segundos
      FROM sitio_config WHERE id = 1 LIMIT 1
    `;
    if (rows.length) {
      const row = rows[0] as {
        icono_base64: string | null;
        icono_mime: string | null;
        sorteo_duracion_segundos?: number | null;
      };
      iconoBase64 = row.icono_base64 != null ? String(row.icono_base64) : null;
      iconoMime = row.icono_mime != null ? String(row.icono_mime) : null;
      if (input.sorteoDuracionSegundos === undefined) {
        sorteoDuracionSegundos = normalizeSorteoDuracionSegundos(row.sorteo_duracion_segundos);
      }
    }
  }

  await query`
    INSERT INTO sitio_config (
      id, titulo, icono_base64, icono_mime, sorteo_duracion_segundos, updated_at
    )
    VALUES (1, ${titulo}, ${iconoBase64}, ${iconoMime}, ${sorteoDuracionSegundos}, now())
    ON CONFLICT (id) DO UPDATE SET
      titulo = EXCLUDED.titulo,
      icono_base64 = EXCLUDED.icono_base64,
      icono_mime = EXCLUDED.icono_mime,
      sorteo_duracion_segundos = EXCLUDED.sorteo_duracion_segundos,
      updated_at = now()
  `;

  return { ok: true };
}