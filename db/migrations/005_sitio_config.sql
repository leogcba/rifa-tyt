CREATE TABLE sitio_config (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  titulo varchar(200) NOT NULL DEFAULT 'Rifa TyT',
  icono_base64 text,
  icono_mime varchar(64),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO sitio_config (id, titulo)
VALUES (1, 'Rifa TyT')
ON CONFLICT (id) DO NOTHING;