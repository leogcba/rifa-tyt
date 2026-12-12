# Rifa TyT — Diseño de base de datos

Modelo relacional orientado a **PostgreSQL 15+**. Ajustable a otros motores con tipos/enums equivalentes.

**Referencias:** [REQUERIMIENTOS.md](./REQUERIMIENTOS.md) · mock-up v5.

**Notas de diseño:**

- El **DNI** es la clave natural del socio (`socio.dni`).
- Varios registros en `cuenta_social` pueden apuntar al mismo `socio_dni`.
- Los **números** son por **rifa** (`numero_rifa`), no globales.
- El **SuperAdministrador** solo existe en `app.config` (no fila editable en BD); el resto de admins vive en `administrador`.
- La **sesión** OAuth no se persiste en BD (cookies/JWT).

---

## Diagrama entidad-relación

```mermaid
erDiagram
    SOCIO ||--o{ CUENTA_SOCIAL : "identifica"
    SOCIO ||--o{ NUMERO_RIFA : "reserva_paga"
    RIFA ||--|{ PREMIO : "tiene"
    RIFA ||--|{ NUMERO_RIFA : "contiene"
    RIFA ||--|{ SORTEO_TIRADA : "sortea"
    PREMIO ||--|| SORTEO_TIRADA : "una_tirada"
    SORTEO_TIRADA ||--o{ SORTEO_SORTEADO : "historial"
    NUMERO_RIFA }o--|| SORTEO_SORTEADO : "numero_ganador"

    SOCIO {
        varchar dni PK "7-8 dígitos"
        varchar apellido
        varchar nombre
        timestamptz created_at
        timestamptz updated_at
    }

    CUENTA_SOCIAL {
        uuid id PK
        enum proveedor "google|microsoft|apple"
        varchar email
        varchar proveedor_sub "sub OAuth"
        varchar dni FK "socio"
        varchar nombre_perfil
        varchar apellido_perfil
        timestamptz created_at
        timestamptz updated_at
    }

    ADMINISTRADOR {
        varchar email PK
        timestamptz created_at
        varchar created_by_email
    }

    RIFA {
        uuid id PK
        varchar nombre
        date fecha_sorteo
        text precio
        int cantidad_numeros
        smallint numeros_por_fila
        boolean activa
        boolean permitir_repetir_tirada
        boolean eliminar_numero_anterior_sorteo
        boolean venta_cerrada
        boolean sorteo_desactivado
        boolean ganadores_no_reparticipan
        timestamptz created_at
        timestamptz updated_at
    }

    PREMIO {
        uuid id PK
        uuid rifa_id FK
        smallint orden
        varchar descripcion
    }

    NUMERO_RIFA {
        uuid rifa_id FK
        int numero "1..cantidad"
        enum estado "libre|reservado|pagado"
        varchar socio_dni FK
        timestamptz reservado_at
        timestamptz pagado_at
        varchar pagado_por_email
    }

    SORTEO_TIRADA {
        uuid id PK
        uuid rifa_id FK
        uuid premio_id FK UK
        int ganador_numero
        timestamptz sorteado_at
    }

    SORTEO_SORTEADO {
        uuid id PK
        uuid sorteo_tirada_id FK
        int numero
        enum estado "ganador|anulado"
        timestamptz sorteado_at
    }
```

---

## Tablas y restricciones

### `socio`

| Columna | Tipo | Notas |
|---------|------|--------|
| `dni` | `varchar(8)` PK | Único en el sistema; solo dígitos |
| `apellido` | `varchar(120)` | Nombre canónico para rifa/export |
| `nombre` | `varchar(120)` | |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |

Índice opcional: búsqueda admin por `apellido`, `nombre` (trigram o `unaccent`).

---

### `cuenta_social`

Vincula identidad OAuth con socio (tras capturar DNI).

| Columna | Tipo | Notas |
|---------|------|--------|
| `id` | `uuid` PK | |
| `proveedor` | `proveedor_oauth` | ENUM |
| `email` | `varchar(320)` | Normalizado minúsculas |
| `proveedor_sub` | `varchar(255)` | `sub` del IdP (estable) |
| `socio_dni` | `varchar(8)` FK → `socio` | NOT NULL tras onboarding |
| `nombre_perfil` | `varchar(120)` | Copia al primer/login |
| `apellido_perfil` | `varchar(120)` | |
| `created_at` / `updated_at` | `timestamptz` | |

**UNIQUE** (`proveedor`, `proveedor_sub`) — una fila por cuenta OAuth.  
**UNIQUE** opcional (`proveedor`, `email`) si el producto lo exige.

> Varios `cuenta_social` con el mismo `socio_dni` = mismo socio, distintos logins.

---

### `administrador`

| Columna | Tipo | Notas |
|---------|------|--------|
| `email` | `varchar(320)` PK | Solo admins “delegados” |
| `created_at` | `timestamptz` | |
| `created_by_email` | `varchar(320)` | Quién dio el alta (super) |

El **SuperAdministrador** se resuelve en aplicación:  
`email = app.config.superAdministratorEmail` → rol `super` sin fila obligatoria en esta tabla.

---

### `rifa`

| Columna | Tipo | Notas |
|---------|------|--------|
| `id` | `uuid` PK | |
| `nombre` | `varchar(200)` | |
| `fecha_sorteo` | `date` | |
| `precio` | `text` | Multilínea, solo display |
| `cantidad_numeros` | `int` | ≥ 1 |
| `numeros_por_fila` | `smallint` | 4–15 |
| `activa` | `boolean` | **A lo sumo una** `true` (índice único parcial) |
| `permitir_repetir_tirada` | `boolean` | |
| `eliminar_numero_anterior_sorteo` | `boolean` | |
| `venta_cerrada` | `boolean` | |
| `sorteo_desactivado` | `boolean` | |
| `ganadores_no_reparticipan` | `boolean` | |
| `created_at` / `updated_at` | `timestamptz` | |

