ALTER TABLE rifa
  ADD COLUMN IF NOT EXISTS flier_base64 text,
  ADD COLUMN IF NOT EXISTS flier_mime varchar(32),
  ADD COLUMN IF NOT EXISTS mostrar_titulo boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS mostrar_fecha_sorteo boolean NOT NULL DEFAULT true;

UPDATE rifa
SET
  flier_mime = substring(flier_url from 'data:([^;]+);'),
  flier_base64 = substring(flier_url from 'base64,(.+)$')
WHERE flier_url IS NOT NULL
  AND flier_url LIKE 'data:image/%;base64,%'
  AND (flier_base64 IS NULL OR flier_base64 = '');