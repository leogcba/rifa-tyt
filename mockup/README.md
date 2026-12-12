# Rifa TyT — Mock-up interactivo

Prototipo HTML (mobile first) para validar flujos antes de implementar la app.

**Requerimientos (fuente de verdad):** [`docs/REQUERIMIENTOS.md`](../docs/REQUERIMIENTOS.md)  
**Copia archivada:** sincronizar con `cp mockup/index.html docs/mockup-interactivo/index.html`

## Cómo abrir

### Sitio público

```bash
open mockup/index.html
```

### Administración (`/admin`)

Con servidor estático desde la carpeta `mockup` (recomendado, para `app.config.json`):

```bash
cd mockup && python3 -m http.server 8080
# Público: http://localhost:8080/
# Admin:    http://localhost:8080/admin/
```

Sin servidor: en la barra del prototipo usá el enlace **abrir** o abrí `admin/index.html` (redirige con `#/admin`).

## Rutas (comportamiento del producto)

- **Pública:** solo grilla y reservas; no hay acceso al panel admin desde la UI pública.
- **`/admin`:** login social (mismo que socios); solo emails **SuperAdministrador** (`app.config.json`) o **administradores** listados en **Usuarios**.
- Al entrar a `/admin`: si hay rifa activa → **Números vendidos**; si no → **Rifas**.

## Demo rápido admin

| Proveedor mock | Email | Rol |
|----------------|-------|-----|
| Microsoft | `admin@tyt.org` | SuperAdministrador (config) |
| Google | `socio@gmail.com` | Socio (público) |

Config: `app.config.json` (ver `app.config.example.json`). SuperAdministrador no se edita ni elimina en la app.

## Qué incluye

### Público

- Premios (con **ganador** por premio ya sorteado), **Precio** solo si hay texto, grilla, reserva, login social, DNI, card de socio, **Cambiar usuario**.
- **Venta cerrada:** leyenda «Venta de números finalizada», disponibles en solo lectura.

### Admin

- Rifas, **Usuarios**, editar rifa, **Números vendidos**, sorteo, export XLSX.
- Vendidos: búsqueda con **×**, filtro **Reservados/Pagados** (ícono + punto verde), filtros **persistentes por rifa** en `localStorage`.
- Menú **⋯**: **Registro manual** (multi-número, lookup DNI) y exportar.

### Implementación real

- `apps/web`: **Ant Design**, solo **tema claro** (equivalente funcional a este mock).

## Persistencia

- Datos de demo y `filterPrefs.adminSold` en `localStorage` (`rifa-tyt-mockup-v5`).

## Notas

- La grilla pública usa la rifa **activa**.
- Varios perfiles sociales pueden compartir el mismo **DNI** (identidad única del socio).
- Este mock-up **no** incluye backend ni OAuth real.