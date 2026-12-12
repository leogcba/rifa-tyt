# Rifa TyT — Mock-up interactivo

Prototipo HTML (mobile first) para validar flujos antes de implementar la app.

**Copia en documentación:** `docs/mockup-interactivo/`  
**Requerimientos:** `docs/REQUERIMIENTOS.md`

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

- **Pública:** solo grilla y reservas; no hay acceso al panel admin desde la UI pública (sin toggle).
- **`/admin`:** login social (mismo que socios); solo emails **SuperAdministrador** (`app.config.json`) o **administradores** listados en **Usuarios**.

## Demo rápido admin

| Proveedor mock | Email | Rol |
|----------------|-------|-----|
| Microsoft | `admin@tyt.org` | SuperAdministrador (config) |
| Google | `socio@gmail.com` | Socio (público) |

Config: `app.config.json` (ver `app.config.example.json`). SuperAdministrador no se edita ni elimina en la app.

## Qué incluye

- Vista pública: premios, precios, grilla, reserva, login social, DNI, card de socio, **Cambiar usuario**.
- Vista admin: rifas, **Usuarios** (emails admin), editar rifa, números vendidos, sorteo, export XLSX.
- Persistencia en `localStorage` (`rifa-tyt-mockup-v5`).

## Notas

- La grilla usa la rifa **activa**.
- Varios perfiles sociales pueden compartir el mismo **DNI** (identidad única del socio).
- Este mock-up **no** incluye backend ni OAuth real.