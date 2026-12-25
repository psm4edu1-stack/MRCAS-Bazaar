# Architecture Plan (Recommended, Phase 0/1)

## Planning constraints
- No app code/deps/schema changes in this phase.
- Preserve existing project and uncommitted changes.
- Prefer approved stack: React/Vite/Tailwind/React Router/Redux Toolkit (or equivalent structured state) + Axios + Node/Express REST + Supabase PostgreSQL/Auth/Storage/RLS.
- No unnecessary MongoDB switch. No real payment operations.

## Recommended target architecture (MVP)

### 1) Frontend (customer + admin)
- Keep existing React/Vite/Tailwind apps (`client`, `admin`) and reuse working components/routes.
- **State management recommendation:** gradually introduce Redux Toolkit slices (or modular context + service layer first) for:
  - catalog/search/filter state
  - cart/wishlist (persisted)
  - checkout/order-tracking state
  - admin auth/session and resource CRUD state
- **API layer:** central Axios/fetch client with typed request/response mappers, error normalization, auth token injection.
- **UI structure:** keep current pages/components; refactor by feature folders (`catalog`, `cart`, `checkout`, `orders`, `admin-*`) in implementation phase.

### 2) Backend (Express REST)
- Keep Express REST API as BFF/business API.
- Use Supabase as primary persistent system (Postgres/Auth/Storage).
- Keep demo-store fallback **dev-only** behind explicit env guard (never default in production).
- Responsibilities:
  - input validation (Zod)
  - auth verification (Supabase JWT) + role authorization
  - server-side pricing/stock/coupon/order calculations
  - order/payment status transitions and audit logging
  - signed upload orchestration / media metadata

### 3) Supabase (Postgres/Auth/Storage/RLS)
- **Postgres:** canonical data model for catalog, orders, custom requests, services/bookings, reviews, coupons, settings, audit logs.
- **Auth:** Supabase Auth for admin users (and customer auth only if official docs require it).
- **Storage:** use existing buckets (`product-media`, `site-assets`, `custom-references`) with strict policies and signed URLs where needed.
- **RLS:** enforce DB-level access by role; service role used only for controlled backend operations.

## Proposed domain boundaries / modules

### Customer-facing
- Catalog: categories, products, variants, media, maker attribution, search/filter/sort.
- PDP: product content, options, stock/customization, related items.
- Cart/checkout: local cart + server-validated quote/order creation.
- Orders: tracking, confirmation, status timeline (per official scope).
- Custom requests/services: forms, uploads/references, status.

### Admin-facing
- RBAC admin users/roles
- Catalog/media management
- Inventory/pricing/offers/coupons
- Orders/custom requests/bookings workflow
- Reviews/moderation
- Reports/audit logs/settings

## Canonical data-flow (recommended)
1. Client loads storefront data via `GET /storefront` (or feature endpoints) from Express.
2. Express reads from Supabase (dev fallback only when explicitly enabled).
3. Cart stays client-side (persisted) but checkout submits only product IDs/qty/options.
4. Express revalidates products/prices/stock/coupons and creates order transactionally.
5. Payment state starts as official-method-specific pending state; only authorized admin/system updates verification.
6. Admin mutations go through Express endpoints with auth+role checks and write audit logs.
7. RLS remains defense-in-depth for direct Supabase access paths.

## Auth/RBAC recommendation
- **Single production auth path:** Supabase Auth JWT + `admin_users` role mapping.
- **Dev/demo path:** isolated local demo auth only when `NODE_ENV=development` and explicit flag enabled.
- **Roles (align with proposal):** super_admin, cdft_admin, viscom_admin, marketing_admin, accounts_admin.
- Enforce role checks in: frontend route guards (UX), Express middleware (primary), Supabase RLS (defense-in-depth).

## Schema/API alignment priorities (before coding)
- Define canonical product model (base product + variants/options/images) and map current flattened demo fields.
- Confirm tables/entities for services, bookings, reviews, banners, SEO/content blocks if required by official docs.
- Standardize order statuses/payment statuses to official workflow.
- Define public order-tracking access pattern (minimal exposure, rate-limited).

## Security baseline (must-have)
- No default secrets in production; rotate demo secrets.
- Strict CORS allowlist (no wildcard/no-origin in prod unless explicitly required).
- Server-side repricing and input validation for all checkout/order mutations.
- Audit logs for admin/order/payment/status changes.
- Signed upload URLs + MIME/size validation + private bucket for sensitive references.
- Rate limits on auth, tracking, coupon validation, and order creation.

## Deployment/environments (planning)
- Local dev: Vite apps + Express + Supabase project (or dev-only demo mode).
- Staging: Supabase staging project, env-based config, no demo auth.
- Production: Supabase prod + hardened env/secrets + monitoring.
- No production deployment in this phase.

## Open decisions requiring approval
- Official MVP scope from proposal/wireframe PDFs (manual review).
- Payment method for MVP (manual UPI verification workflow vs gateway) and who verifies.
- Customer login requirement (guest-only vs Supabase customer auth).
- Canonical source of truth for launch (Supabase-only recommended).
- Final category taxonomy and product/content model based on wireframe + DOCX.
