# Gaps and Risks (Phase 0/1 Audit)

## Evidence basis
- Read-only code audit of `client/`, `admin/`, `server/`, `supabase/` and config/docs.
- REA public Flipkart observation (limited; see `REA_RESEARCH/flipkart-notes.md`).
- Reference docs present: proposal PDF, wireframe PDF, product-description DOCX. **PDF text not fully extracted in-session** (manual visual review required).

## Critical gaps / risks

### 1) Official requirements not fully extracted (blocking clarity)
- **Risk:** Proposal/wireframe PDFs could not be fully machine-extracted in this environment; implementation may drift from official scope.
- **Impact:** Rework, missed required pages/roles/flows.
- **Mitigation:** Manual visual review of both PDFs before coding; convert key requirements into acceptance checklist.

### 2) Demo-store / dual-mode architecture ambiguity
- **Current:** Backend uses in-memory/file-backed demo store (`server/src/store/demoStore.js`, persisted to `server/data/demo-db.json`) when Supabase not configured; also contains Supabase-oriented code paths/migrations.
- **Risks:**
  - Data inconsistency between demo store and Supabase schema.
  - Behavior differs by environment (`demo` vs `supabase`) causing hidden bugs.
  - Demo JSON persistence in server filesystem is not production-safe for concurrency/scaling.
- **Mitigation:** Decide single source of truth for MVP (recommended: Supabase for persistent data; keep demo fallback explicitly dev-only).

### 3) Auth/security model gaps
- **Current:** Demo auth issues HS256 JWT using `DEMO_AUTH_SECRET` default; Supabase token path also supported. CORS allows no-origin requests.
- **Risks:**
  - Default demo secret / demo credentials can be abused if enabled outside local dev.
  - Demo and real auth paths increase attack surface and confusion.
  - No explicit CSRF model stated (API uses bearer tokens mostly; still review admin flows).
- **Mitigation:** Gate demo auth to dev only; require strong secrets; unify auth strategy; audit all admin/public endpoints.

### 4) Order/payment workflow is demo-only
- **Current:** Orders are created as `Demo UPI Confirmation` with `Pending Verification (Demo)`; no real payment gateway or verified payment reconciliation.
- **Risks:** Cannot support real commerce; order/payment state can be spoofed/misunderstood.
- **Mitigation:** Define official payment flow (UPI manual verification workflow vs gateway). Implement server-side payment status transitions with RBAC/audit.

### 5) Client-side trust / pricing integrity
- **Current:** Cart pricing comes from client cart items/local state; server recalculates some totals but accepts client item attributes; stock checks are basic.
- **Risks:** Price tampering/manipulation risk if demo assumptions leak to production; inconsistent totals.
- **Mitigation:** Server-side authoritative product price/stock lookup by productId; ignore client price; validate variant/size/colour.

### 6) RLS/schema vs API behavior parity not verified end-to-end
- **Current:** SQL migrations define tables + RLS policies; backend mostly uses service-role/admin patterns and demo store.
- **Risks:** Policies may not match actual app flows; false confidence from "RLS exists".
- **Mitigation:** Create RLS/API parity matrix and test with real Supabase auth roles/anon key.

### 7) Data model gaps vs storefront/admin needs
- **Observed gaps (from code/schema scan):**
  - Product schema split across `products` and `product_variants`, but demo/API code often uses flattened fields (`sizes`, `colours`, `stockQty`, `image`).
  - Public order tracking selects by order number + phone but schema/policies should be carefully reviewed for exposure.
  - Services/bookings/custom requests exist in demo API; schema coverage/migration alignment needs verification.
- **Mitigation:** Define canonical schema for MVP entities and map API contracts.

### 8) File upload / storage handling incomplete
- **Current:** Storage buckets defined in migration; admin routes mention uploads but real signed upload flow/validation not fully audited/implemented end-to-end.
- **Risks:** Broken media workflow or insecure upload handling when implemented.
- **Mitigation:** Design server-mediated or signed-upload flow with MIME/size checks and bucket-specific policies.

### 9) Frontend quality / maintainability risks
- **Current:** `StoreContext.jsx` is large and mixes fetch, local persistence, cart, checkout, and domain logic.
- **Risks:** Hard to reason about, regression-prone, difficult testing.
- **Mitigation:** Split into API hooks/services + cart/wishlist slices + typed models (or JSDoc schemas).

### 10) Observability/testing gaps
- **Current:** No visible automated test suite for critical flows; limited logging/audit consistency.
- **Risks:** regressions in checkout/admin/RBAC.
- **Mitigation:** Add minimal tests for order creation, auth/RBAC, coupon validation, tracking; structured logs.

### 11) Compliance/content/branding gaps
- **Current:** No confirmed official logo/icon assets. Legal/contact/policy content may be placeholders.
- **Risks:** brand inconsistency; incomplete trust/policy pages.
- **Mitigation:** Obtain official assets/copy; keep placeholders until approved.

## Flipkart-reference limitations (for transparency)
- Public-only observation; no login/cart mutation/checkout.
- Evidence is summary-level plus safe DOM text extraction; no deep network/body capture.
- Use only as UX pattern reference, not feature/spec authority.

## Recommended go/no-go before implementation
- **Go** after: PDF visual review completed, MVP scope locked, auth/data-source decision made, schema/API contract mapped.
- **No-go** for production coding of payments/auth/RLS until decisions above are approved.