```sql
CREATE UNIQUE INDEX ux_rifa_una_activa ON rifa (activa) WHERE activa = true;
```

**Baja lógica (opcional):** `archivada_at` en lugar de DELETE si hay números vendidos.

---

### `premio`

| Columna | Tipo | Notas |
|---------|------|--------|
| `id` | `uuid` PK | |
| `rifa_id` | `uuid` FK → `rifa` ON DELETE CASCADE | |
| `orden` | `smallint` | 0..n-1, define índice de tirada |
| `descripcion` | `varchar(500)` | Texto mostrado en UI/sorteo |

**UNIQUE** (`rifa_id`, `orden`).

Al guardar rifa, sincronizar filas con la lista de premios del formulario.

---

### `numero_rifa`

Estado de cada número en una rifa.

| Columna | Tipo | Notas |
|---------|------|--------|
| `rifa_id` | `uuid` FK | |
| `numero` | `int` | 1 .. `rifa.cantidad_numeros` |
| `estado` | `estado_numero` | `libre` \| `reservado` \| `pagado` |
| `socio_dni` | `varchar(8)` FK nullable | Obligatorio si no `libre` |
| `reservado_at` | `timestamptz` | |
| `pagado_at` | `timestamptz` | |
| `pagado_por_email` | `varchar(320)` | Admin que marcó pago (auditoría) |

**PRIMARY KEY** (`rifa_id`, `numero`).

Check sugerido:

```sql
CHECK (
  (estado = 'libre' AND socio_dni IS NULL)
  OR (estado IN ('reservado','pagado') AND socio_dni IS NOT NULL)
);
```

Índices: `(rifa_id, estado)`, `(socio_dni, rifa_id)`.

**Concurrencia:** `UPDATE ... WHERE rifa_id = ? AND numero = ? AND estado = 'libre'` al reservar.

Opcional: precargar filas al crear/ampliar rifa, o materializar solo números vendidos + generar libres en lectura (el mock precarga 1..cantidad).

---

### `sorteo_tirada`

Una fila por **premio** de una rifa (estado actual de la tirada).

| Columna | Tipo | Notas |
|---------|------|--------|
| `id` | `uuid` PK | |
| `rifa_id` | `uuid` FK | |
| `premio_id` | `uuid` FK → `premio` | **UNIQUE** (1 tirada por premio) |
| `ganador_numero` | `int` | Número vigente; nullable si no se sorteó |
| `sorteado_at` | `timestamptz` | Última tirada efectiva |

`ganador_numero` debe existir en `numero_rifa` con `estado = pagado` (validar en app o trigger).

---

### `sorteo_sorteado`

Historial de números sorteados en una tirada (ganadores y anulados al repetir).

| Columna | Tipo | Notas |
|---------|------|--------|
| `id` | `uuid` PK | |
| `sorteo_tirada_id` | `uuid` FK | |
| `numero` | `int` | |
| `estado` | `estado_sorteo` | `ganador` \| `anulado` |
| `sorteado_at` | `timestamptz` | |

Índice: `(sorteo_tirada_id, sorteado_at)`.

Al repetir tirada con “eliminar anterior”: marcar fila previa `ganador` → `anulado`, insertar nuevo `ganador`.

---

## ENUMs

```sql
CREATE TYPE proveedor_oauth AS ENUM ('google', 'microsoft', 'apple');
CREATE TYPE estado_numero AS ENUM ('libre', 'reservado', 'pagado');
CREATE TYPE estado_sorteo AS ENUM ('ganador', 'anulado');
```

---

## Resolución de roles (aplicación)

| Condición | Rol |
|-----------|-----|
| `session.email = config.superAdministratorEmail` | `super` |
| `session.email IN administrador.email` | `admin` |
| Sesión con `cuenta_social` + `socio` | `socio` |
| Sin sesión | anónimo |

Ruta `/admin`: exige `super` o `admin` tras OAuth.

---

## Flujos → escrituras típicas

| Flujo | Tablas |
|-------|--------|
| Primer login social + DNI | `INSERT cuenta_social` o `UPDATE socio_dni`; `INSERT socio` ON CONFLICT UPDATE nombres |
| Reservar número | `UPDATE numero_rifa` (libre → reservado) |
| Marcar pagado | `UPDATE numero_rifa` + `pagado_por_email` |
| Alta admin | `INSERT administrador` (solo super) |
| Realizar sorteo | `INSERT sorteo_sorteado`; `UPDATE sorteo_tirada`; posible `UPDATE sorteo_sorteado` (anular) |
| Export XLSX | `JOIN numero_rifa` + `socio` WHERE `rifa_id` y estado ≠ libre |

---

## Fuera de la BD

| Dato | Dónde |
|------|--------|
| `superAdministratorEmail` | `app.config.json` / variables de entorno |
| Sesión / tokens OAuth | Cookie httpOnly o JWT de sesión |
| Cache grilla pública | Opcional (Redis); fuente de verdad = `numero_rifa` |

---

## Evolución sugerida

1. Migración inicial: tablas + enums + índice rifa activa.  
2. Job o trigger al crear rifa: `INSERT` masivo `numero_rifa` 1..N en estado `libre`.  
3. Seed: socio demo + rifa demo (solo entornos no productivos).