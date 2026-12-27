# Phase 5 review

[Open the screenshot gallery](index.html). The browser tests use local builds and synthetic responses. Server persistence tests use isolated fixtures. No live customer workflow was exercised.

## Existing systems and changes

| Area | Baseline | Phase 5 and limits |
|---|---|---|
| Customer access | Express shopper sessions, SQLite profiles, cart and wishlist, protected routes | Retained salted scrypt, expiring session digests and HttpOnly SameSite=Lax cookies with Secure in production. Added registration confirmation and a profile and history dashboard. Recovery and verification require an approved email provider. |
| Orders | Local order records and browser confirmation data | History and detail use only server records linked to the authenticated shopper. Unlinked legacy orders are excluded. WhatsApp drafts create no history. No live checkout or payment. |
| Styling | Four service cards, three-step forms, SQLite appointments and legacy bookings | Preserved images and review flow. Pending future SQLite requests can be edited or cancelled by the owner when local submissions are permitted. Legacy records are read-only in the account. Duplicate start times are rejected. Confirmed appointments block overlaps. Pending can become confirmed or cancelled. Confirmed can become completed or cancelled. The public form remains a preview. |
| Custom work | Existing request store and admin quotes | Added review, validation, owner-linked SQLite records and duplicate protection for isolated local use. Uploads are disabled pending private storage, access controls, validation and retention rules. |
| Admin | Role-protected product, category, inventory, photograph, order, service and request controls | Integrated local SQLite request records and status checks. Mobile request tables use labelled fields. No new maker approval system. Publish profiles only after recorded approval and consent. |
| Public pages | Community and footer information | Reusable maker profiles, catalogue links, college enquiries and policy navigation. No marketplace receiving inbox or live contact form. |
| Browser demo | Generated standalone storefront | Regenerate with python prepare.py --ui-only inside interactive-demo. Account and forms are illustrative. No actual sign-in, order history, uploads or submissions. |

## College review required

Confirm service prices, duration, appointment availability, maker permissions, marketplace email and WhatsApp routing. General college contacts are for enquiries. The following internal outlines require approved text, a responsible college reviewer and an effective date before publication.

| Policy | Questions for review |
|---|---|
| Delivery and pickup | Which areas, fees, collection points, hours and handover checks apply? |
| Returns and refunds | Which products qualify, who reviews requests and how are refunds handled? |
| Privacy | Which fields are necessary, who receives them, how long are they retained and where can students and customers raise concerns? |
| Terms | Who accepts orders, how are custom designs approved and how are disputes escalated? |

## Data and deployment boundaries

The full client uses the existing Express API. SQLite appointments carry a shopper key and design requests use their existing JSON payload. Order history currently uses the local demo store. No schema change was needed. The Supabase catalogue and proposed market SQL remain separate from these local workflows. Before live use, propose durable owner-linked orders and requests, access policies, transactional scheduling, retention and a verified legacy linking process for separate approval. Never infer ownership from a matching phone number or email. No migration or production authentication change was made.

## Verification scope

Active server tests only (15 files, 80 checks), including role enforcement, customer separation, validation, session handling and status changes. The server runs JavaScript directly and has no build script. Vite builds cover admin, client and demo. Browser checks use 360, 390, 430, 768, 1024, 1280, 1440 and 1920 px. Screenshots cover 390 and 1440 px. Automated viewport checks cannot certify every visual state or full accessibility compliance.
