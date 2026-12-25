# Feature Map (Official MRCAS Docs vs Current Project vs Flipkart-Inspired Patterns)

## Sources / authority
- **Authoritative (project):** `docs/reference-assets/MRCAS_Bazaar_Proposal.pdf`, `docs/reference-assets/MRCAS_Bazaar_Website_Wireframe.pdf`, `docs/reference-assets/MRCAS_Bazaar_Product_Description.docx` (copied into project). 
- **Reference-only UX patterns:** public Flipkart observations (see `REA_RESEARCH/flipkart-notes.md`).
- **Current implementation:** read-only audit of `client/`, `admin/`, `server/`, `supabase/`.
- **Note on doc extraction:** DOCX product descriptions were readable. PDF content streams and ToUnicode maps for the proposal and all 10 wireframe pages were decoded in-session; page-by-page requirements are in `docs/reference-requirements.md`. Pixel-level styling remains unverified because screenshots are not viewable to this assistant.

## A) Official reference-doc extraction (what was confirmable)

### A1. Product Description DOCX (confirmed)
- Contains product catalog copy for handmade items (e.g., crystal beaded bracelets set, pearl jewellery set, etc.), with fields like product name, description, colour/material/type/design/quantity/features/care instructions.
- Useful for: seed/catalog content quality, product detail content structure, category mapping, and future data import.
- **Not present in DOCX:** logo/icon assets, full IA/wireframe specs, payment/RBAC/backend requirements.

### A2. Proposal PDF (extracted)
- **Status:** present in `docs/reference-assets/`; content decoded. See `docs/reference-requirements.md` section 1.
- **Confirmed:** business idea, department responsibilities, product/service taxonomy, benefits, and Nov 2026–Apr 2027 timeline.
- **Unknown:** pixel styling; no budget/KPI numbers beyond stated benefits/timeline.

### A3. Wireframe PDF (extracted)
- **Status:** present in `docs/reference-assets/`; all 10 page content streams decoded. See `docs/reference-requirements.md` sections 2–4.
- **Confirmed:** page inventory (developer brief/site map, home, shop/category, PDP, custom order, service booking, cart/checkout, makers/about, admin dashboard, mobile home), layouts, dev notes, data model, RBAC/RLS intent, analytics events, and workflows.
- **Unknown:** pixel styling and exact values behind bracketed placeholders (`[PRICE]`, `[N days]`, `[BAZAAR NUMBER]`, etc.).

### A4. Logo/icon assets
- **Status:** no official logo/icon files confirmed in project or provided reference set.
- `C:\Users\ELCOT\Downloads\IMG_6985.PNG` and `IMG_6986.PNG` were attached by user but **not confirmed as official logo/icon**.
- **Rule:** keep existing placeholders; do not invent/replace branding.

## B) Feature map (current vs target)

