ALTER TABLE rifa
  ADD COLUMN IF NOT EXISTS flier_url text,
  ADD COLUMN IF NOT EXISTS mostrar_flier boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS mostrar_premios boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS mostrar_precio boolean NOT NULL DEFAULT true;