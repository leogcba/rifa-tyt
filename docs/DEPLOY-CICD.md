# Deploy con CI/CD gratuito

Pipeline: **GitHub Actions** (gratis en repos públicos y con cupo generoso en privados) despliega a **Cloudflare** (Workers + Pages) y aplica migraciones en **Neon**.

| Workflow | Cuándo | Qué hace |
|----------|--------|----------|
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | PR y push a `main` | `npm ci`, typecheck API, build web |
| [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) | Push a `main` o manual | Migraciones → Worker → Pages |

---

## Arquitectura del deploy

```text
git push main
    │
    ├─► Job migrate ──► Neon (DATABASE_URL) · db/migrations/
    │
    ├─► Job deploy-api ──► Cloudflare Worker · apps/api
    │
    └─► Job deploy-web ──► npm build · Pages · apps/web/dist
```

**Mismo dominio (recomendado):**

1. **Pages** en `tudominio.org` (custom domain en Cloudflare).
2. **Worker route:** `tudominio.org/api/*` → script `rifa-tyt-api` (Dashboard → Workers & Pages → rifa-tyt-api → Settings → Domains & Routes).

Así el front usa rutas relativas `/api/...` sin CORS.

---

## Configuración única (manual)

### 1. Neon

1. Crear proyecto en [neon.tech](https://neon.tech).
2. Copiar **connection string pooled** (producción).
3. Aplicar migraciones una vez en local si querés validar:  
   `DATABASE_URL="..." npm run db:migrate`

### 2. Cloudflare

1. Cuenta en Cloudflare; el dominio (opcional al inicio) puede ser `*.pages.dev` y `*.workers.dev`.
2. **API token** (My Profile → API Tokens → Create):
   - Permisos: **Account** → Cloudflare Workers Scripts **Edit**
   - **Account** → Cloudflare Pages **Edit**
   - **Account** → Account Settings **Read**
3. Anotar **Account ID** (dashboard derecha).

### 3. Worker — secretos (no van en Git)

Una sola vez (local o Dashboard):

```bash
cd apps/api
npx wrangler secret put DATABASE_URL      # mismo pooled string que en GitHub
npx wrangler secret put SUPER_ADMIN_EMAIL
npx wrangler secret put SESSION_SECRET
```

El workflow **no** redefine secretos en cada deploy; Wrangler conserva los ya configurados en el worker.

### 4. Pages

- Primera vez: el workflow ejecuta `wrangler pages project create rifa-tyt` si el proyecto no existe, luego `pages deploy`.
- Alternativa manual: **Workers & Pages → Pages → Create** → nombre `rifa-tyt` → **Direct Upload** (no hace falta conectar Git).
- Custom domain: Pages → proyecto → Custom domains.

### 5. GitHub — secrets y variables

**Settings → Secrets and variables → Actions**

| Nombre | Tipo | Uso |
|--------|------|-----|
| `CLOUDFLARE_API_TOKEN` | Secret | Wrangler deploy |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Wrangler deploy |
| `DATABASE_URL` | Secret | Job `migrate` (Neon pooled) |

| Nombre | Tipo | Uso |
|--------|------|-----|
| `VITE_API_URL` | Variable | Opcional; URL del Worker (default en workflow: `https://rifa-tyt-api.leog-cba.workers.dev`) |

> **Importante:** `DATABASE_URL` en GitHub solo lo usa el job de migraciones. El Worker sigue usando el secret `DATABASE_URL` configurado en Cloudflare para runtime.

### Front (Pages) + API (Worker) — opción A

El build del front se hace en **GitHub Actions**, no en el panel de Pages. Por eso `VITE_API_URL` se define en el job **Build frontend** (variable de repo o default en `deploy.yml`). Esa URL queda **embebida** en el JS estático.

- **API:** `https://rifa-tyt-api.leog-cba.workers.dev`
- **Web:** `https://rifa-tyt.pages.dev` → llama a la API vía `VITE_API_URL`
- **CORS:** el Worker permite `*.rifa-tyt.pages.dev`, localhost y `PUBLIC_WEB_URL` en `apps/api/wrangler.toml`

Tras cambiar `VITE_API_URL`, hace falta un **nuevo deploy** (push a `main`).

---

## Flujo del equipo

1. Desarrollo local: `npm run dev:api` + `npm run dev:web`.
2. PR → workflow **CI** (build + typecheck).
3. Merge a `main` → **Deploy**: migraciones + API + frontend.
4. Deploy manual: Actions → Deploy → **Run workflow**.

---

## Entornos (staging) — opcional

Para más adelante sin costo extra:

- Rama `staging` + workflow similar con secrets `DATABASE_URL_STAGING`, proyecto Pages `rifa-tyt-staging`, worker `rifa-tyt-api-staging`.
- O un solo entorno hasta que haga falta.

---

## OAuth en producción

Al registrar redirect URIs en Google/Microsoft/Apple, usar:

- `https://tudominio.org/api/auth/callback/google` (etc.)

Configurar client id/secret como **Wrangler secrets** cuando se implemente auth.

---

## Troubleshooting

| Síntoma | Revisar |
|---------|---------|
| Migrate falla | `DATABASE_URL` en GitHub; IP allowlist Neon (suelen permitir GitHub Actions). |
| **Pages deploy falla** (exit code 1) | Token con permiso **Cloudflare Pages → Edit**; `CLOUDFLARE_ACCOUNT_ID` correcto; job **Verify build output** muestra `dist/`; log completo del step (ahora usa `npx wrangler` desde `apps/web`). |
| Worker 503 / db down | Secret `DATABASE_URL` en Cloudflare Worker; usar URL **pooled**. |
| Front sin API / CORS | Verificar `VITE_API_URL` en el build (barra superior del sitio: “API ok”); redeploy web + worker; CORS en `apps/api/src/cors.ts`. |
| Build OK, 404 en `/admin` | `_redirects` en `apps/web/public` (SPA). |

---

## Relacionado

- [ARQUITECTURA-DEPLOY.md](./ARQUITECTURA-DEPLOY.md) — stack Neon + Pages + Workers + **Hono**
- [README.md](../README.md) — desarrollo local