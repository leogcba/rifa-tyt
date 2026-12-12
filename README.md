# Rifa TyT

Aplicación de rifas para el club TyT.

| Recurso | Ubicación |
|---------|-----------|
| Mock-up UX (canónico) | [`mockup/index.html`](mockup/index.html) |
| Mock-up (copia en docs) | `docs/mockup-interactivo/` |
| Requerimientos | [`docs/REQUERIMIENTOS.md`](docs/REQUERIMIENTOS.md) |
| Base de datos | `docs/DISEÑO-BASE-DE-DATOS.md` |
| **Arquitectura elegida** | `docs/ARQUITECTURA-DEPLOY.md` |

## Stack (producción)

- **Neon** — PostgreSQL
- **Cloudflare Pages** — frontend (`apps/web`, React + Ant Design, tema claro)
- **Cloudflare Workers** — API (`apps/api`)

## Desarrollo local

```bash
npm install

# 1) Neon: crear proyecto y copiar connection string (pooled)
cp .env.example .env
# editar DATABASE_URL, SUPER_ADMIN_EMAIL, SESSION_SECRET en .env

# 2) Migraciones (lee DATABASE_URL desde .env)
npm install
npm run db:migrate

# 3) API + front en paralelo
npm run env:sync   # genera apps/api/.dev.vars (MOCK_AUTH=true en local)
npm run dev        # ver URLs abajo

# Abrí en el navegador la **app web** (no la API):
#   http://127.0.0.1:5173/   o   http://localhost:5173/
# API (solo JSON): http://127.0.0.1:8787/api/health
#
# OAuth: ver docs/OAUTH.md — en local conviene VITE_API_URL=http://127.0.0.1:8787 en .env

# (opcional) por separado:
# npm run dev:api
# npm run dev:web
```

## Deploy (CI/CD gratuito)

**GitHub Actions** despliega en cada push a `main`:

1. Migraciones → **Neon**
2. **Cloudflare Worker** (`apps/api`)
3. **Cloudflare Pages** (`apps/web/dist`)

Guía completa: **[docs/DEPLOY-CICD.md](docs/DEPLOY-CICD.md)** (secrets, token API, rutas `/api/*`, Wrangler secrets).

Setup rápido de secretos en GitHub: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `DATABASE_URL`.

Deploy manual local (opcional): `npm run deploy:api` y `npx wrangler pages deploy apps/web/dist --project-name=rifa-tyt`.