| Area | Official-doc signal (confirmed/unknown) | Current project status | Flipkart-inspired pattern (reference only) | Gap / action |
|---|---|---|---|---|
| Brand/logo assets | Official logo/icon not confirmed (**unknown/missing**) | Placeholders/text branding in UI | N/A | Keep placeholders; add asset slots only when official files provided |
| Storefront IA / nav | Wireframe PDF not fully extracted (**unknown**) | Customer routes: home/shop/product/cart/track-order/custom-order/services/account/legal/contact | Clear global nav + search/cart/account entry | Validate nav/page inventory against wireframe PDF visually |
| Home page | Wireframe/proposal details unknown | Implemented (`HomePage.jsx`) with hero/categories/products/offers | Strong discovery + merchandising modules | Align modules/copy to wireframe/proposal |
| Category/listing (PLP) | Wireframe unknown; product categories implied by DOCX | `ShopPage.jsx` supports category, maker, price, ready-only, sort, search param | Filters/sort + scan-friendly cards | Add/adjust filters to match official taxonomy and wireframe; improve URL/state UX |
| Product detail (PDP) | DOCX confirms rich product content fields | `ProductDetailPage.jsx` shows images, price, stock/customizable, size/colour, add-to-cart, WhatsApp, maker info, related | Strong CTA, delivery info, specs/reviews/Q&A blocks | Confirm required PDP sections vs wireframe; add missing trust/policy/delivery content from official docs |
| Search | Wireframe unknown | Client-side filter on shop page via `q` | Prominent global search + results relevance | Confirm required behavior; consider backend search later if needed |
| Cart | Wireframe unknown | LocalStorage cart in `StoreContext`; qty/update/remove; cart page checkout flow | Persistent cart + clear pricing/quantity controls | Harden cart schema/versioning and stock/price validation server-side |
| Checkout / order placement | Proposal/wireframe unknown | Guest checkout posts to backend `/orders`; pickup/delivery, coupon, demo UPI confirmation | Streamlined checkout; auth gate varies | Confirm required checkout fields/payments; remove demo-payment assumptions for production |
| Payments | Proposal unknown | Demo/manual UPI confirmation only (`paymentMethod: Demo UPI Confirmation`, pending verification) | Real payment integrations (not to copy) | Define official payment method; implement secure verification flow later (phase-gated) |
| Order tracking | Wireframe unknown | `TrackOrderPage` + backend `/orders/track` by order number + phone | Prominent order tracking | Keep; harden anti-enumeration/rate-limit/UX per official needs |
| Customer account | Wireframe unknown | Guest/student hub (local recent orders, wishlist/cart links); no real customer auth | Account area | Align with official requirement (guest-only vs login) |
| Wishlist | Not specified in docs visible | LocalStorage wishlist in context | Save/favorite pattern common | Keep if desired; confirm official requirement |
| Custom order request | DOCX/wireframe imply custom handmade possibilities | Custom order form + backend `/custom-requests` + admin management | N/A | Map fields to official process; add validation/file handling as specified |
| Services/booking | Not confirmed in DOCX extract | Services + booking flow + admin bookings | N/A | Confirm against proposal/wireframe; keep only if official |
| Reviews | Not confirmed | Reviews stored/filtered; admin moderation endpoints | Ratings/reviews on PDP | Confirm moderation/display rules |
| Admin portal | Proposal likely defines roles (PDF unextracted) | Admin app with role-based routes (super/CDTF/viscom/marketing/accounts) | N/A | Validate role matrix vs proposal; enforce backend+DB parity |
| RBAC / auth | Proposal unknown | Demo JWT + Supabase JWT support; backend role checks; Supabase RLS policies exist | N/A | Reconcile demo vs production auth; ensure no role self-assignment |
| Catalog/content mgmt | Wireframe/proposal unknown | Admin products/categories/variants/pricing/inventory/offers/banners/makers/SEO/coupons etc. | N/A | Confirm required admin modules and workflows |
| Media/storage | Wireframe unknown | Supabase storage buckets migration exists (`product-media`, `site-assets`, `custom-references`) | N/A | Wire to real uploads/signed URLs in implementation phase |
| DB/schema | Proposal unknown | Supabase migrations for schema + RLS + storage; demo store fallback exists | N/A | Assess schema gaps vs official flows before migration |
| Security/observability | Proposal unknown | Basic helmet/cors/rate limit/validation; demo auth secret default; some public endpoints | N/A | Address before production (see gaps/risks) |

## C) Priority focus (proposed, PDF requirements extracted)
1. Lock MVP using `docs/reference-requirements.md` and keep bracketed placeholders unresolved.
2. Fix architecture/security/data-model blockers (auth, RLS parity, order/payment flow, env/config).
3. Align storefront UX flows (home/PLP/PDP/cart/checkout/track) to wireframe.
4. Align admin/RBAC workflows to proposal.
5. Polish content/catalog using DOCX product descriptions and official assets.
