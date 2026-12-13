const MAX_FLIER_BASE64_LEN = 3_400_000;
const MAX_ICON_BASE64_LEN = 800_000;
const FLIER_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const IMAGE_DATA_URL_RE =
  /^data:(image\/(?:jpeg|png|webp|gif|x-icon|vnd\.microsoft\.icon|svg\+xml));base64,([A-Za-z0-9+/]+=*)\s*$/i;

export type ParsedFlier = { mime: string; base64: string };

export function parseImageDataUrl(
  input: string | null | undefined,
  maxBase64Len = MAX_FLIER_BASE64_LEN
): ParsedFlier | null | 'invalid' {
  if (input == null || input === '') return null;
  const s = input.trim();
  if (!s) return null;
  const m = IMAGE_DATA_URL_RE.exec(s);
  if (!m) return 'invalid';
  const base64 = m[2];
  if (base64.length > maxBase64Len) return 'invalid';
  let mime = m[1].toLowerCase();
  if (mime === 'image/vnd.microsoft.icon') mime = 'image/x-icon';
  return { mime, base64 };
}

export function parseFlierDataUrl(
  input: string | null | undefined
): ParsedFlier | null | 'invalid' {
  const parsed = parseImageDataUrl(input, MAX_FLIER_BASE64_LEN);
  if (!parsed || parsed === 'invalid') return parsed;
  if (!FLIER_MIMES.has(parsed.mime)) return 'invalid';
  return parsed;
}

export function parseIconDataUrl(input: string | null | undefined): ParsedFlier | null | 'invalid' {
  return parseImageDataUrl(input, MAX_ICON_BASE64_LEN);
}

export function flierDataUrl(mime: string | null | undefined, base64: string | null | undefined): string | null {
  if (!mime || !base64) return null;
  return `data:${mime};base64,${base64}`;
}

export function readFlierDataUrl(row: {
  flier_base64?: string | null;
  flier_mime?: string | null;
  flier_url?: string | null;
}): string | null {
  const fromParts = flierDataUrl(
    row.flier_mime != null ? String(row.flier_mime) : null,
    row.flier_base64 != null ? String(row.flier_base64) : null
  );
  if (fromParts) return fromParts;
  if (row.flier_url != null && String(row.flier_url).trim()) return String(row.flier_url);
  return null;
}