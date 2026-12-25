# Implementation Phases (Proposed) — Stop after Phase 0/1

## Status
- **Phase 0/1:** research + audit + documentation. **Complete.**
- **PDF requirements extraction:** complete; see `docs/reference-requirements.md`.
- **Phase 2:** approved and starting (foundation hardening only). No deps/schema/production/Git-destructive actions authorized.

## Phase 0 — Discovery & evidence (complete, pending review)
**Goal:** establish authoritative inputs and safe reference patterns.
- [x] Confirm target project and preserve git/dirty state.
- [x] Copy/confirm authoritative reference docs in `docs/reference-assets/`.
- [x] Run limited public REA Flipkart observation (no auth/payment bypass) and record evidence/limits.
- [x] Record missing official logo/icon status.
- [x] Create REA notes and feature map drafts.

**Exit criteria:** evidence-backed notes + explicit unknowns.

## Phase 1 — Audit & architecture planning (complete, pending review)
**Goal:** understand current system and define safe implementation plan.
- [x] Audit client/admin/server/supabase structure, data flow, RBAC, storage, security, tech debt.
- [x] Extract readable reference content (DOCX) and document PDF extraction limitation.
- [x] Produce project audit, asset inventory, architecture plan, phased roadmap, gaps/risks.

**Exit criteria:** approval-ready plan with risks and decisions.

## Phase 2 — Foundation hardening (approved and implemented)
**Goal:** make codebase safe to extend. Record: `docs/phase2-foundation-hardening.md`.
- [x] Confirm MVP scope from proposal/wireframe requirements extraction.
- [x] Decide data mode/auth mode: Supabase-first; demo dev-only and blocked in production.
- [x] Env/secrets: `ALLOW_DEMO_MODE`, production fail-fast, demo token/mode guards, mode reporting in health/auth/storefront/admin.
- [x] API validation review: centralised Zod schemas for all state-changing admin endpoints.
- [x] Server-side pricing/stock/coupon strategy: shared coupon resolver, stock guard, authoritative catalog prices.
- [x] RBAC consistency check + foundational tests (15 passing).
- [x] Migration/RLS review documented (no migration files changed).
- [ ] Deferred to Phase 3/4: `StoreContext` modularisation, request/response models, Supabase data-layer migration, frontend feature work.
- **Gate:** user approved the Phase 2 results; implementation proceeds only after the Phase 3A security gate.

## Phase 3A — Database security remediation plan (implemented; awaiting approval)
**Goal:** establish a secure Supabase PostgreSQL foundation before any production data layer. Record: `docs/phase3a-security-remediation.md`.
- [x] Reviewed both `SECURITY DEFINER` functions: PUBLIC EXECUTE, negative quantity, `search_path`, privilege escalation.
- [x] Reviewed every RLS/storage policy against Express RBAC; documented current and proposed behaviour in `docs/rls-permission-matrix.md`.
- [x] Created unapplied SQL proposal + rollback under `supabase/proposals/005_security_remediation*.sql`.
- [x] Documented every grant/revocation/policy change, data-preservation argument and rollback plan in `docs/database-migration-review.md`.
- [x] Added static proposal tests; full suite is 28 passing tests (see `docs/phase3a-test-results.md`).
- [x] Corrected policy-name idempotency in the unapplied proposal and rollback (exact-name drops before every `CREATE POLICY`).
- [ ] Awaiting approval to apply to staging and execute live P1–P7 / N1–N16 security tests.
- **Stop gate:** no migration applied, no Supabase data touched, no Phase 3B started.

## Phase 3 — Data model & backend contract alignment (requires approval)
**Goal:** one canonical schema/API contract.
- Map schema vs API vs UI for products/variants/images/categories/makers/orders/reviews/services/bookings/custom requests.
- Implement server-side pricing/stock/coupon validation and order transaction flow.
- Align Supabase RLS policies with real endpoint behavior.
- Implement storage upload/signing flow for product/custom reference media.

## Phase 4 — Storefront UX rebuild (requires approval)
**Goal:** align customer UX to official wireframe/proposal.
- Home/PLP/PDP/cart/checkout/track-order/custom-request flows.
- Search/filter/sort, availability/customization, delivery/pickup UX.
- Mobile responsiveness + accessibility + performance pass.
- Use DOCX product content for realistic catalog copy where approved.

## Phase 5 — Admin/RBAC workflows (requires approval)
**Goal:** operational admin flows per official roles.
- Role-based dashboards and CRUD flows (products/orders/requests/bookings/media/settings).
- Payment verification/status workflow (official method only).
- Audit logs and reporting exports.

## Phase 6 — QA, hardening, and release prep (requires approval)
**Goal:** production readiness.
- E2E/manual QA for critical flows (browse->PDP->cart->checkout->track, admin updates).
- Security checks (auth/RBAC/RLS/upload/rate limits).
- Content/branding insertion only after official assets provided.
- Staging deployment + rollback plan (no production deploy without explicit approval).

## Approval gates / decisions
1. [x] Phase 0/1 approved; proposal/wireframe requirements extracted to `docs/reference-requirements.md`.
2. [x] Phase 2 approved and implemented.
3. [x] Phase 3A plan implemented; awaiting approval before applying migrations or starting Phase 3B.
4. [ ] Confirm official logo/icon assets (or explicitly keep placeholders).
5. [ ] Confirm MVP payment workflow: Phase 1 UPI QR + manual verification; gateway later, no real payment operations.
6. [x] Supabase-first production path confirmed; demo fallback dev-only and disabled in production.
7. [ ] Approve migration/RLS remediation plan before any schema/policy changes.