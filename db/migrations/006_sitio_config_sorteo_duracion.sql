ALTER TABLE sitio_config
  ADD COLUMN IF NOT EXISTS sorteo_duracion_segundos integer NOT NULL DEFAULT 3;