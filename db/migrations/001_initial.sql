-- Rifa TyT — esquema inicial (PostgreSQL / Neon)
-- Ver docs/DISEÑO-BASE-DE-DATOS.md

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE proveedor_oauth AS ENUM ('google', 'microsoft', 'apple');
CREATE TYPE estado_numero AS ENUM ('libre', 'reservado', 'pagado');
CREATE TYPE estado_sorteo AS ENUM ('ganador', 'anulado');

CREATE TABLE socio (
  dni varchar(8) PRIMARY KEY,
  apellido varchar(120) NOT NULL DEFAULT '',
  nombre varchar(120) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cuenta_social (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proveedor proveedor_oauth NOT NULL,
  email varchar(320) NOT NULL,
  proveedor_sub varchar(255) NOT NULL,
  socio_dni varchar(8) REFERENCES socio (dni),
  nombre_perfil varchar(120) NOT NULL DEFAULT '',
  apellido_perfil varchar(120) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (proveedor, proveedor_sub)
);

CREATE TABLE administrador (
  email varchar(320) PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by_email varchar(320)
);

CREATE TABLE rifa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre varchar(200) NOT NULL,
  fecha_sorteo date NOT NULL,
  precio text NOT NULL DEFAULT '',
  cantidad_numeros int NOT NULL CHECK (cantidad_numeros >= 1),
  numeros_por_fila smallint NOT NULL CHECK (numeros_por_fila BETWEEN 4 AND 15),
  activa boolean NOT NULL DEFAULT false,
  permitir_repetir_tirada boolean NOT NULL DEFAULT false,
  eliminar_numero_anterior_sorteo boolean NOT NULL DEFAULT true,
  venta_cerrada boolean NOT NULL DEFAULT false,
  sorteo_desactivado boolean NOT NULL DEFAULT false,
  ganadores_no_reparticipan boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX ux_rifa_una_activa ON rifa (activa) WHERE activa = true;

CREATE TABLE premio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rifa_id uuid NOT NULL REFERENCES rifa (id) ON DELETE CASCADE,
  orden smallint NOT NULL,
  descripcion varchar(500) NOT NULL,
  UNIQUE (rifa_id, orden)
);

CREATE TABLE numero_rifa (
  rifa_id uuid NOT NULL REFERENCES rifa (id) ON DELETE CASCADE,
  numero int NOT NULL,
  estado estado_numero NOT NULL DEFAULT 'libre',
  socio_dni varchar(8) REFERENCES socio (dni),
  reservado_at timestamptz,
  pagado_at timestamptz,
  pagado_por_email varchar(320),
  PRIMARY KEY (rifa_id, numero),
  CHECK (
    (estado = 'libre' AND socio_dni IS NULL)
    OR (estado IN ('reservado', 'pagado') AND socio_dni IS NOT NULL)
  )
);

CREATE INDEX ix_numero_rifa_estado ON numero_rifa (rifa_id, estado);
CREATE INDEX ix_numero_rifa_socio ON numero_rifa (socio_dni, rifa_id);

CREATE TABLE sorteo_tirada (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rifa_id uuid NOT NULL REFERENCES rifa (id) ON DELETE CASCADE,
  premio_id uuid NOT NULL UNIQUE REFERENCES premio (id) ON DELETE CASCADE,
  ganador_numero int,
  sorteado_at timestamptz,
  FOREIGN KEY (rifa_id, ganador_numero) REFERENCES numero_rifa (rifa_id, numero)
);

CREATE TABLE sorteo_sorteado (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sorteo_tirada_id uuid NOT NULL REFERENCES sorteo_tirada (id) ON DELETE CASCADE,
  numero int NOT NULL,
  estado estado_sorteo NOT NULL,
  sorteado_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ix_sorteo_sorteado_tirada ON sorteo_sorteado (sorteo_tirada_id, sorteado_at);