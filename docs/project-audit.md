# MRCAS Bazaar Project Audit (Phase 0/1 - Read Only)

## Audit scope
- Target: `C:\Users\ELCOT\Desktop\MRCAS DEMO`
- Audited: `client/`, `admin/`, `server/`, `supabase/`, root docs/config.
- No application code, dependencies, schema, or git state changed.

## Repo / workspace status
- Git repo: yes (`main`, remote `https://github.com/psm4edu1-stack/MRCAS-Bazaar.git`).
- Existing uncommitted changes (preserved, not modified):
  - `client/src/App.jsx`
  - `client/src/components/layout/Footer.jsx`
  - `client/src/components/layout/Navbar.jsx`
  - `client/src/components/shop/ProductCard.jsx`
  - `client/src/pages/customer/ShopPage.jsx`
- Untracked (pre-existing in workspace): `docs/reference-assets/*`, `REA_RESEARCH/` (created during this approved Phase 0/1 task).

## Stack (observed)
- **Client:** React 18 + Vite + Tailwind + React Router + local context state (`StoreContext`) + Axios/fetch helper.
- **Admin:** React 18 + Vite + Tailwind + React Router + admin auth/toast contexts.
- **Server:** Node/Express (ESM) + Helmet + CORS + Morgan + Zod + rate limiting; optional Supabase clients.
- **Data/Auth/Storage:** Supabase migrations present (PostgreSQL schema, RLS, storage buckets). Server also has demo-store fallback.
- **Note:** No unnecessary MongoDB detected.

## Frontend audit (client)

### Structure / routing
- Routes in `client/src/App.jsx`: home, shop, category shop, product detail, cart, track-order, custom-order, services, account, wishlist, terms, privacy, shipping-policy, contact.
- Layout includes navbar/footer/mobile bottom nav/floating WhatsApp.

### State/data flow
- `client/src/context/StoreContext.jsx` is the central store:
  - Fetches `/storefront` from backend (polls every 10s + on focus).
  - Falls back to local seed data if API fails (`dataMode` becomes `offline`).
  - Stores cart/wishlist/recent orders in localStorage.
  - Calls backend for coupon validation, order placement, order tracking, custom request, service booking.
- `client/src/services/apiClient.js` attaches Supabase session bearer token when available (but customer app has no full customer auth flow).

### UX/functional observations
- Shop page supports category/maker/price/ready-only/sort/search param filtering (client-side over loaded products).
- Product detail supports size/color selection, qty, add-to-cart, WhatsApp enquiry, related products.
- Cart/checkout supports pickup/delivery, coupon, demo payment confirmation.
- Order confirmation page depends on local last-order state/navigation state (deep-link fallback is limited).
- Account page is guest/student hub (no real customer login/profile backend).

### Frontend risks
- Large monolithic context (maintainability/regression risk).
- Local seed fallback can mask backend/data issues.
- Client-side filtering means full catalog loaded in browser (fine for MVP size, limited for scale).
- Some text/UI artifacts show encoding/mojibake in source strings (e.g., currency symbol variants) to clean up in implementation phase.

## Admin audit

### Structure / access control
- Admin app uses protected routes + `allowedRoles` from `ADMIN_NAV_ITEMS` (`admin/src/config/roles.js`).
- Modules/pages exist for overview, orders, products, categories/variants/pricing/inventory, offers, custom requests, bookings, makers, banners, SEO, coupons, reviews, customers, reports, users/roles, settings, audit logs.

### Observations
- UI role gating exists client-side; real enforcement must remain server-side/RLS-side.
- Admin auth context exists but was not exhaustively runtime-tested (no app execution in this phase).

## Backend audit (server)

### Entry/config
- `server/src/app.js`: Helmet, CORS allowlist callback (also allows no-origin), JSON/urlencoded limits, morgan, `/api/v1` rate limiter, error handlers.
- `server/src/config/env.js`: Zod-validated env; defaults include demo auth secret and localhost CORS origins; detects Supabase config via placeholders.
- `server/src/config/supabase.js`: creates anon/admin clients only when configured.

### API surface
- Public routes (`/api/v1`): health, storefront aggregate, products, categories, makers, services, reviews, blocked-dates, settings, coupon validate, order create/track, custom request, booking.
- Admin routes (`/api/v1/admin/*`): dashboard, settings, orders, products, categories, makers, offers, banners, coupons, custom requests, bookings, reviews, audit-logs, reports, users (+ role checks).
- Auth routes (`/api/v1/admin/auth/*`): mode/login/me/logout/forgot-password.

### Data mode behavior
- Demo mode default when Supabase env is missing.
- Demo data stored in-memory and persisted to `server/data/demo-db.json` (`demoStore.js`).
- Some routes support Supabase mode; coverage appears mixed and should be validated endpoint-by-endpoint.

### Security/technical observations
- Positive: Helmet, rate limiting (global + order tracking), Zod validation on key public endpoints, role middleware.
- Risks:
  - Demo JWT secret default (`mrcas-bazaar-local-demo-secret-change-in-prod`) and demo passwords/mode.
  - CORS allows requests with no `Origin`.
  - Order creation trusts client cart payload fields for product identity/attributes; server should fully reprice/revalidate from authoritative catalog.
  - Demo store file persistence not safe for concurrent production use.
  - No obvious automated tests.

## Supabase / DB audit

### Migrations present
- `001_initial_schema.sql`: tables for categories/makers/admin_users/products/product_variants/orders/order_items/custom_requests/contact_messages/audit_logs/coupons/settings; indexes and timestamp trigger.
- `002_rls_policies.sql`: RLS enabled + helper functions (`current_admin_role`, `is_active_admin`) + policies.
- `003_storage_buckets.sql`: `product-media` (public), `site-assets` (public), `custom-references` (private) + storage policies.

### Observations / gaps
- Schema is reasonably structured for core commerce/admin, but API/demo models use flatter fields than normalized schema in places (variants/images/options).
- Need parity check between schema and actual API contracts (products, services/bookings, reviews/media, payments).
- RLS policies exist but require runtime verification against real Supabase auth contexts (anon/authenticated/admin roles).
- No migration evidence for services/bookings/reviews tables in scanned migrations (but API/demo has these entities) — confirm intended model.

## Technical debt / maintainability
- Mixed demo and production patterns increase complexity.
- Some duplicated domain logic across client seed data, server demo store, and DB schema.
- Large files (`StoreContext.jsx`, admin route file) need modularization.
- Inconsistent naming/encoding artifacts and some unused/overlapping fields.

## Overall assessment
- **Good foundation:** clear separation of client/admin/server, Supabase migrations started, RBAC concepts present, core storefront flows exist.
- **Main blockers before implementation scale-up:** confirm official PDF requirements, choose authoritative data/auth mode for MVP, reconcile schema/API contracts, harden order/payment/auth security model.
