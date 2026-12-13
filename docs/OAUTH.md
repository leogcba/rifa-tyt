# OAuth — Rifa TyT

Flujo **authorization code + PKCE** (Google/Microsoft) en el Worker (`apps/api`). **Apple** usa `response_mode=form_post` y callback **POST**. Tras el login, cookie de sesión y redirect al front (`PUBLIC_WEB_URL`).

## Proveedores

| Proveedor | Estado |
|-----------|--------|
| Google | ✅ |
| Microsoft (Entra / personal) | ✅ |
| Apple | ✅ (Services ID + JWT client secret o clave .p8) |

## URLs

| Entorno | Callback (registrar en el proveedor) |
|---------|--------------------------------------|
| Local API | `http://127.0.0.1:8787/api/auth/{google\|microsoft}/callback` |
| Local Apple | `http://127.0.0.1:8787/api/auth/apple/callback` (POST) |
| Producción (recomendado) | `https://rifa-tyt.pages.dev/api/auth/{google\|microsoft}/callback` |
| Producción Apple | `https://rifa-tyt.pages.dev/api/auth/apple/callback` (POST) |

El front llama a `/api` en el **mismo origen** (proxy en Pages → Worker). Registrar las URLs de **Pages**, no `workers.dev`.

`OAUTH_REDIRECT_BASE_URL` y `PUBLIC_WEB_URL` deben ser la URL del sitio (sin path).

### Cookies

Si el JS del front apunta a `workers.dev` (`VITE_API_URL`), la cookie queda en otro origen y muchos navegadores **no la envían** → loop de login. En CI dejar `VITE_API_URL` vacío.

## Variables de entorno

```bash
SESSION_SECRET=…
PUBLIC_WEB_URL=http://127.0.0.1:5173
OAUTH_REDIRECT_BASE_URL=http://127.0.0.1:8787
VITE_API_URL=http://127.0.0.1:8787

GOOGLE_CLIENT_ID=…
GOOGLE_CLIENT_SECRET=…

MICROSOFT_CLIENT_ID=…
MICROSOFT_CLIENT_SECRET=…
MICROSOFT_TENANT_ID=common

APPLE_CLIENT_ID=…   # Services ID (ej. org.club.signin)
# Opción A — JWT precalculado:
APPLE_CLIENT_SECRET=…
# Opción B — generado en runtime (recomendado en prod):
APPLE_TEAM_ID=…
APPLE_KEY_ID=…
APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
```

## Apple Developer

1. **Identifiers** → Services ID → habilitar “Sign in with Apple”.
2. **Return URL:** callback del Worker (`/api/auth/apple/callback`).
3. **Keys** → clave Sign in with Apple → descargar `.p8` → `APPLE_KEY_ID` + PEM en `APPLE_PRIVATE_KEY`.
4. **Domains:** dominio del front y del Worker según política de Apple.

Apple solo envía nombre/apellido en el **primer** login; el front pide DNI después con `complete-dni`.

## Desarrollo sin proveedores

`MOCK_AUTH=true` (local) → botones **Simular … (dev)**.

## Endpoints

- `GET /api/auth/{provider}/start?returnTo=/&context=reserve|admin|switch`
- `GET /api/auth/{google|microsoft}/callback`
- `POST /api/auth/apple/callback`
- `POST /api/auth/complete-dni`
- `GET /api/auth/socio-preview/:dni` (sesión requerida)
- `GET /api/auth/session` · `POST /api/auth/logout`