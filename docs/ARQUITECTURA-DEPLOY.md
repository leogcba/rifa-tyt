# Rifa TyT — Arquitectura y deploy (baja escala)

## Stack elegido ✅

| Capa | Servicio | Código / notas |
|------|-----------|----------------|
| **Base de datos** | [Neon](https://neon.tech) PostgreSQL | `db/migrations/`, `DATABASE_URL` |
| **Frontend** | [Cloudflare Pages](https://pages.cloudflare.com) | `apps/web` (Vite + React + **Ant Design**, solo tema claro) |
| **API** | [Cloudflare Workers](https://workers.cloudflare.com) | `apps/api` — **Hono** (TypeScript) + `@neondatabase/serverless` |

**Mismo dominio en producción:** Pages sirve `/` y `/admin`; ruta **`/api/*`** en Cloudflare apunta al Worker (sin CORS, cookies same-site).

**Secretos (Worker):** `DATABASE_URL`, `SUPER_ADMIN_EMAIL`, `SESSION_SECRET`, más clientes OAuth cuando se implementen.

**Repositorio:** monorepo npm workspaces — ver `README.md` en la raíz.

**Deploy:** CI/CD gratuito con **GitHub Actions** → ver [DEPLOY-CICD.md](./DEPLOY-CICD.md).

**UI producto:** mock-up HTML en `mockup/` define flujos y copy; la app en `apps/web` los implementa con **Ant Design** y **solo tema claro** (ver [REQUERIMIENTOS.md](./REQUERIMIENTOS.md) §1.1 y §10).

---

Objetivo: costo **$0 o casi $0**, operación simple, suficiente para un club (pocas rifas, picos moderados en sorteo).

Stack de referencia del producto:

- Frontend: sitio público + panel `/admin` (una SPA o SSR).
- API: reservas, admin, sorteos, OAuth.
- BD: **PostgreSQL** (ver [DISEÑO-BASE-DE-DATOS.md](./DISEÑO-BASE-DE-DATOS.md)).
- Config: `superAdministratorEmail` (env / archivo en deploy, no en git con secretos).

---

## Vista de componentes

```mermaid
flowchart LR
  subgraph users [Usuarios]
    P[Socios]
    A[Admins]
  end

  subgraph edge [CDN / estáticos]
    CF[Cloudflare Pages o similar]
  end

  subgraph app [Aplicación]
    API[API Node o similar]
  end

  subgraph data [Datos]
    PG[(PostgreSQL)]
  end

  P --> CF
  A --> CF
  CF -->|HTML JS CSS| P
  CF -->|/api proxy o mismo origen| API
  API --> PG
```

**Opción A (recomendada):** frontend estático en CDN + API en un solo servicio PaaS + Postgres gestionado gratis.  
**Opción B:** todo en un solo PaaS (contenedor con API que también sirve estáticos) + Postgres externo.

---

## 1. Base de datos (PostgreSQL)

| Proveedor | Capa gratuita (orientativa) | Pros | Contras |
|-----------|----------------------------|------|---------|
| **[Neon](https://neon.tech)** | Proyecto free: ~0.5 GB, ramas, pausa por inactividad | Postgres real, connection pooling, buen fit serverless | Cold start tras pausa; límites de compute mensual |
| **[Supabase](https://supabase.com)** | Free: proyecto pequeño, 500 MB DB | Postgres + dashboard; podrías usar solo la DB | Límites estrictos; tentación de usar Auth (vos ya tenés OAuth propio) |
| **[Turso](https://turso.tech)** | Free SQLite distribuido | Muy barato / edge | **No es Postgres**; habría que adaptar el diseño |
| **Self-host en Fly/Railway** | Muy limitado o de pago | Control total | Mantenimiento, backups, no ideal para “gratis” estable |
| **AWS RDS / GCP Cloud SQL** | Free trial 12 meses, luego pago | Robusto | Complejidad y costo post-trial |

**Recomendación:** **Neon** (solo base de datos) si la API puede tolerar reconexión tras pausa, o **Supabase** si querés SQL editor y backups managed en el mismo panel.

> Para rifa TyT el volumen es bajo: una instancia free alcanza holgadamente.

---

## 2. Backend / API

| Proveedor | Capa gratuita | Pros | Contras |
|-----------|----------------|------|---------|
| **[Cloudflare Workers](https://workers.cloudflare.com)** + Hono / itty-router | 100k req/día free | Muy barato, edge, sin “sleep” agresivo | Runtime limitado; driver Postgres vía HTTP (Neon serverless) o Hyperdrive |
| **[Render](https://render.com)** | Web free: **duerme** tras inactividad | Deploy git simple, Docker | Cold start 30–60 s; Postgres free ya no es garantía a largo plazo → usar Neon aparte |
| **[Fly.io](https://fly.io)** | Créditos / máquinas shared pequeñas | Contenedor 24/7 posible con poco RAM | Config más técnica; límites free cambian |
| **[Railway](https://railway.app)** | Crédito mensual limitado ($5 tier histórico) | Muy fácil monorepo | No es “gratis forever” sostenido |
| **Vercel / Netlify Functions** | Límites hobby | Bueno si ya usás ese frontend | Timeout corto; sorteo largo solo es UX, el sorteo es un INSERT |
| **Google Cloud Run** | Millones req/mes free tier* | Escala a cero | Facturación, IAM, más setup |

**Recomendación bajo escala y simplicidad:**

1. **Principiantes en ops:** API en **Render** (free) + **Neon**; aceptar cold start en la primera visita del día.
2. **Más rendimiento free:** **Cloudflare Workers** (API) + **Neon** (Postgres serverless) + **Pages** (estáticos).
3. **Un solo “servicio”:** un contenedor **Fly.io** (API + servir `dist/` estático) + **Neon**.

Runtime sugerido: **Node.js** (Fastify/Express) o **Python** (FastAPI); ambos funcionan en todas las plataformas anteriores.

---

## 3. Archivos estáticos (público + admin)

| Proveedor | Gratis | Uso |
|-----------|--------|-----|
| **[Cloudflare Pages](https://pages.cloudflare.com)** | Generoso | Build Vite/React/Vue → `dist`; rutas `/` y `/admin` con SPA fallback |
| **Vercel** | Hobby | Igual; proxy `/api` al backend |
| **Netlify** | Starter | Igual |
| **Mismo Render/Fly** | Incluido | API sirve estáticos: menos piezas, un solo deploy |
| **Cloudflare R2** | 10 GB-mes free | Solo si hay assets pesados (PDF, imágenes); la grilla no lo necesita |

**Recomendación:** si el API está en Render/Fly, **servir estáticos desde el mismo servicio** al inicio (menos CORS y un dominio). Si querés CDN global gratis, **Cloudflare Pages** delante del API (`/api/*` → Worker o Render).

`app.config` / secretos: **variables de entorno** en el PaaS (`SUPER_ADMIN_EMAIL`, `DATABASE_URL`, `OAUTH_*`). No commitear producción.

---

## 4. OAuth (Google / Microsoft / Apple)

No es “hosting”, pero afecta arquitectura:

- Registrás **redirect URIs** de prod: `https://tudominio.org/api/auth/callback/google`, etc.
- En free tier necesitás **dominio** estable (subdominio gratis: `*.pages.dev`, `*.onrender.com`, o dominio propio en Cloudflare).
- Apple suele exigir dominio verificado → dominio propio o custom domain en Pages.

---

## 5. Combos concretos (elige uno)

### Combo 1 — Mínimo esfuerzo (recomendado para arrancar)

| Pieza | Servicio |
|--------|----------|
| Postgres | Neon free |
| API + estáticos | Render: 1 Web Service (Node build → `node server.js` sirve API + `dist/`) |
| Dominio | `*.onrender.com` o custom en Cloudflare |

**Costo:** $0 · **Deuda:** cold start Render.

### Combo 2 — Mejor UX gratis (sin sleep en edge)

| Pieza | Servicio |
|--------|----------|
| Postgres | Neon |
| API | Cloudflare Workers |
| Estáticos | Cloudflare Pages (mismo repo, monorepo) |
| DNS | Cloudflare |

**Costo:** $0 dentro de límites · **Deuda:** stack Workers + Neon serverless driver.

### Combo 3 — Un solo proveedor “app”

| Pieza | Servicio |
|--------|----------|
| Postgres | Supabase (solo DB) o Neon |
| Todo app | Fly.io 1× `shared-cpu-1x` + volumen opcional |

**Costo:** suele entrar en free allowance Fly · **Deuda:** aprender `fly.toml`.

---

## 6. Qué evitar en este proyecto (gratis)

- **MongoDB / Firebase** si ya definiste Postgres relacional.
- **Heroku** (sin free tier clásico).
- **Depender de “Postgres incluido” en Render free** sin plan B (mejor Neon explícito).
- **Serverless + conexiones Postgres directas** sin pooler (usar Neon pooled URL o PgBouncer).

---

## 7. Checklist de deploy

- [ ] `DATABASE_URL` (pooler) en secrets del PaaS.
- [ ] `SUPER_ADMIN_EMAIL` y clientes OAuth en env.
- [ ] Migraciones SQL (Flyway, Prisma migrate, Drizzle) en CI o release command.
- [ ] Health check `/health` para el PaaS.
- [ ] SPA: rewrite `/*` → `index.html` excepto `/api/*`.
- [ ] Ruta `/admin` solo en frontend; API valida rol en cada endpoint `/api/admin/*`.
- [ ] Backups: Neon/Supabase point-in-time en free (ver límites del plan).

---

## 8. Próximo paso (implementación)

1. ~~Monorepo + migraciones~~ (inicial en repo).
2. ~~API pública/admin base + sesión cookie + seed demo (`002_seed_demo.sql`)~~.
3. ~~Vista pública en `apps/web` (grilla, reserva, premios/precio)~~.
4. **En curso:** OAuth real; admin completo (editar rifa, vendidos, sorteo, export); paridad con mock-up.
5. Páginas: build `apps/web/dist`; Worker route `/api/*`.