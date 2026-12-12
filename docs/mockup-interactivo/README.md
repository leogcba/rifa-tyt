# Rifa TyT — Mock-up interactivo

Copia de referencia del prototipo validado.

**Fuente canónica:** [`mockup/index.html`](../../mockup/index.html) en la raíz del repo. Tras cambios de UX, sincronizar con:

```bash
cp mockup/index.html docs/mockup-interactivo/index.html
```

Requisitos funcionales actualizados: [REQUERIMIENTOS.md](../REQUERIMIENTOS.md).

## Cómo abrir

```bash
# Con servidor (recomendado)
cd docs/mockup-interactivo && python3 -m http.server 8080
```

- Público: `http://localhost:8080/`
- Admin: `http://localhost:8080/admin/`

Sin servidor: `open index.html` (público) o `open admin/index.html` (admin vía `#/admin`).

## Rutas

- Solo **`/admin`** expone administración; la vista pública no incluye panel admin.
- Login social **compartido** entre socio y admin; acceso admin por **email** autorizado.

## Configuración

- `app.config.json`: email del **SuperAdministrador** (no editable en la app).
- Ejemplo documentado: `docs/app.config.example.json`.

## Documentación

[../REQUERIMIENTOS.md](../REQUERIMIENTOS.md)