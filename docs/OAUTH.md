# OAuth — Rifa TyT

Flujo **authorization code + PKCE** en el Worker (`apps/api`). Tras el login, la API guarda cookie de sesión y redirige al front (`PUBLIC_WEB_URL`).

## Proveedores

| Proveedor | Estado |
|-----------|--------|
| Google | ✅ Implementado |
| Microsoft (Entra / personal) | ✅ Implementado |
| Apple | ⏳ Requiere client secret JWT (pendiente) |

## URLs

| Entorno | Callback (registrar en el proveedor) |
|---------|--------------------------------------|
| Local API | `http://127.0.0.1:8787/api/auth/{google\|microsoft}/callback` |
| Producción | `https://<tu-worker>.workers.dev/api/auth/{google\|microsoft}/callback` |

`OAUTH_REDIRECT_BASE_URL` debe coincidir con el origen de esas URLs (sin path).

El usuario vuelve al sitio en `PUBLIC_WEB_URL` (ej. Pages).

### Cookies entre Pages y Workers (importante)

Si el front y la API están en **distinto origen** (ej. `*.pages.dev` y `*.workers.dev`), la sesión usa `SameSite=None; Secure` para que el navegador envíe la cookie en las llamadas `fetch` del front a la API.

`PUBLIC_WEB_URL` en el Worker debe ser **exactamente** la URL del sitio (sin barra final), igual que la que usás en CORS.

## Variables de entorno

En `.env` (raíz) y secretos del Worker en producción:

```bash
SESSION_SECRET=…
PUBLIC_WEB_URL=http://127.0.0.1:5173          # local
OAUTH_REDIRECT_BASE_URL=http://127.0.0.1:8787 # local

GOOGLE_CLIENT_ID=…
GOOGLE_CLIENT_SECRET=…

MICROSOFT_CLIENT_ID=…
MICROSOFT_CLIENT_SECRET=…
MICROSOFT_TENANT_ID=common   # opcional

# Front (local): misma API para cookies en OAuth
VITE_API_URL=http://127.0.0.1:8787
```

`npm run env:sync` copia claves OAuth a `apps/api/.dev.vars` si están en `.env`.

### Cloudflare (producción)

```bash
cd apps/api
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put MICROSOFT_CLIENT_ID
npx wrangler secret put MICROSOFT_CLIENT_SECRET
# opcional:
npx wrangler secret put OAUTH_REDIRECT_BASE_URL
```

En `[vars]` de `wrangler.toml` o dashboard: `PUBLIC_WEB_URL` = URL de Pages.

En GitHub **Variables**: `VITE_API_URL` = URL del Worker (ya usada en deploy).

## Google Cloud Console

1. Proyecto → **APIs & Services** → **Credentials** → **OAuth client ID** → Web application.
2. **Authorized redirect URIs:** URLs de callback de la tabla anterior.
3. Copiar Client ID y Secret a `.env`.

## Microsoft Entra

1. **App registrations** → New registration.
2. Redirect URI: Web → misma URL de callback.
3. **Certificates & secrets** → nuevo client secret.
4. API permissions: `openid`, `profile`, `email`, `User.Read` (Microsoft Graph).

## Desarrollo sin proveedores

Con `MOCK_AUTH=true` (automático en local) siguen disponibles **Simular … (dev)** en el modal de login.

## Endpoints

- `GET /api/auth/{provider}/start?returnTo=/&context=reserve|admin|switch`
- `GET /api/auth/{provider}/callback`
- `POST /api/auth/complete-dni` — vincular DNI tras primer OAuth
- `GET /api/auth/session` · `POST /api/auth/logout`