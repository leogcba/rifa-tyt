# Rifa TyT

Aplicación de rifas para el club TyT.

| Recurso | Ubicación |
|---------|-----------|
| Mock-up UX | `mockup/` · `docs/mockup-interactivo/` |
| Requerimientos | `docs/REQUERIMIENTOS.md` |
| Base de datos | `docs/DISEÑO-BASE-DE-DATOS.md` |
| **Arquitectura elegida** | `docs/ARQUITECTURA-DEPLOY.md` |

## Stack (producción)

- **Neon** — PostgreSQL
- **Cloudflare Pages** — frontend (`apps/web`)
- **Cloudflare Workers** — API (`apps/api`)

## Desarrollo local

```bash
npm install

# 1) Neon: crear proyecto y copiar connection string (pooled)
cp apps/api/.dev.vars.example apps/api/.dev.vars
# editar DATABASE_URL, SUPER_ADMIN_EMAIL, SESSION_SECRET

# 2) Migraciones (requiere pg en el root — ver package.json opcional)
npm install pg --save-dev
DATABASE_URL="..." npm run db:migrate

# 3) API Worker
npm run dev:api    # http://127.0.0.1:8787

# 4) Web (proxy /api → Worker)
npm run dev:web    # http://127.0.0.1:5173
```

## Deploy (CI/CD gratuito)

**GitHub Actions** despliega en cada push a `main`:

1. Migraciones → **Neon**
2. **Cloudflare Worker** (`apps/api`)
3. **Cloudflare Pages** (`apps/web/dist`)

Guía completa: **[docs/DEPLOY-CICD.md](docs/DEPLOY-CICD.md)** (secrets, token API, rutas `/api/*`, Wrangler secrets).

Setup rápido de secretos en GitHub: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `DATABASE_URL`.

Deploy manual local (opcional): `npm run deploy:api` y `npx wrangler pages deploy apps/web/dist --project-name=rifa-tyt`.