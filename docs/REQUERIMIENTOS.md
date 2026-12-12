# Rifa TyT — Requerimientos funcionales

Documento derivado del **mock-up interactivo** validado. Usar como referencia durante el diseño técnico y la implementación.

| Artefacto | Ubicación |
|-----------|-----------|
| Mock-up canónico (desarrollo) | `mockup/index.html` |
| Copia archivada en docs | `docs/mockup-interactivo/index.html` |

**Referencia UX:** abrir el mock-up en móvil y contrastar cada flujo antes de cerrar criterios de aceptación.

**Alcance del mock-up:** sin backend, sin autenticación real de admin ni de socios; datos de demo y preferencias de UI en `localStorage` (clave `rifa-tyt-mockup-v5`). La implementación en `apps/web` + `apps/api` debe cubrir seguridad, multi-rifa real, persistencia server-side donde corresponda y despliegue.

---

## 1. Objetivo del producto

Aplicación para gestionar rifas del club **TyT**: socios consultan una rifa activa, reservan números; administradores configuran rifas, registran pagos y ejecutan sorteos entre números pagados.

### 1.1 Principios de UX (validados)

- **UI:** librería **[Ant Design](https://ant.design/)** en `apps/web`; **solo tema claro** (sin dark mode ni conmutador de tema).
- **Mobile first** en la parte pública (ancho ~430px, safe areas).
- Grilla de números **sin scroll horizontal**; columnas configurables (4–15 por fila).
- Estados visuales claros: **disponible**, **reservado**, **pagado**.
- Flujos con pocos pasos: tocar número → reservar → login (si hace falta) → confirmar.

---

## 2. Rutas y alcance

| Ruta | Contenido |
|------|-----------|
| `/` (pública) | Rifa activa, grilla, reservas, login social de socios. **No** expone pantallas de administración. |
| `/admin` | Panel de administración (misma app, ruta dedicada). |

- Sin navegar a `/admin`, el usuario **solo** puede usar la parte pública.
- En el mock-up estático: `mockup/admin/` redirige a `index.html#/admin`; con servidor, usar rutas reales `/` y `/admin`.

---

## 3. Actores, identidad y permisos

| Actor | Acceso |
|--------|--------|
| **Visitante** | Vista pública sin sesión. |
| **Socio (usuario registrado)** | Vista pública con sesión; reserva de números. |
| **Administrador** | Panel `/admin`: rifas, números vendidos, sorteos, exportación. |
| **SuperAdministrador** | Todo lo anterior + gestión de la lista de administradores; definido en configuración, inmutable desde la UI. |

### 3.1 Login social (único flujo)

- Socios y personal administrativo usan el **mismo** login social (Google, Microsoft, Apple).
- Al iniciar sesión, el sistema debe registrar por perfil social:
  - **Nombre** y **apellido** (desde el proveedor OAuth).
  - **Email** del proveedor.
  - **DNI** (obligatorio la primera vez que se usa ese perfil; 7–8 dígitos).

### 3.2 Identidad por DNI

- El **DNI** es el identificador **único** del socio en la aplicación (reservas, pagos, exportaciones, sorteos).
- El **mismo DNI** puede asociarse a **varios perfiles sociales** (misma persona, distintas cuentas/proveedores).
- Varios perfiles con el mismo DNI comparten el mismo registro de socio y los mismos números reservados/pagados.

### 3.3 Acceso al panel `/admin`

- Al entrar a `/admin`, se presenta el **mismo overlay de login social** que en la reserva pública (mensaje contextual de administración).
- Tras autenticación completa (incluido DNI si es la primera vez con ese perfil), el servidor debe verificar el **email**:
  - Si coincide con el **SuperAdministrador** (`app.config`) → acceso total.
  - Si está en la lista de **administradores** habilitados → acceso al panel.
  - En cualquier otro caso → acceso denegado (sin funciones admin).
- Solo **administradores** y **superadministradores** pueden usar el panel.

### 3.4 Alta de administradores

- En **Admin → Usuarios** el SuperAdministrador registra administradores indicando **solo el email**.
- Nombre, apellido y DNI se completan cuando esa persona inicia sesión por primera vez con su proveedor social.
- El SuperAdministrador (email en configuración) **no** puede modificarse ni eliminarse desde la aplicación.
- Los administradores comunes pueden ser agregados o quitados por el SuperAdministrador.

### 3.5 Archivo de configuración

Archivo de despliegue (ej. `app.config.json`):

```json
{
  "superAdministratorEmail": "admin@ejemplo.org"
}
```

- Define el único **SuperAdministrador** del sistema.
- No editable desde la UI; cambios solo vía despliegue/ops.
- Ejemplo en repo: `mockup/app.config.example.json`.

---

## 4. Vista pública

### 4.1 Contenido de inicio (rifa activa)

Mostrar cuando exista **exactamente una rifa activa** (o la política acordada si hay cero activas):

- Título y metadatos: nombre, fecha de sorteo, cantidad de números, números por fila, indicador de **venta cerrada** si aplica.
- Card **Premios**: lista ordenada (una línea por premio). Si la tirada de ese premio ya se realizó, mostrar **número ganador** y **nombre del ganador** (apellido y nombre del socio dueño del número).
- Card **Precio** (debajo de Premios): texto libre multilínea (`precio` de la rifa). **No mostrar** la card si `precio` está vacío.
- **Leyenda** de colores y grilla del 1 a `cantidad`.
- Si `ventaCerrada` (**Cerrar venta de números**): leyenda **«Venta de números finalizada»** sobre la grilla; números **disponibles** en solo lectura (sin reserva); reservados/pagados siguen siendo consultables.
- Texto de ayuda: tocar un número disponible para reservar (o mensaje acorde si la venta está cerrada).

Si **no hay rifa activa**: mensaje informativo; sin grilla de números.

### 4.2 Sesión del socio

- **Sin sesión** al cargar: no mostrar card de usuario ni login automático; solo información y grilla.
- **Con sesión** (login social completado + DNI vinculado):
  - Card: apellido y nombre, DNI.
  - Listas de números **reservados** y **pagados** del socio en la rifa actual (píldoras por número).
  - Botón **Cambiar usuario**: cierra sesión y abre **de inmediato** el flujo de login (hint distinto al de reserva).
  - Si cancela el login sin completarlo: vuelve a la grilla sin sesión.

### 4.3 Identificación y reserva

1. Usuario toca número **disponible** → bottom sheet/modal con **Reservar** y **Cerrar**.
2. Si **venta cerrada** en la rifa: solo mensaje; sin reserva.
3. **Reservar**:
   - Si ya hay sesión con DNI → modal **Confirmar reserva** (texto con número y datos del socio; **sin** leyenda de irreversibilidad).
   - Si no hay sesión → overlay **Iniciar sesión** con proveedores (Google, Microsoft, Apple en producción; mock simula emails fijos).
4. **Primera vez** con ese proveedor/cuenta: paso adicional de **DNI** (7–8 dígitos). Nombre y apellido ya provienen del perfil social; si el DNI ya existe, el socio queda unificado bajo ese DNI.
5. Tras confirmar: el número pasa a **reservado** a nombre del socio; actualizar grilla y card de usuario.

**Reglas de negocio (mock):**

- Una reserva asocia número ↔ DNI.
- El mock no modela límite de números por socio ni conflictos concurrentes; la implementación debe definir **concurrencia** (optimistic lock / transacción) y políticas del club.

### 4.4 Consulta de números no disponibles

Al tocar número **reservado** o **pagado** (solo lectura):

| Estado | Mensaje |
|--------|---------|
| Reservado | `Reservado por: Apellido, Nombre (DNI)` |
| Pagado | `Comprado por: Apellido, Nombre (DNI)` |

Si no hay datos de socio, mostrar identificación mínima por DNI.

---

## 5. Administración — navegación

- Acceso únicamente por ruta **`/admin`** con cuenta habilitada.
- **Vista inicial al entrar:** si hay **rifa activa**, abrir **Números vendidos** de esa rifa; si **no** hay rifa activa, abrir el listado de **Rifas**.
- Menú principal (☰): **Rifas** y **Usuarios** (gestión de emails con permiso admin).
- Desde cada rifa en el listado:
  - **Números vendidos**
  - **Sorteo**
  - **Editar**
  - **Activar** (si inactiva) / **Desactivar** (si activa) / **Baja** (solo inactiva)
- Pantallas secundarias (vendidos, sorteo, editar) incluyen **Volver a Rifas**.
- Tras **Guardar** en editar: regresar al listado de rifas.

### 5.1 Usuarios (administradores)

- Mostrar **SuperAdministrador** (solo lectura, desde configuración).
- Listar administradores habilitados (email).
- **Agregar** / **quitar** emails (solo SuperAdministrador).
- Validar formato de email; no duplicar; no “agregar” al SuperAdministrador como entrada editable.

### 5.2 Listado de rifas

- **Orden:** rifa activa primero (resaltada); resto por **fecha de sorteo descendente**, luego **nombre** ascendente (locale `es`, sin distinguir mayúsculas).
- **Regla de activación:** puede haber **cero o una** rifa activa. Al activar una, las demás se desactivan.
- **Alta:** crea rifa inactiva con valores por defecto y abre edición.
- **Baja:** solo rifas **inactivas**, con confirmación.

---

## 6. Edición de rifa

Campos editables:

| Campo | Tipo | Notas |
|-------|------|--------|
| Nombre | texto | |
| Fecha de la rifa | fecha | |
| Premios | lista (una línea = un premio) | Orden define índice de tirada en sorteo |
| Precio | texto multilínea | Card **Precio** en público solo si el texto no está vacío (tras trim) |
| Cantidad de números | entero | No reducir por debajo del mayor número ya reservado/pagado |
| Números por fila | 4–15 | Solo afecta layout público |
| Ganadores no reparticipan | boolean | Excluye números ya ganadores en otras tiradas del mismo sorteo |
| Permitir repetir tirada | boolean | Habilita botón repetir y opción “eliminar anterior” |
| Eliminar número anterior al repetir | boolean | Solo aplica si “permitir repetir”; anula ganador previo en esa tirada |
| Cerrar venta | boolean | Bloquea nuevas reservas en público |
| Desactivar sorteo | boolean | Solo mostrable/editable si la rifa está **activa** |

Acciones:

- **Previsualizar grilla** (modal, sin persistir ventas reales).
- **Guardar cambios**: validar cantidad ≥ máximo número vendido; sincronizar array de tiradas con cantidad de premios.

---

## 7. Números vendidos (por rifa)

### 7.1 Cabecera y acciones

- Fila superior: **← Volver a Rifas** y menú **⋯** (*Más opciones*), desplegable:
  - **Registro manual**
  - **Exportar XLSX**
- No mostrar botones sueltos de registro/export en la misma fila que la búsqueda (van en el menú ⋯).

### 7.2 Listado por socio

Vista agrupada por **socio** (orden: apellido, nombre, DNI).

Por cada número reservado o pagado del socio:

- Chip con `#número`, estado **Reservado** / **Pagado**.
- Metadatos: fecha/hora de reserva; fecha/hora de pago si aplica.
- Acciones:
  - **Marcar como pagado** (solo si reservado).
  - **Deshacer pago** (solo si pagado) → vuelve a reservado.
  - **Cancelar reserva** (solo si reservado) → número libre.

### 7.3 Búsqueda y filtros

**Búsqueda** (placeholder: número, DNI, apellido o nombre):

- Comparación **sin acentos** y **case insensitive** para nombres/apellidos.
- Coincidencia por subcadena en DNI y número.
- Botón **×** (*Limpiar*) **dentro** del campo, a la derecha; deshabilitado si el campo está vacío.
- Al re-renderizar, **preservar foco y valor** del campo de búsqueda.

**Filtro por estado** (botón con ícono de filtro, junto a la búsqueda):

- Desplegable con **Reservados** y **Pagados** (selección exclusiva; volver a elegir la misma opción la desactiva).
- Sin opción de estado seleccionada: se listan **reservados y pagados**.
- Con una opción activa: solo ese estado; el ícono muestra un **punto verde**; sin filtro de estado, el ícono sin decoración.
- La búsqueda por texto y el filtro por estado se combinan.
- **Persistencia (mock):** búsqueda y filtro por estado en `filterPrefs.adminSold[rifaId]` dentro de `localStorage`; se restauran al volver a Números vendidos o al reabrir el panel.
- **Persistencia (implementación):** mismo comportamiento para el admin (p. ej. `localStorage` en el navegador o preferencias por usuario en servidor); clave por **rifa**.

### 7.4 Registro manual

Flujo para socios con poca familiaridad tecnológica (admin registra reserva en su nombre):

- Acceso: menú **⋯** → **Registro manual** (modal).
- **No** disponible si la rifa tiene **Cerrar venta de números** activo.
- Campos:
  - **DNI** (7–8 dígitos). Al perder foco (`blur`): si el socio existe, **autocompletar** apellido y nombre y mostrar mensaje; si no, indicar socio nuevo.
  - Apellido y nombre (obligatorios; editables si es socio nuevo).
  - **Grilla** de la rifa (como la pública): solo números **disponibles** son seleccionables; **selección múltiple** simultánea (resaltar selección).
- **Registrar reserva:** confirmación con lista de números; crear reservas para todos los seleccionados; actualizar socio si hace falta.
- Tras confirmar: cargar el **DNI** en el campo de **búsqueda** de Números vendidos para que el admin vea los chips y pueda **Marcar como pagado**.
- Cerrar modal y refrescar listado.

### 7.5 Exportar

**Exportar XLSX** (rifa seleccionada), desde menú **⋯**:

- Columnas: `Número`, `Nombre` (apellido, nombre), `Estado` (`Reservado` / `Pagado`).
- Archivo: `rifa-tyt-vendidos-{nombre-rifa}.xlsx`.

---

## 8. Sorteo (por rifa)

### 8.1 Habilitación

- Si `sorteoDesactivado`: pantalla informativa; sin tiradas.
- Si habilitado: una **tirada por cada premio** (índice alineado con lista de premios).

### 8.2 Pool de elegibles

- Solo números en estado **pagado** dentro del rango de la rifa.
- Excluir según configuración:
  - Números ya sorteados en **otras** tiradas de la misma rifa.
  - Si `ganadoresNoReparticipan`: números que fueron **ganador** en cualquier tirada previa.
  - Si `eliminarNumeroAnteriorSorteo` y se repite tirada: excluir también el ganador vigente anterior de **esa** tirada hasta sortear de nuevo.

### 8.3 Flujo de tirada

- **Realizar tirada** si aún no hay ganador válido para ese premio.
- **Repetir tirada** solo si `permitirRepetirTirada` y ya hubo ganador; pedir confirmación (mencionar anulación del número anterior si aplica).
- **Animación** ~5 segundos con números aleatorios del pool y barra de progreso; luego mostrar ganador (número y nombre del socio).
- Persistir: número ganador, premio, nombre ganador, `drawnAt`, historial de sorteados con estado `ganador` / `anulado`.

### 8.4 UI de resultados (admin)

- Por premio: estado actual, botones según reglas, historial de chips en la tirada.

### 8.5 Reflejo en vista pública

- Tras una tirada con ganador válido, en la card **Premios** de la rifa **activa** (misma rifa), por cada premio sorteado mostrar:
  - Texto del premio (sin cambios).
  - Línea **Ganador: #número · Apellido, Nombre** del socio titular del número (según estado persistido del número y socio).
- Si el premio aún no se sorteó, no mostrar línea de ganador.
- Actualizar al refrescar la vista pública o tras sortear desde admin (rifa activa).

---

## 9. Modelo de datos (referencia)

**Diseño relacional detallado:** [DISEÑO-BASE-DE-DATOS.md](./DISEÑO-BASE-DE-DATOS.md) (diagrama ER, tablas, índices y enums).

Adaptar en backend/DB; el mock usa un único objeto `numbers` global (limitación del prototipo). **En producción los números deben ser por rifa.**

### 9.1 Rifa (`Rifa`)

```
id, nombre, fecha (ISO date), premios[], precio (string),
cantidad, numsPorFila, activa (bool),
permitirRepetirTirada, eliminarNumeroAnteriorSorteo,
ventaCerrada, sorteoDesactivado, ganadoresNoReparticipan,
sorteoTiradas[]  // longitud = premios.length
```

### 9.2 Tirada (`Tirada`)

```
numero (ganador actual, opcional),
premio (texto), ganador (nombre display), drawnAt (ISO),
sorteados[]: { numero, drawnAt, estado: 'ganador' | 'anulado' }
```

### 9.3 Número (`NumeroRifa`)

```
numero (1..cantidad), status: 'free' | 'reserved' | 'paid',
dni (socio), reservedAt, paidAt (ISO o null)
```

### 9.4 Socio (`Member`)

```
dni, apellido, nombre
```

### 9.5 Perfil social (`SocialProfile`)

```
provider, email (clave compuesta en cliente),
dni, nombre, apellido
```

Varios perfiles pueden apuntar al mismo `dni`.

### 9.6 Sesión (cliente)

```
loggedIn, provider, email, dni, apellido, nombre
```

### 9.7 Administradores (persistencia)

```
adminEmails: string[]   // emails con rol administrador (sin incluir super, que vive en config)
```

### 9.8 Configuración (`app.config`)

```
superAdministratorEmail: string
```

### 9.9 Preferencias de UI — filtros admin (cliente / mock)

```
filterPrefs: {
  adminSold: {
    [rifaId]: { search: string, status: null | 'reserved' | 'paid' }
  }
}
```

Solo afecta la experiencia del panel (no reglas de negocio). En producción puede omitirse en BD y persistirse en el cliente.

---

## 10. Requerimientos no funcionales (implementación)

- **Stack UI:** React + **Ant Design**, **solo tema claro** (`apps/web/src/theme.ts`); equivalencia funcional con el mock-up en componentes Ant Design.
- **Responsive** público; admin usable en móvil y desktop.
- **Accesibilidad:** modales con `role="dialog"`, `aria-modal`, etiquetas en formularios.
- **i18n:** español (Argentina) para fechas (`dd/mm/yyyy`, `toLocaleString('es-AR')`).
- **Seguridad:** validar en servidor la ruta `/admin`, la lista de emails admin y el rol super; no confiar en el cliente para pagos, sorteos ni edición de rifas.
- **Auditoría:** conservar timestamps de reserva y pago (y opcionalmente usuario admin que marcó pago).
- **Sorteo:** en producción usar generador criptográficamente seguro y registro auditable del resultado (el mock usa `Math.random`).

---

## 11. Fuera de alcance (explícito en mock-up)

- ~~Integración OAuth real~~ implementada (Google/Microsoft/Apple); el mock sigue disponible en desarrollo.
- Notificaciones (email/WhatsApp) de reserva o pago.
- Pasarela de pagos en línea.
- Múltiples rifas activas a la vez en público.
- Pantallas legacy `pub-dni` / `pub-pick` (ocultas en el flujo actual).

---

## 12. Criterios de aceptación sugeridos (checklist)

- [ ] Rutas: público en `/`; admin solo en `/admin`; sin enlace interno que exponga admin desde público.
- [ ] Login social único; registro de nombre, apellido y DNI por perfil; DNI único de socio; varios perfiles → mismo DNI.
- [ ] `/admin`: login social; solo emails admin/super; denegación para el resto.
- [ ] Config: superadmin en archivo; no editable en UI.
- [ ] Admin → Usuarios: alta por email; super gestiona lista; demo de primer login completa datos.
- [ ] Público: premios con ganadores post-sorteo, precio condicional, venta cerrada (grilla read-only + leyenda), reserva y mensajes según mock-up.
- [ ] Admin: entrada a **Números vendidos** si hay rifa activa; si no, **Rifas**.
- [ ] Admin vendidos: búsqueda (× integrado), filtro estado (ícono + punto verde), persistencia de filtros por rifa.
- [ ] Admin vendidos: menú ⋯ (registro manual + export), registro manual multi-número y filtro por DNI tras registrar.
- [ ] Admin: rifas, sorteo, export XLSX según mock-up.
- [ ] Front de producción: Ant Design, tema claro únicamente.

---

## 13. Historial del documento

| Fecha | Notas |
|-------|--------|
| 2025-12-11 | Versión inicial tras validación del mock-up interactivo v4 (`rifa-tyt-mockup-v4`). |
| 2025-12-12 | Rutas `/` y `/admin`, identidad por DNI, usuarios admin, config superadmin, login social compartido (mock-up v5). |
| 2026-12-12 | Público: precio condicional, ganadores en premios, venta cerrada read-only. Admin vendidos: menú ⋯, registro manual, filtros persistentes, vista inicial vendidos. UI implementación: Ant Design tema claro. |