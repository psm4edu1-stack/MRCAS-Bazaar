# Flipkart Public UX / Workflow Notes (REA + Browser Observation)

## Scope and limits (evidence-based)
- **Date:** 2026-12-21 (local session)
- **Scope:** Publicly accessible Flipkart storefront pages only (no login, no payment, no private/account data, no auth/control bypass).
- **Methods used:**
  - REA browser scenario capture (`run_browser_scenario` wait-only) on `https://www.flipkart.com/` (summary capture; no deep network body/content capture requested).
  - Live public page observation via in-app browser tools on Flipkart search and product detail pages.
- **Evidence (REA):**
  - `ev_02d0f3d1fbae17ed8d76be12ac2e0ce27ad5a1e5f24164d3651efe0521efa162` (summary; parent `ev_7b65c2afa9b7ac94034fe9e286917b9cd96e050c53c55587628e6798fef314ae`, captured_at `2026-05-13T21:24:01Z` per capture result)
  - File-inspection evidence for reference PDFs (not Flipkart UI): wireframe strings inspection `ev_c63f0c5bf0e40fe968981d0ba59c3f49a8684e657f1f6fe4d0af815e677236b3` (parent `ev_fcb83c40...`), proposal strings inspection `ev_3e0616551e1ab2010f661581d156aa14d1d5803c0754f09d712ec0593d8a10da` (parent `ev_a5b7c5d2...`).
- **Limitations / unknowns:**
  - REA run was wait-only summary evidence (no click flow, no DOM snapshot artifact export, no HAR/body capture, no console/network deep inspection in REA result).
  - Browser snapshots returned minimal accessibility-tree text in this environment for Flipkart pages; observations were supplemented by safe DOM text extraction (`evaluate`) for visible labels/structure.
  - Did **not** perform add-to-cart, login, checkout, or payment actions (and must not). Cart/add-to-cart workflow is inferred only from visible controls.
  - Flipkart UI is dynamic/personalized and may differ by region/session; notes reflect observed public state only.

## Observed public workflows / UX patterns

### 1) Homepage / global entry points
- Public landing page loaded successfully (Flipkart home; REA scenario capture).
- Global commerce entry points visible on public pages: **Login**, **Cart**, search, category navigation (observed across pages).
- Strong top-of-funnel emphasis on search and category discovery.

### 2) Search / category listing (PLP)
- URL pattern observed: `/search?q=handmade+gift&...&marketplace=FLIPKART`.
- Listing page shows:
  - Query-relevant product cards with image/title/price/discount snippet.
  - Filters/sort controls visible (e.g., “Filters”, “Sort By”, “Price -- Low to High/High to Low”).
  - Repeated card blocks include product links to PDP (`/p/...`).
- UX pattern: dense grid/listing optimized for quick scan + filtering + price comparison.

### 3) Product detail page (PDP)
- URL pattern observed: `/p/<slug>?pid=...`.
- Observed PDP elements (public view):
  - Breadcrumb/category trail (Home > category > ... > product).
  - Product title (H1).
  - Price (`₹...`) and rating indicator.
  - Primary CTAs: **ADD TO CART** and **Buy Now** (visible in DOM text extraction).
  - Delivery/location section (“Delivery/Select delivery location”).
  - Informational sections: offers/highlights/specifications/questions & answers area.
- UX pattern: conversion-focused PDP with immediate purchase actions, trust/info blocks, and delivery expectation input.

### 4) Cart / add-to-cart (publicly observable only)
- **Observed:** “Add to cart” CTA exists on PDP; “Cart” entry point exists globally.
- **Not executed:** clicking add-to-cart / viewing cart state changes / checkout progression (to avoid state mutation and stay within safe public observation).
- **Unknown:** exact cart drawer/page behavior, quantity edit rules, coupon application flow, and logged-in vs guest cart persistence in this session.

### 5) Login gate (observation only)
- **Observed:** “Login” entry point is visible in public UI.
- **Not executed:** no login attempt, no OTP/email/password flow, no account-area access.
- **Unknown:** exact auth gating points for checkout/cart/address/payment in this session.

## Patterns worth adapting for MRCAS Bazaar (non-brand)
- Clear global nav with persistent Search + Cart + Account/Orders entry.
- PLP with visible filters/sort (price, availability, category/maker) and compact product cards.
- PDP with strong primary CTA, price, availability/customization cues, delivery/pickup clarity, and trust/content sections.
- Breadcrumbs and category hierarchy for orientation.
- Mobile-friendly, fast scan layout (large tap targets, sticky/obvious CTAs).
- Explicit order-status/tracking entry point (MRCAS already has track-order; keep prominent).

## Do-not-copy / constraints
- Do not copy Flipkart branding, logos, colors, copy, assets, or proprietary UI code.
- Use patterns only as UX inspiration; MRCAS identity/content must follow official MRCAS documents and existing project branding.
