# MRCAS Bazaar

## Integrated campus storefront

Read the [implementation and QA report](docs/implementation.md) and [release and recovery runbook](docs/release.md) before deployment. This checkout retains the hybrid Supabase and SQLite architecture. Sign-in is required to save items or request an appointment. Service times are in India time. Online payments remain disabled.


Handcrafted student marketplace & service booking platform for **Manikam Ramaswami College of Arts & Science (MRCAS), Madurai** — run collaboratively by Costume Designing & Fashion Technology (CDFT), Visual Communication, Computer Science, and BBA Digital Marketing.

## [Interactive college demo and deployment](docs/marketplace.md)

Use Node 24. With the existing staging files configured, build the customer app with `npm.cmd --prefix client run build`, then run `npm.cmd --prefix server run marketplace`. Open http://127.0.0.1:5052. The marketplace uses Supabase for the catalogue and admin access, plus private SQLite storage for shopper accounts, saved items, styling and requests. Checkout is disabled in this mode.

## Architecture Overview
- **Frontend (`client/`):** React + Vite + Tailwind CSS v4 (`@tailwindcss/vite`) + React Router + Lucide React
- **Backend (`server/`):** Node.js + Express.js API gateway enforcing RBAC, Zod validation, rate limiting, and server-side business logic
- **Database & Auth (`supabase/`):** Supabase PostgreSQL with Row-Level Security (RLS), Supabase Auth, and Supabase Storage

## [Read-only staging setup](docs/staging.md)

Use the staging guide for Supabase preview. The full stack below includes write routes and local JSON persistence.

## Full development setup

1. **Supabase Database & Storage**
   Review migrations 001 through 007 and permissions before setting up a separate development database. Never replay migrations over existing tables.

2. **Backend (`server/`)**
   ```bash
   cd server
   # For a new server/.env only, configure Supabase or explicitly opt into local demo with ALLOW_DEMO_MODE=true
   npm install
   npm run dev
   ```
   Test health check: `GET http://localhost:5000/api/v1/health`

3. **Initial Super Admin Bootstrap (Secure CLI Only)**
   Public users cannot self-assign admin roles. Create the first Super Admin via the backend CLI script after configuring `server/.env`:
   ```bash
   cd server
   npm run seed:super-admin
   ```

4. **Frontend (`client/`)**
   ```bash
   cd client
   cp .env.example .env
   npm install
   npm run dev
   ```

## Stage 9A · migration rehearsal

The running system still uses SQLite for customer workflows. See the [audit](docs/database-audit.md), [operator instructions](docs/migration-plan.md), [verification](docs/migration-verification.md), [rollback guide](docs/rollback-guide.md), [security](docs/security-verification.md) and [Vercel assessment](docs/vercel-readiness.md). No cutover is authorized. Keep private snapshots and mapping files under the restricted, ignored server/data/stage9 directory.
