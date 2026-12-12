-- Datos demo (idempotente) para desarrollo local — alineado al mock-up

INSERT INTO socio (dni, apellido, nombre)
VALUES
  ('30123456', 'Pérez', 'Juan'),
  ('28990123', 'López', 'María'),
  ('35678901', 'Rodríguez', 'Ana')
ON CONFLICT (dni) DO NOTHING;

INSERT INTO administrador (email, created_by_email)
VALUES ('organizador@tyt.club', 'seed')
ON CONFLICT (email) DO NOTHING;

INSERT INTO rifa (
  id, nombre, fecha_sorteo, precio, cantidad_numeros, numeros_por_fila, activa,
  venta_cerrada, sorteo_desactivado, ganadores_no_reparticipan
)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'Rifa TyT 2026',
  '2026-03-15',
  E'Número único: $5.000\nPack 3 números: $12.000',
  500,
  10,
  true,
  false,
  false,
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO premio (id, rifa_id, orden, descripcion)
VALUES
  ('22222222-2222-4222-8222-222222222221', '11111111-1111-4111-8111-111111111111', 0, '1° Auto 0km'),
  ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 1, '2° Viaje a Bariloche'),
  ('22222222-2222-4222-8222-222222222223', '11111111-1111-4111-8111-111111111111', 2, '3° Smart TV 55"')
ON CONFLICT (id) DO NOTHING;

INSERT INTO sorteo_tirada (id, rifa_id, premio_id)
SELECT
  gen_random_uuid(),
  p.rifa_id,
  p.id
FROM premio p
WHERE p.rifa_id = '11111111-1111-4111-8111-111111111111'::uuid
  AND NOT EXISTS (
    SELECT 1 FROM sorteo_tirada st WHERE st.premio_id = p.id
  );

INSERT INTO numero_rifa (rifa_id, numero, estado)
SELECT '11111111-1111-4111-8111-111111111111'::uuid, g.n, 'libre'::estado_numero
FROM generate_series(1, 500) AS g(n)
ON CONFLICT (rifa_id, numero) DO NOTHING;

UPDATE numero_rifa SET
  estado = 'reservado',
  socio_dni = '30123456',
  reservado_at = '2026-02-10T14:30:00Z'::timestamptz,
  pagado_at = NULL
WHERE rifa_id = '11111111-1111-4111-8111-111111111111'::uuid AND numero = 7;

UPDATE numero_rifa SET
  estado = 'pagado',
  socio_dni = '28990123',
  reservado_at = '2026-01-05T11:00:00Z'::timestamptz,
  pagado_at = '2026-02-18T18:15:00Z'::timestamptz
WHERE rifa_id = '11111111-1111-4111-8111-111111111111'::uuid AND numero = 42;

UPDATE numero_rifa SET
  estado = 'reservado',
  socio_dni = '35678901',
  reservado_at = '2026-02-12T09:20:00Z'::timestamptz,
  pagado_at = NULL
WHERE rifa_id = '11111111-1111-4111-8111-111111111111'::uuid AND numero = 100;

UPDATE numero_rifa SET
  estado = 'pagado',
  socio_dni = '30123456',
  reservado_at = '2026-02-01T16:45:00Z'::timestamptz,
  pagado_at = '2026-02-20T12:00:00Z'::timestamptz
WHERE rifa_id = '11111111-1111-4111-8111-111111111111'::uuid AND numero = 256;

INSERT INTO rifa (
  id, nombre, fecha_sorteo, precio, cantidad_numeros, numeros_por_fila, activa, venta_cerrada
)
VALUES (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Rifa fin de año 2025',
  '2025-12-20',
  'Número: $2.000',
  200,
  8,
  false,
  true
)
ON CONFLICT (id) DO NOTHING;