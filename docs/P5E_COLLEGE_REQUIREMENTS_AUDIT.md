# MRCAS Bazaar · P5E college requirements audit

> **UI refinement proposal pending institutional approval.** The new preview replaces the standalone category, featured and under-₹199 sections with the hero, category circles, active Offers collection and price filters. About follows the hero. Custom orders, reference uploads, request history and admin management are withdrawn from active navigation and routing. This departs from the proposal and wireframe. Retain historical data and dormant implementation. Developer 2 must verify denial of direct design and photo writes before release. Use the existing server-computed price, originalPrice and exclusive offerEndsAt fields. Do not activate WhatsApp until an official number and operational approval are recorded. Previous evidence below describes earlier builds.

> **P5D.3 amendment** — Phase 1 now proposes delivery only with cash due on receipt, removing the campus pickup choice. Institutional approval is required for this departure from the original payment proposal (P p.1, W pp.5,7). Manual UPI, QR, proof screenshots and Razorpay are deferred. The preview sends nothing and creates no order. See the [cash collection contract](vercel-readiness.md). Original P5E test evidence and launch observations below describe the earlier build. This amendment supersedes earlier UPI launch instructions.

**Release coordination.** Verify the protected order address, staff dispatch, server quotes and cash reconciliation in the [delivery contract](vercel-readiness.md). Review pickup references in `InformationPage.jsx`, `ProductDetailPage.jsx`, `TrackOrderPage.jsx` and legacy `TestCheckout.jsx` with the relevant owners. Preserve accurate historical receipts. Checkout metadata and address form accessibility changes do not establish sitewide SEO, accessibility or performance compliance.

**Decision on 29 December 2026 — hold public ordering.** The 30 December, 09:00 IST deadline is suitable for a supervised demonstration and decision review. The audited build cannot yet take a college order, deliver a booking to staff, or reconcile a payment. Keep the existing public demonstration and all production restrictions unchanged.

## Executive summary

- **What works locally.** The exact hero message is present. Rapid “cushion” search retained all letters, price and category controls filtered correctly, empty-state buttons rendered white on maroon, and Makers opens its own page. The local cart can prepare a privacy-limited draft. This is useful for a review.
- **What prevents launch.** The reported staging inspection found 0 of 14 private tables. Ten are required just to pass startup. Even with them, the current cart cannot log a real Phase 1 order. The customer, admin and payment records do not yet form one workflow. The published website was not tested or altered.
- **What the college must decide.** W p.7 explicitly requires guest checkout only through Phase 2. F p.1 flags missing accounts, and the current application requires sign-in for cart and wishlist. Decide whether accounts are optional and how a guest securely retrieves an order. Do not remove authorization to simulate guest checkout.
- **Design decision.** F p.4 specifies #12305F navy, #C8202F red, #F2A93B marigold, #FBF7F0 cream, #292323 charcoal and Playfair Display with Inter. The protected identity uses maroon #532B40, white, ivory, gold, Cormorant Garamond, Inter and Georgia fallbacks. Retain it until formal approval. The wireframe's grey boxes are placeholders. Its draft copy and sample products are not authority to invent a price, image, maker, testimonial or endorsement.
- **Scope decision.** P p.1 and W p.1 place the Pongal WhatsApp and UPI opening in January 2027. The current deadline is earlier. A test payment, empty order list, demo checkout or success screen alone cannot satisfy staff receipt.

## Sources and confidence

| Code | Original reviewed in full | Scope |
|---|---|---|
| F | MRCAS Bazaar Website Fix Guide.pdf, pp.1–7 | Historical 27 December demo findings, seven fixes, design, content and final checks |
| P | MRCAS_Bazaar_Proposal (1).pdf, p.1 | Programme, department assignments, range, outcomes and timeline |
| W | MRCAS_Bazaar_Website_Wireframe (1).pdf, pp.1–10 | PDF page numbers. Board 00 is p.1, Board 09 is p.10 |
| U | Current P5E brief, numbered sections | Additional checks without a PDF page, including account persistence, accessibility and eight viewports |

Reviewed text and rendered boards across 18 pages. Historical issues are test prompts. Later fixes take precedence over illustrative copy where compatible. The W p.1 stack is suggested, including an optional alternate CMS, so there is no requirement to rebuild. F p.7's week assignments are suggestions. The inventory below groups repeated acceptance criteria, fields within a single form and proposed product families. Sample board products are examples. Each row has one primary classification and one next action. Links resolve relative to this report.

**250 enumerated audit checks.** Counts describe evidence and scope, not launch confidence. No weighted or inferred completion percentage is used. COMPLETE AND VERIFIED is limited to the specific observed criterion. IMPLEMENTED BUT NOT VERIFIED means a code path or prior evidence exists without the required current acceptance run. A primary blocker can coexist with other dependencies. Deferred items are outside the Phase 1 minimum.

| Classification | Checks |
|---|---:|
| COMPLETE AND VERIFIED | 29 |
| IMPLEMENTED BUT NOT VERIFIED | 26 |
| PARTIALLY COMPLETE | 88 |
| PENDING IMPLEMENTATION | 30 |
| BLOCKED BY SUPABASE | 12 |
| BLOCKED BY COLLEGE APPROVAL | 48 |
| DEFERRED TO LATER PHASE | 17 |

## Test and build evidence

**Revision** `bfa19f8c9d625c6fa78dab12b35b24156cf8bf05`, Node 24.16.0, branch `feature/payments-recovery`. Fresh Vite production builds succeeded for client and admin in temporary output directories. The active storefront test file passed 2/2. The supplied previous backend result was 100/100 across 21 suites, giving the earlier 102/102 total. The database-backed backend suite was not rerun because this audit excludes migrations. No connection to hosted Supabase, real customer records, mail, payment, booking or order submission was used.

**Browser method.** Headless Microsoft Edge loaded the production bundles over intercepted example origins with a local SPA fallback, synthetic shopper and admin sessions, and mocked API reads. Outside requests were blocked, including remote fonts. The harness recorded zero API writes. No real Android, iOS, laptop hardware, external link service, deployed rewrite, network SLA or live role verification is implied. A generated catalogue fixture exercised controls only. Real product claims below rely on the dated repository evidence.

### Eight-width layout record

Each width used a 900px-high browser viewport. The first pass visited 11 route states at each width (88 visits). H = home and header, S = shop, D = product details, C = cart, W = wishlist, A = account, V = services, X = custom requests, L/O/B = admin login/orders/bookings. Values give the number of routes without document-level horizontal overflow in that group. A scrollable table or clipped child can still cause an accessibility problem. The second pass waited for catalogue readiness, used nine synthetic active listings with the documented prices and a single cushion match, and repeated empty-state checks.

| Width | H S D C W A V X | L O B | Shop columns / gap | Rapid search | Maximum ₹198 | Empty cart / wishlist CTA height |
|---:|---:|---:|---|---|---:|---|
| 360 | 8/8 | 3/3 | 2 / 12px | cushion → 1 | 2 | 46 / 44px |
| 390 | 8/8 | 3/3 | 2 / 12px | cushion → 1 | 2 | 46 / 44px |
| 430 | 8/8 | 3/3 | 2 / 12px | cushion → 1 | 2 | 46 / 44px |
| 768 | 8/8 | 3/3 | 2 / 16px | cushion → 1 | 2 | 46 / 44px |
| 1024 | 8/8 | 3/3 | 3 / 16px | cushion → 1 | 2 | 46 / 44px |
| 1280 | 8/8 | 3/3 | 3 / 24px | cushion → 1 | 2 | 46 / 44px |
| 1440 | 8/8 | 3/3 | 3 / 24px | cushion → 1 | 2 | 46 / 44px |
| 1920 | 8/8 | 3/3 | 3 / 24px | cushion → 1 | 2 | 46 / 44px |

- The first 360px shop interaction timed out and detail heading was sampled too early. Waiting for rendered controls produced nine cards and the correct product heading on rerun. No uncaught page errors were recorded. The menu toggled by Enter and Escape at 360, 390 and 430. Initial ascending sort and category checks passed at the other seven widths. In extra runs at 360, 390 and 1440, two decor items sorted descending, Clear Filters restored nine and Back to Shop returned to the list.
- At 390 and 1440 the home fixture yielded four featured cards, two gifts below ₹199 and two populated categories. The booking dialog exposed editable details, account name and email prefilled, blank phone and notes. No final request was sent. Wrong paths showed Page not found with a Home link. Twelve same-origin footer destinations including the ordering and question anchors resolved at 360, 390 and 1440. Route presence cannot prove scroll positioning or external telephone, email and college website delivery.
- Both empty CTAs computed white on RGB(83,43,64). The first shop CTA measured 44px. A visible home button measured 34px. Home H1 and first featured H2 measured 20/30px at 360 and 390, 32/46px at 1440. These differ from the guide. Document titles remained identical across the eight sampled storefront routes.
- **Accessibility.** axe-core WCAG 2.0/2.1 A and AA tags ran on the 11 states at 390 and 1440. No automated violations surfaced on the sampled storefront states. Admin login had a contrast violation on `.uppercase` at both widths. Admin bookings had an unlabelled date input at both. Admin orders had an unfocusable horizontal scroll region at 390. Retest with final fonts, keyboard, screen reader, touch and zoom. No blanket WCAG claim.
- **Performance.** One early Largest Contentful Paint observation per width, via PerformanceObserver after home content rendered, was 2,588ms at 360, 564ms at 390 and 420ms at 1440. These are local samples with synthetic assets, no network throttling and potentially warm caches. The first exceeds the 2.5s target. They cannot establish field LCP or pass a hosted performance gate.

## Nine-product evidence

[Stage 8 verification](catalogue-verification.md) recorded nine active, eight archived and zero draft products on 27 December. Seven active accessories, two Home Decor and zero Others. The later supplied hosted inventory of 17 total products alone cannot prove current publication states. Do not conflate 22 reported media records, 14 original photos and a historical 28 full/thumbnail responses. Each listing needs four distinct approved views.

| Kit | Recorded listing | Recorded ₹ | Recorded stock | Original views | Minimum additional views |
|---|---|---:|---:|---:|---:|
| 1.1 | Crystal Beaded Bracelets – Set of 3 | 150 | 88 | 2 | 2 |
| 1.2 | Gold-Tone Pearl Jewellery Set | 249 | 10 | 1 | 3 |
| 1.3 | Decorative Rings – Set of 3 | 129 | 15 | 1 | 3 |
| 1.4 | Denim Embroidered Necklace & Accessories | 299 | 10 | 2 | 2 |
| 1.5 | Embroidered Fabric Coasters – Set of 4 | 199 | 15 | 2 | 2 |
| 1.6 | Wire-Wrapped Blue Stone Jewellery Set | 299 | 10 | 2 | 2 |
| 1.7 | Swan and Peacock Cushion Covers – Set of 2 | 399 | 5 | 1 | 3 |
| 1.8 | Multi-Layer Pearl Waist Chain | 349 | 10 | 2 | 2 |
| 1.9 | Denim Jewellery with Yellow Stones | 249 | 10 | 1 | 3 |

Only the bracelet count had prior confirmation. The rest are demonstration quantities. Recheck all physical inventory, prices, descriptions, dimensions, materials, colours, care, delivery commitments, photographs and student permissions. Resolve the duplicated ring text, denim colour discrepancy and cushion package before opening. No new catalogue values were created.

## Requirements traceability matrix

### Institution, scope and delivery

| ID | Source | Requirement | Classification | Relevant file(s) | Evidence | Remaining action |
|---|---|---|---|---|---|---|
| R001 | P p.1 | College-owned student enterprise | BLOCKED BY COLLEGE APPROVAL | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Campus story is visible. Operating mandate unverified | Name the accountable owner |
| R002 | P p.1,F p.7 | CDFT production, specifications and quality control | BLOCKED BY COLLEGE APPROVAL | [catalogue-verification.md](../docs/catalogue-verification.md) | Commercial quantities await checks | Sign off each SKU and service |
| R003 | P p.1,F p.7 | VisCom photography and videos | BLOCKED BY COLLEGE APPROVAL | [catalogue-verification.md](../docs/catalogue-verification.md) | 14 recorded originals, no complete shoot | Commission four views and clips |
| R004 | P p.1,F p.7 | CS development and maintenance | PARTIALLY COMPLETE | [TEAM_FILE_OWNERSHIP.md](../docs/TEAM_FILE_OWNERSHIP.md) | Working code and owners, no support rota evidenced | Assign operational support |
| R005 | P p.1,F p.7 | BBA DM copy, enquiries, SEO and social accounts | BLOCKED BY COLLEGE APPROVAL | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | No verified channel or response rota | Approve copy and inbox owners |
| R006 | P p.1 | Faculty coordinators and staged kickoff | BLOCKED BY COLLEGE APPROVAL | [TEAM_FILE_OWNERSHIP.md](../docs/TEAM_FILE_OWNERSHIP.md) | No signed coordinator list supplied | Record four leads and schedule |
| R007 | P p.1 | Pongal campaign and social launch | BLOCKED BY COLLEGE APPROVAL | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | No confirmed campaign content | Confirm stock, dates and channels |
| R008 | P p.1 | Portfolio and experience outcomes | BLOCKED BY COLLEGE APPROVAL | [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) | No assessed student portfolio evidence | Define evidence with faculty |
| R009 | P p.1 | Student income and enterprise outcomes | BLOCKED BY COLLEGE APPROVAL | [OrdersPage.jsx](../admin/src/pages/OrdersPage.jsx) | No approved payout records | Agree reconciliation and reporting |
| R010 | P p.1 | Admissions and parent visibility | BLOCKED BY COLLEGE APPROVAL | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Campus story exists, impact unknown | Approve public examples |
| R011 | P p.1 | NAAC and interdisciplinary evidence | BLOCKED BY COLLEGE APPROVAL | [TEAM_FILE_OWNERSHIP.md](../docs/TEAM_FILE_OWNERSHIP.md) | No institutional evidence pack supplied | Collect consented work and logs |
| R012 | F p.7 | Cross-team testing and Director sign-off | BLOCKED BY COLLEGE APPROVAL | [TEAM_FILE_OWNERSHIP.md](../docs/TEAM_FILE_OWNERSHIP.md) | No physical-device or Director acceptance supplied | Schedule chaired release review |
| R013 | W p.1,10 | Mobile-first React storefront | PARTIALLY COMPLETE | [App.jsx](../client/src/App.jsx) | Vite React, client rendering only | Review prerendering for SEO |
| R014 | W p.1 | PostgreSQL, Auth, Storage and admin RLS | BLOCKED BY SUPABASE | [postgres.js](../server/src/store/postgres.js) · [P5B1_COMPATIBILITY.md](../docs/P5B1_COMPATIBILITY.md) | Adapters exist. Private tables absent per hosted report | Verify role grants and isolation |
| R015 | W p.1 | Proposed bazaar.mrcas.edu.in | BLOCKED BY COLLEGE APPROVAL | [vercel-readiness.md](../docs/vercel-readiness.md) | No approved DNS or domain access evidenced | Seek IT approval |
| R016 | W p.1 | HTTPS and image CDN | IMPLEMENTED BUT NOT VERIFIED | [render.yaml](../render.yaml) · [vercel-readiness.md](../docs/vercel-readiness.md) | Production enforces HTTPS origins, no live delivery proof | Verify certificates, cache and CDN |
| R017 | W p.1 | Public site map | PARTIALLY COMPLETE | [App.jsx](../client/src/App.jsx) | Pages registered, About and Services share the home composition | Check section targeting and direct reload |

### Home, navigation and policies

| ID | Source | Requirement | Classification | Relevant file(s) | Evidence | Remaining action |
|---|---|---|---|---|---|---|
| R018 | F p.1,6 / W p.2 | Logo, menu and cart count | COMPLETE AND VERIFIED | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Header renders brand, primary links and counter in fixture | Retain layout |
| R019 | W p.2,10 | Category and maker links in primary navigation | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Primary menu uses Home, About, Shop, Services and Contact | Agree taxonomy shortcuts |
| R020 | F p.6 / W p.2,10 | Header search | PENDING IMPLEMENTATION | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Only shop filters expose text search | Add accessible entry after approval |
| R021 | W p.10 | Mobile menu keyboard open and close | COMPLETE AND VERIFIED | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Enter and Escape toggled aria-expanded on three narrow widths | Retain Escape focus behavior |
| R022 | W p.10 | Full-screen navigation drawer | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [bazaar.css](../client/src/pages/customer/bazaar.css) | Expandable nav, no verified full-screen drawer | Verify coverage and focus containment |
| R023 | W p.10 | Sticky bottom-right WhatsApp action | PENDING IMPLEMENTATION | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | No approved active control in mounted header or home | Agree number and placement |
| R024 | W p.2,10 | Free pickup, student-made and Pongal strip | BLOCKED BY COLLEGE APPROVAL | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Live campaign and offer unapproved | Confirm wording before display |
| R025 | F p.2,6 / W p.10 | Visible Handmade by MRCAS students heading | COMPLETE AND VERIFIED | [CampusHero.jsx](../client/src/pages/customer/CampusHero.jsx) | Matched in both home runs | Keep visible |
| R026 | F p.2 | Every purchase supports a young maker. | COMPLETE AND VERIFIED | [CampusHero.jsx](../client/src/pages/customer/CampusHero.jsx) | Exact supporting copy in hero | Retain copy |
| R027 | F p.2 | Five-second comprehension check | IMPLEMENTED BUT NOT VERIFIED | [CampusHero.jsx](../client/src/pages/customer/CampusHero.jsx) | No participant observation | Test with a new visitor |
| R028 | F p.6 / W p.2 | Shop Now destination | COMPLETE AND VERIFIED | [CampusHero.jsx](../client/src/pages/customer/CampusHero.jsx) | Hero link goes to tested /shop | Retain |
| R029 | W p.2 | Madurai and CDFT introduction, service CTA | PARTIALLY COMPLETE | [CampusHero.jsx](../client/src/pages/customer/CampusHero.jsx) | Explore Services link, different draft copy | Approve service-specific CTA |
| R030 | W p.2 | 1600×900 VisCom WebP hero | PARTIALLY COMPLETE | [CampusHero.jsx](../client/src/pages/customer/CampusHero.jsx) | Showcase and pause exist, authorship and dimensions unresolved | Validate asset provenance |
| R031 | F p.3,6 / W p.2 | Hide empty categories | COMPLETE AND VERIFIED | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | Two populated categories from three fixture categories | Retest empty deep links |
| R032 | W p.2,10 | Four category tiles with descriptions | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Active product categories only, services separate | Keep empty Others hidden and agree shortcuts |
| R033 | F p.6 | Four to eight featured products | COMPLETE AND VERIFIED | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Four with nine-item fixture at 390 and 1440 | Verify editorial selection |
| R034 | W p.2 | Admin-pinned bestsellers and View All | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [ProductsPage.jsx](../admin/src/pages/ProductsPage.jsx) | Featured fallback and shop link, no proven pinned-only ranking | Verify pin mapping |
| R035 | F p.6 | Gifts under ₹199 | COMPLETE AND VERIFIED | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Two items at ₹129 and ₹150, ₹199 excluded | Keep strict threshold |
| R036 | F p.6 | Home section sequence | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Categories through FAQ present, profiles and testimonials conditional | Add approved content |
| R037 | F p.6 | Three featured students with photos | BLOCKED BY COLLEGE APPROVAL | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) | Home has campus introduction, reported makers zero | Collect three signed profiles and implement cards |
| R038 | F p.1,3,6 | Meet the Makers destination | COMPLETE AND VERIFIED | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) | Dedicated /makers link and page heading verified | Retain |
| R039 | W p.2,8 | Four departments and story link | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) | Campus photo and intro, incomplete four-role narrative | Add approved department panels |
| R040 | W p.2 | Student making-of reel | PENDING IMPLEMENTATION | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | No reel in home composition | Obtain rights and video |
| R041 | F p.6 / W p.2 | Choose, order, collect or receive | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Current sequence ends at review | Add pickup, delivery and confirmation steps |
| R042 | F p.6 / W p.2 | Real approved testimonials only | BLOCKED BY COLLEGE APPROVAL | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [public.routes.js](../server/src/routes/public.routes.js) | Approved and verified-purchase filter. No genuine examples supplied | Collect consent and verify flag propagation |
| R043 | F p.6 | FAQ for delivery, returns and custom orders | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Current questions cover browsing and demo basics | Add approved answers |
| R044 | F p.6 / W p.2 | College contact and full address | COMPLETE AND VERIFIED | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [InformationPage.jsx](../client/src/pages/customer/InformationPage.jsx) | General contact and /contact destination present | Keep separate from payment instructions |
| R045 | F p.3,6 | Bazaar order contact | BLOCKED BY COLLEGE APPROVAL | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [InformationPage.jsx](../client/src/pages/customer/InformationPage.jsx) | General college contacts explicitly exclude orders | Obtain operating contact and hours |
| R046 | W p.2 | Footer tracking, help and institutional links | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Tracking and policies exist, institutional homepage link incomplete | Review full destination list |
| R047 | F p.6 / W p.2 | Instagram, Facebook and YouTube links | PENDING IMPLEMENTATION | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | No verified social links in mounted footer | Add official destinations |
| R048 | F p.6 / W p.2 | Delivery and shipping policy | BLOCKED BY COLLEGE APPROVAL | [InformationPage.jsx](../client/src/pages/customer/InformationPage.jsx) | Placeholder section | Approve charges, zones and lead times |
| R049 | F p.6 / W p.2 | Returns and refund policy | BLOCKED BY COLLEGE APPROVAL | [InformationPage.jsx](../client/src/pages/customer/InformationPage.jsx) | Placeholder section | Approve exceptions and refund timing |
| R050 | F p.6 / W p.2 | Privacy policy | BLOCKED BY COLLEGE APPROVAL | [InformationPage.jsx](../client/src/pages/customer/InformationPage.jsx) | No approved text | Approve retention and access rules |
| R051 | F p.6 / W p.2 | Terms and conditions | BLOCKED BY COLLEGE APPROVAL | [InformationPage.jsx](../client/src/pages/customer/InformationPage.jsx) | No approved text | Publish signed version |
| R052 | F p.3,7 | Retain demo warning while ordering is disabled | COMPLETE AND VERIFIED | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Home explicitly describes disabled operations | Keep until order proof |
| R053 | F p.3,7 | Remove unfinished text before launch | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) · [InformationPage.jsx](../client/src/pages/customer/InformationPage.jsx) | Pricing enquiry fallback and policy placeholders remain | Complete copy review without hiding safety notices |
| R054 | F p.3 | Empty cart avoids unavailable product examples | COMPLETE AND VERIFIED | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) | General accessories and home decor copy | Maintain catalogue alignment |
| R055 | F p.1,3,7 | Unknown URL recovery | PARTIALLY COMPLETE | [App.jsx](../client/src/App.jsx) | Page not found rendered, CTA goes home rather than shop | Add shop link and hosted fallback |
| R056 | F p.3,7 | Every menu, footer and external link | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [App.jsx](../client/src/App.jsx) | Local route probes only, external targets and every interaction unverified | Crawl approved hosted routes and anchors |

### Proposal assortment and programme

| ID | Source | Requirement | Classification | Relevant file(s) | Evidence | Remaining action |
|---|---|---|---|---|---|---|
| R057 | P p.1 | Home Décor assortment | BLOCKED BY COLLEGE APPROVAL | [catalogue-verification.md](../docs/catalogue-verification.md) | Only two approved Home Decor rows in prior evidence | Confirm launch subset for flowers, wall hangers, glass, embossed, string, canvas and mandala art, jute hangers, clocks, runners and mats, painted décor, crochet bags and pouches |
| R058 | P p.1 | Accessories assortment | BLOCKED BY COLLEGE APPROVAL | [catalogue-verification.md](../docs/catalogue-verification.md) | Seven prior listings are a subset of the proposal | Confirm clips, bows, scrunchies, chenille headbands, kundan clips, bead and charm bracelets, silk and kundan bangles, invisible chains and saree brooches |
| R059 | P p.1 | Others assortment | BLOCKED BY COLLEGE APPROVAL | [catalogue-verification.md](../docs/catalogue-verification.md) | No approved active rows in earlier inventory | Approve phone charms, kerchief and T-shirt embroidery, painted or embroidered sarees, blouse brooch work, T-shirt printing and chenille, clay or crochet key chains before showing |
| R060 | P p.1 / W p.1 | November approvals, December build and social setup, January Pongal opening | BLOCKED BY COLLEGE APPROVAL | [TEAM_FILE_OWNERSHIP.md](../docs/TEAM_FILE_OWNERSHIP.md) | Application built, no signed programme evidence | Confirm launch date independently of engineering deadline |

### Catalogue, cards and product details

| ID | Source | Requirement | Classification | Relevant file(s) | Evidence | Remaining action |
|---|---|---|---|---|---|---|
| R061 | U §2 | Nine original listings visible | IMPLEMENTED BUT NOT VERIFIED | [catalogue-verification.md](../docs/catalogue-verification.md) | Stage 8 recorded nine approved IDs, no hosted query today | Recheck exact IDs and slugs |
| R062 | U §2 | Eight demos remain archived | IMPLEMENTED BUT NOT VERIFIED | [catalogue-verification.md](../docs/catalogue-verification.md) | Stage 8 recorded 17 admin rows and eight archived | Reconcile public exclusions and admin status |
| R063 | F p.1,2,7 | Rapid cushion query | COMPLETE AND VERIFIED | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | Nine-item synthetic fixture, all seven letters and one matching result at eight widths | Repeat on actual catalogue |
| R064 | F p.1 / W p.3 | Category filter and common listing template | COMPLETE AND VERIFIED | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | Decor selection reduced nine to two in navigation runs | Retain shared template |
| R065 | W p.3 | Dedicated subcategory controls | PENDING IMPLEMENTATION | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | Subcategory text searchable, no facet control | Add URL-backed subcategory selection |
| R066 | W p.3 | Ready and customisable filters | PARTIALLY COMPLETE | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | Availability distinguishes ready and custom types, customisable flag is separate | Align taxonomy and zero-stock behavior |
| R067 | F p.1 / W p.3 | Maximum price filtering | COMPLETE AND VERIFIED | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | ₹198 left two of nine at all widths | Retest with current prices |
| R068 | W p.3 | Minimum price and invalid range | IMPLEMENTED BUT NOT VERIFIED | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | Bound inputs and invalid-range message | Exercise boundaries and reset |
| R069 | F p.1 / W p.3 | Price sorting | COMPLETE AND VERIFIED | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | Ascending sample order at seven widths and descending in further probes | Include offer-price cases |
| R070 | W p.3 | Newest sort and result count | IMPLEMENTED BUT NOT VERIFIED | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | Listing controls exist | Verify timestamp order and count copy |
| R071 | F p.1 | Clear Filters | COMPLETE AND VERIFIED | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | Three navigation runs restored all nine items | Preserve |
| R072 | W p.3 | Shareable filter links | PARTIALLY COMPLETE | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | URL parameters and path categories, no subcategory parameter | Round-trip shared URLs |
| R073 | W p.3 | Canonical unfiltered category | PENDING IMPLEMENTATION | [index.html](../client/index.html) · [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | No canonical metadata found | Add canonical link |
| R074 | W p.3 | Paged listing | PENDING IMPLEMENTATION | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) | Single list without board pagination | Confirm scale threshold |
| R075 | W p.3 | Sold-out listings offered as made to order | BLOCKED BY COLLEGE APPROVAL | [catalogue.js](../client/src/utils/catalogue.js) · [Creation.jsx](../client/src/pages/customer/Creation.jsx) | Current stock guard blocks them, custom type separate | Require production capacity approval before promising manufacture |
| R076 | W p.2,3 | Reusable product tile with image, title and price | COMPLETE AND VERIFIED | [Creation.jsx](../client/src/pages/customer/Creation.jsx) | One Creation component used in both listings | Retain |
| R077 | F p.5 / W p.3 | Entire product card opens details | PARTIALLY COMPLETE | [Creation.jsx](../client/src/pages/customer/Creation.jsx) · [CardGallery.jsx](../client/src/components/shop/CardGallery.jsx) | Title and image actions, no universal card target proven | Check blank space and separate interactive controls |
| R078 | F p.5 | One Add to Cart button | PARTIALLY COMPLETE | [Creation.jsx](../client/src/pages/customer/Creation.jsx) | Add button plus wishlist and gallery controls | Resolve with wishlist requirement |
| R079 | W p.2,3 | Maker attribution on card | PENDING IMPLEMENTATION | [Creation.jsx](../client/src/pages/customer/Creation.jsx) | No visible student credit in Creation | Add only consented credit |
| R080 | W p.2,3 | Ready and customisable badges | PARTIALLY COMPLETE | [Creation.jsx](../client/src/pages/customer/Creation.jsx) · [catalogue.js](../client/src/utils/catalogue.js) | Availability text, no distinct customisable badge verified | Add separate approved labels |
| R081 | F p.5 | Consistent square card images | PARTIALLY COMPLETE | [Creation.jsx](../client/src/pages/customer/Creation.jsx) · [bazaar.css](../client/src/pages/customer/bazaar.css) | Shared gallery, source crops vary | Inspect final photo crops at all widths |
| R082 | F p.5 | 16px inner padding and 24px gaps | PARTIALLY COMPLETE | [Creation.jsx](../client/src/pages/customer/Creation.jsx) · [bazaar.css](../client/src/pages/customer/bazaar.css) | Outer article 0px, inner areas vary, gap 12–24px | Review inner box and breakpoint rules |
| R083 | F p.5 / W p.10 | Two phone columns | COMPLETE AND VERIFIED | [ShopPage.jsx](../client/src/pages/customer/ShopPage.jsx) · [bazaar.css](../client/src/pages/customer/bazaar.css) | Two columns at 360, 390 and 430 | Retain |
| R084 | F p.5 | Single-line mobile action labels | IMPLEMENTED BUT NOT VERIFIED | [Creation.jsx](../client/src/pages/customer/Creation.jsx) | 44px measured for first CTA, all labels unverified | Check long states and zoom |
| R085 | W p.4 / F p.1 | Dedicated product route and breadcrumbs | COMPLETE AND VERIFIED | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [App.jsx](../client/src/App.jsx) | Fixture detail and breadcrumb markup at /product/:slug | Keep valid deep links |
| R086 | U §2 | Back to Shop | COMPLETE AND VERIFIED | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Three title-to-detail-to-shop round trips | Retest scroll and filters on device |
| R087 | U §2 | Similar products | IMPLEMENTED BUT NOT VERIFIED | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Same-category preference and deduplication code | Verify all nine real recommendations |
| R088 | W p.4 | Thumbnail, swipe and hover zoom | PARTIALLY COMPLETE | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [catalogue-verification.md](../docs/catalogue-verification.md) | Enlarge control and prior synthetic swipe evidence, hover behavior unproven | Test mouse and touch on real photos |
| R089 | W p.4 | Product video playback | PENDING IMPLEMENTATION | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | No player found in active detail rendering | Supply approved clips and accessible playback |
| R090 | F p.6,7 / W p.4 | Approved title, description and price per product | BLOCKED BY COLLEGE APPROVAL | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [catalogue-verification.md](../docs/catalogue-verification.md) | Nine recorded names and illustrative prices | Confirm ring and cushion descriptions and commercial prices |
| R091 | F p.6,7 / W p.4 | Size and dimensions | BLOCKED BY COLLEGE APPROVAL | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [catalogue-verification.md](../docs/catalogue-verification.md) | Optional fields may be absent | Collect dimensions with units |
| R092 | F p.6 / W p.4 | Materials and finish | BLOCKED BY COLLEGE APPROVAL | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [catalogue-verification.md](../docs/catalogue-verification.md) | Conditional material row, missing evidence | Obtain specifications |
| R093 | W p.4 | Handmade claim, occasion, process and 150–300 word copy | BLOCKED BY COLLEGE APPROVAL | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [catalogue-verification.md](../docs/catalogue-verification.md) | Conditional short and long descriptions | Have CDFT and marketing verify each description |
| R094 | W p.4 | Care instructions | BLOCKED BY COLLEGE APPROVAL | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [catalogue-verification.md](../docs/catalogue-verification.md) | Optional care text | Approve handling instructions |
| R095 | W p.4 | Physical stock accuracy | BLOCKED BY COLLEGE APPROVAL | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [catalogue-verification.md](../docs/catalogue-verification.md) | Only bracelet quantity historically checked | Count every product and reconcile |
| R096 | W p.4 | Size selection | IMPLEMENTED BUT NOT VERIFIED | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Initial selection and validation coded | Test unavailable variants |
| R097 | W p.4 | Colour selection | IMPLEMENTED BUT NOT VERIFIED | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Variant controls and stored selections | Verify denim discrepancy |
| R098 | W p.4 | Personalisation note | IMPLEMENTED BUT NOT VERIFIED | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Conditional field on customisable products | Test persistence and escaping |
| R099 | W p.4 | Quantity selector and stock ceiling | IMPLEMENTED BUT NOT VERIFIED | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [catalogue.js](../client/src/utils/catalogue.js) | Remaining stock and 50-unit line guard | Retest at actual stock boundary |
| R100 | F p.6 / W p.4 | Dispatch and pickup timing | BLOCKED BY COLLEGE APPROVAL | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Conditional lead time and delivery text | Collect approved turnaround |
| R101 | F p.6 / W p.4 | Product return rules | BLOCKED BY COLLEGE APPROVAL | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Optional returnConditions only | Approve exceptions and wire data |
| R102 | F p.6 / W p.4 | Made by name, degree and year | PARTIALLY COMPLETE | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Consent-filtered maker name, incomplete attribution | Approve academic details |
| R103 | W p.4 | Photographer credit | PENDING IMPLEMENTATION | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | No displayed photo credit found | Connect approved VisCom credit |
| R104 | F p.6 / W p.4 | Ask or order via WhatsApp | PARTIALLY COMPLETE | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [catalogue.js](../client/src/utils/catalogue.js) | Enquiry pre-fills name, price and URL, lacks order variants and quantity | Approve number and separate enquiry from order |
| R105 | W p.4 | Direct custom design CTA | PENDING IMPLEMENTATION | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | No product-specific custom-request link found | Carry product context to request page |
| R106 | W p.4 | Ratings and product reviews | DEFERRED TO LATER PHASE | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | No verified PDP rating and review set | Phase 2 moderated ratings |
| R107 | F p.5,7 | Four genuine square views per listing | BLOCKED BY COLLEGE APPROVAL | [catalogue-verification.md](../docs/catalogue-verification.md) | 14 source photos across nine listings, 36 needed | Obtain at least 22 additional views if all current images qualify |
| R108 | F p.5 | Front, close-up, in-use and scale shots | BLOCKED BY COLLEGE APPROVAL | [catalogue-verification.md](../docs/catalogue-verification.md) | No complete per-SKU shot register | Validate each of four angles |
| R109 | F p.5 | Consistent cream backdrop without newsprint | BLOCKED BY COLLEGE APPROVAL | [catalogue-verification.md](../docs/catalogue-verification.md) | No approved set documented | VisCom reshoot and QA |

### Accounts, ordering and payment

| ID | Source | Requirement | Classification | Relevant file(s) | Evidence | Remaining action |
|---|---|---|---|---|---|---|
| R110 | W p.7 / F p.1 / U §3 | Guest-only checkout versus requested accounts | BLOCKED BY COLLEGE APPROVAL | [App.jsx](../client/src/App.jsx) · [customer.routes.js](../server/src/routes/customer.routes.js) | Private cart and checkout redirect guests to login | Decide guest checkout versus optional accounts explicitly |
| R111 | W p.1 | Public browsing without login | COMPLETE AND VERIFIED | [App.jsx](../client/src/App.jsx) | Unprotected shop and product route declarations | Check anonymous hosted access |
| R112 | U §3 / F p.1 | Customer registration | IMPLEMENTED BUT NOT VERIFIED | [AuthPage.jsx](../client/src/pages/customer/AuthPage.jsx) · [customer.routes.js](../server/src/routes/customer.routes.js) | Registration handler and prior synthetic PG signup | Verify deployed flow on approved clone |
| R113 | U §3 / F p.1 | Customer login | IMPLEMENTED BUT NOT VERIFIED | [AuthPage.jsx](../client/src/pages/customer/AuthPage.jsx) · [customer.routes.js](../server/src/routes/customer.routes.js) | Salted password and session route | Exercise valid and invalid login |
| R114 | U §3 | Logout | IMPLEMENTED BUT NOT VERIFIED | [customer.routes.js](../server/src/routes/customer.routes.js) · [useShopper.js](../client/src/context/useShopper.js) | Digest deletion and cookie clearing | Verify replay rejection after logout |
| R115 | U §3 | Profile read and update | IMPLEMENTED BUT NOT VERIFIED | [AccountPage.jsx](../client/src/pages/customer/AccountPage.jsx) · [cloudCustomer.js](../server/src/routes/cloudCustomer.js) | Shopper profile handlers and form | Test two users after restart |
| R116 | U §3 | Persistent session | BLOCKED BY SUPABASE | [customer.routes.js](../server/src/routes/customer.routes.js) · [base.sql](../server/sql/base.sql) | Private sessions table missing on staging | Test expiry and secure cookie forwarding |
| R117 | F p.1,7 / U §3 | Cart add, quantity and removal | PARTIALLY COMPLETE | [market.test.js](../server/tests/market.test.js) · [useShopper.js](../client/src/context/useShopper.js) | Prior quantity replay and local ownership tests, no new writes | Repeat add, change and remove through hosted UI |
| R118 | U §3 | Cart persistence | BLOCKED BY SUPABASE | [cloudCustomer.js](../server/src/routes/cloudCustomer.js) · [market.test.js](../server/tests/market.test.js) | Cloud cart_lines absent | Verify restart and owner-only reads |
| R119 | F p.1,7 / U §3 | Save and recover wishlist | BLOCKED BY SUPABASE | [WishlistPage.jsx](../client/src/pages/customer/WishlistPage.jsx) · [cloudCustomer.js](../server/src/routes/cloudCustomer.js) | Rendered fixture and local tests, hosted wishes absent | Test logout, reload and separate account |
| R120 | F p.2 | Readable empty cart Browse products | COMPLETE AND VERIFIED | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) | White on maroon, 46px at sampled widths | Preserve |
| R121 | F p.2 | Readable empty wishlist Explore products | COMPLETE AND VERIFIED | [WishlistPage.jsx](../client/src/pages/customer/WishlistPage.jsx) | White on maroon, 44px at sampled widths | Preserve |
| R122 | U §3 | Order history and details | PARTIALLY COMPLETE | [AccountPage.jsx](../client/src/pages/customer/AccountPage.jsx) · [cloudCustomer.js](../server/src/routes/cloudCustomer.js) | Cloud history hardcodes an empty orders list | D2 return session-owned historical snapshots without gateway dependency |
| R123 | U §3 | Booking and request history | BLOCKED BY SUPABASE | [AccountPage.jsx](../client/src/pages/customer/AccountPage.jsx) · [cloudCustomer.js](../server/src/routes/cloudCustomer.js) | Owner filters coded, private tables missing | Verify after restart |
| R124 | U §3 | Password recovery and session revocation | PARTIALLY COMPLETE | [PasswordRecoveryPage.jsx](../client/src/pages/customer/PasswordRecoveryPage.jsx) · [reset.js](../server/src/routes/reset.js) · [passwordResetPostgres.test.js](../server/tests/passwordResetPostgres.test.js) | Isolated reset tests, previously reported test receipt, production disabled | Approve recovery transport and test expiry and reuse |
| R125 | U §3 | Customer data isolation | IMPLEMENTED BUT NOT VERIFIED | [market.test.js](../server/tests/market.test.js) · [accountIntegration.test.js](../server/tests/accountIntegration.test.js) | Synthetic account regressions previously passed | Exercise two-user cross-reads and mutations on integrated backend |
| R126 | F p.2 / W p.7 | Draft product names, unit prices, quantities and total | COMPLETE AND VERIFIED | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) | P5D fixture checked special characters, size, colour, links and paise totals | Retain privacy allowlist |
| R127 | F p.2,7 / P p.1 | Send two-product WhatsApp order | PARTIALLY COMPLETE | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) · [public.routes.js](../server/src/routes/public.routes.js) | COD draft only, sending disabled pending approval and persistence | Test actual college inbox after approval |
| R128 | F p.7 / W p.1 | College receipt and order log | PENDING IMPLEMENTATION | [OrdersPage.jsx](../admin/src/pages/OrdersPage.jsx) · [payments.sql](../server/sql/payments.sql) | Draft does not save an order. Test reservations are separate | Persist owner, item snapshots, status and receipt before acknowledgement |
| R129 | U §4 | Availability validation | PARTIALLY COMPLETE | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) · [catalogue.js](../client/src/utils/catalogue.js) | P5D caught oversold variants, no authoritative manual-order reservation | Reprice and reserve server-side |
| R130 | W p.7 | Checkout step indicator, name, mobile and email | PARTIALLY COMPLETE | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) | Local validation covers full name, mobile and address. Email omitted in revised scope | Implement approved minimal real form |
| R131 | W p.7 | Campus pickup and delivery choice | PARTIALLY COMPLETE | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) | Pickup removed under P5D.3. Delivery-only draft excludes address and phone | Approve removal of pickup and verify area and fee |
| R132 | W p.7 | Line options, summary and shipping total | PARTIALLY COMPLETE | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) | Unapproved delivery fee leaves final amount pending | Verify persisted quote with options and fees |
| R133 | W p.7 | Checkout agreement and policy links | PENDING IMPLEMENTATION | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) | No approved acceptance text in active checkout | Approve and display before submission |
| R134 | W p.7 / P p.1 | College UPI QR on saved confirmation | DEFERRED TO LATER PHASE | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) · [OrderConfirmationPage.jsx](../client/src/pages/customer/OrderConfirmationPage.jsx) | Excluded from COD-only Phase 1 | Revisit only with separate institutional authorization |
| R135 | W p.7 | Send evidence via WhatsApp | DEFERRED TO LATER PHASE | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) · [OrdersPage.jsx](../admin/src/pages/OrdersPage.jsx) | Excluded from COD-only Phase 1 | Revisit only with separate institutional authorization |
| R136 | W p.7 | Staff mark payment verified | PARTIALLY COMPLETE | [OrdersPage.jsx](../admin/src/pages/OrdersPage.jsx) · [admin.routes.js](../server/src/routes/admin.routes.js) | Demo actions and test records only | Start unpaid, require authorized cash receipt and audit independent of fulfilment |
| R137 | W p.7 | MB-YYMM-0001 identifiers | PARTIALLY COMPLETE | [public.routes.js](../server/src/routes/public.routes.js) · [payments.sql](../server/sql/payments.sql) | Demo prefix exists, payment records use UUID | Generate unique human-readable reference for real orders |
| R138 | F p.1 / W p.1 | Order ID plus phone tracking | PARTIALLY COMPLETE | [TrackOrderPage.jsx](../client/src/pages/customer/TrackOrderPage.jsx) · [public.routes.js](../server/src/routes/public.routes.js) | UI with sample data, catalogue mode blocks legacy POST | Remove samples for release and protect lookup |
| R139 | W p.9 | Order status progression and fulfilment | PARTIALLY COMPLETE | [OrdersPage.jsx](../admin/src/pages/OrdersPage.jsx) · [admin.routes.js](../server/src/routes/admin.routes.js) | Demo status editing separated from test payment history | Link real order states and prevent invalid changes |
| R140 | W p.1,4,7 | Full gateway checkout with UPI, cards and net banking | DEFERRED TO LATER PHASE | [TestCheckout.jsx](../client/src/pages/customer/TestCheckout.jsx) · [razorpay.js](../server/src/store/razorpay.js) | Development-only Razorpay test path | Phase 2 obtain institutional provider approval |
| R141 | W p.7 | Server signature and webhook verification | DEFERRED TO LATER PHASE | [payments.test.js](../server/tests/payments.test.js) · [razorpay.js](../server/src/store/razorpay.js) | Existing synthetic replay and signature coverage | Phase 2 verify sandbox callbacks and idempotency |
| R142 | W p.1,7 | No card data persisted | IMPLEMENTED BUT NOT VERIFIED | [TestCheckout.jsx](../client/src/pages/customer/TestCheckout.jsx) · [payments.sql](../server/sql/payments.sql) | Schema and checkout use provider identifiers | Review logs and provider boundary before live payments |
| R143 | W p.1 | Automatic stock deduction and release | DEFERRED TO LATER PHASE | [razorpay.js](../server/src/store/razorpay.js) · [base.sql](../server/sql/base.sql) | Synthetic race passed against separate inventory | Phase 2 reconcile canonical price and stock |
| R144 | W p.1,7 | Coupon application and administration | DEFERRED TO LATER PHASE | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) · [admin.routes.js](../server/src/routes/admin.routes.js) | Demo validation and stale subtotal guard | Phase 2 hosted redemption accounting |
| R145 | W p.1 | Order email or WhatsApp updates | DEFERRED TO LATER PHASE | [OrdersPage.jsx](../admin/src/pages/OrdersPage.jsx) | No delivery evidence | Phase 2 automate verified state notifications |
| R146 | W p.1 | Reviews and review requests | DEFERRED TO LATER PHASE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [MarketingSuitePages.jsx](../admin/src/pages/MarketingSuitePages.jsx) | Moderation UI, no real purchase pipeline | Phase 2 bind reviews to delivered orders |
| R147 | W p.2 | Sales-ranked bestsellers | DEFERRED TO LATER PHASE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Curated fallback | Phase 2 rank verified sales |

### Services and appointments

| ID | Source | Requirement | Classification | Relevant file(s) | Evidence | Remaining action |
|---|---|---|---|---|---|---|
| R148 | P p.1 / F p.6 / W p.6 | Mehendi availability and description | PARTIALLY COMPLETE | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | Artwork and descriptive fallback in code. Fixture card opened | Confirm real service record and availability |
| R149 | P p.1 / F p.6 / W p.6 | Nail Art availability and description | PARTIALLY COMPLETE | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | Named fallback and fixture service | Confirm active catalogue and staff |
| R150 | P p.1 / F p.6 / W p.6 | Hair-do availability and description | PARTIALLY COMPLETE | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | Named fallback and fixture service | Approve styles and staffing |
| R151 | P p.1 / F p.6 / W p.6 | Saree Pre-pleating availability and description | PARTIALLY COMPLETE | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | Named fallback and fixture service | Approve count and handling |
| R152 | F p.6 / W p.6 | Starting price per person for all four | BLOCKED BY COLLEGE APPROVAL | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | Price requires approved non-demo record | Obtain signed price list and billing unit |
| R153 | F p.6 | Time needed | PARTIALLY COMPLETE | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) · [cloudCustomer.js](../server/src/routes/cloudCustomer.js) | Service duration used for conflicts, no proven customer duration | Show approved duration for each |
| R154 | F p.6 / W p.6 | Student work gallery for each service | BLOCKED BY COLLEGE APPROVAL | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | Illustrative WebP artwork cannot prove authorship | Get genuine student work and consent |
| R155 | F p.3,7 / W p.6 | Editable blank personal details | PARTIALLY COMPLETE | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | Step two fields editable, name and email can prefill from account | Check guest version and blank-field policy |
| R156 | U §5 | Three-step request | PARTIALLY COMPLETE | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) · [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Details and review logic exists. Home and /services mount previewOnly | Enable only after verified persistence |
| R157 | W p.6 | Event date, preferred time and notes inputs | COMPLETE AND VERIFIED | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | Step two exposes editable controls at 390 and 1440 | Retest constraints |
| R158 | W p.6 | Venue selection and venue address | PENDING IMPLEMENTATION | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | No dedicated campus or offsite fields | Agree local travel limits |
| R159 | W p.6 | Number of people | PENDING IMPLEMENTATION | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | Absent in current appointment model | Add count, validation and capacity |
| R160 | W p.6 | Admin blocked dates and exam exclusion | PARTIALLY COMPLETE | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) · [BookingsPage.jsx](../admin/src/pages/BookingsPage.jsx) | Dates listed and submission validation, no greyed calendar verified | Test blackout dates and disable picker choices |
| R161 | W p.6 | Overlap prevention | IMPLEMENTED BUT NOT VERIFIED | [cloudCustomer.js](../server/src/routes/cloudCustomer.js) · [native-postgres.mjs](../server/tests/native-postgres.mjs) | Prior native synthetic race and partial overlap rejection | Retest concurrent bookings and changes |
| R162 | F p.3,7 / W p.6 | Team receives booking and customer gets reference | PARTIALLY COMPLETE | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) · [BookingsPage.jsx](../admin/src/pages/BookingsPage.jsx) | Receipt requires bookingNumber, preview stops before send | Test one end-to-end receipt with staff |
| R163 | U §5 | Edit future pending booking | BLOCKED BY SUPABASE | [AccountPage.jsx](../client/src/pages/customer/AccountPage.jsx) · [cloudCustomer.js](../server/src/routes/cloudCustomer.js) | Ownership and future controls, hosted appointments absent | Verify allowed changes and denied stale edits |
| R164 | U §5 | Cancel future pending booking | BLOCKED BY SUPABASE | [AccountPage.jsx](../client/src/pages/customer/AccountPage.jsx) · [cloudCustomer.js](../server/src/routes/cloudCustomer.js) | Cancel action and status guard | Verify slot release and owner checks |
| R165 | U §5 / W p.9 | Administrator visibility | BLOCKED BY SUPABASE | [BookingsPage.jsx](../admin/src/pages/BookingsPage.jsx) · [admin.routes.js](../server/src/routes/admin.routes.js) | Bookings screen rendered against empty mock | Verify real row on approved clone |
| R166 | W p.6 | Staff WhatsApp confirmation after availability check | PENDING IMPLEMENTATION | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) · [BookingsPage.jsx](../admin/src/pages/BookingsPage.jsx) | No verified handoff | Define confirmation owner |
| R167 | W p.6 | Advance required for confirmed slot | PARTIALLY COMPLETE | [BookingsPage.jsx](../admin/src/pages/BookingsPage.jsx) · [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | No proven payment-to-slot invariant | Reconcile advance before confirmation |
| R168 | W p.6 | Automated acknowledgement | PENDING IMPLEMENTATION | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | No n8n confirmation observed | Approve workflow and retry policy |
| R169 | W p.6 | Reminder one day before | PENDING IMPLEMENTATION | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | No scheduler evidenced | Implement opt-in reminder and cancellation suppression |

### Custom requests and makers

| ID | Source | Requirement | Classification | Relevant file(s) | Evidence | Remaining action |
|---|---|---|---|---|---|---|
| R170 | F p.6 / W p.5 | Name and WhatsApp fields | COMPLETE AND VERIFIED | [CustomOrderPage.jsx](../client/src/pages/customer/CustomOrderPage.jsx) | Labelled inputs in rendered form code | Check contact consent |
| R171 | F p.6 / W p.5 | Description, quantity, budget and deadline controls | COMPLETE AND VERIFIED | [CustomOrderPage.jsx](../client/src/pages/customer/CustomOrderPage.jsx) | Form includes bounded number and date inputs and review | Retest validation in hosted mode |
| R172 | W p.5 | Product context, motifs, colours, size and occasion | PARTIALLY COMPLETE | [CustomOrderPage.jsx](../client/src/pages/customer/CustomOrderPage.jsx) | Category plus free text, no structured linked product proven | Agree required brief |
| R173 | W p.5 | WhatsApp contact consent | PENDING IMPLEMENTATION | [CustomOrderPage.jsx](../client/src/pages/customer/CustomOrderPage.jsx) | No explicit opt-in control found | Add separate consent evidence |
| R174 | F p.6 / W p.5 | Optional reference images, drag or browse, five files up to 5 MB each | PARTIALLY COMPLETE | [ReferencePhoto.jsx](../client/src/pages/customer/ReferencePhoto.jsx) · [photos.js](../server/src/routes/photos.js) | One active reference, one upload at a time, 5 MiB cap | Resolve file count, units, MIME set and UI |
| R175 | W p.5 | Reject unsafe images and strip metadata | IMPLEMENTED BUT NOT VERIFIED | [photos.js](../server/src/routes/photos.js) · [photos.test.js](../server/tests/photos.test.js) | Prior synthetic JPEG, PNG, WebP and re-encoding tests | Test malformed and oversized files on clone |
| R176 | W p.5 | Private Storage authorization | BLOCKED BY SUPABASE | [photos.js](../server/src/routes/photos.js) · [photos.sql](../server/sql/photos.sql) | Requires design-references. Reported custom-references has different name and policy | Confirm private-only grants and replacement cleanup |
| R177 | F p.1,7 / W p.5 | Send custom request | PARTIALLY COMPLETE | [CustomOrderPage.jsx](../client/src/pages/customer/CustomOrderPage.jsx) · [StoreContext.jsx](../client/src/context/StoreContext.jsx) | canRequest currently requires demo mode and permitted submissions | Coordinate cloud eligibility and safe receipt |
| R178 | W p.5 | Customer ownership and durable storage | BLOCKED BY SUPABASE | [cloudCustomer.js](../server/src/routes/cloudCustomer.js) · [base.sql](../server/sql/base.sql) | Private design_requests with shopper checks differs from public custom_requests | Map IDs and verify denied cross-access |
| R179 | W p.9 | Staff see design and reference | BLOCKED BY SUPABASE | [CustomRequestsPage.jsx](../admin/src/pages/CustomRequestsPage.jsx) · [admin.routes.js](../server/src/routes/admin.routes.js) | Role-gated view, no hosted private records | Verify coordinator access |
| R180 | W p.5 | Quote, advance, making, ready and delivered lifecycle | PARTIALLY COMPLETE | [CustomRequestsPage.jsx](../admin/src/pages/CustomRequestsPage.jsx) · [AccountPage.jsx](../client/src/pages/customer/AccountPage.jsx) | Editable fields and customer status, exact transitions unverified | Agree state mapping and permitted transitions |
| R181 | W p.5 | Quote response time, sketch and price | BLOCKED BY COLLEGE APPROVAL | [CustomOrderPage.jsx](../client/src/pages/customer/CustomOrderPage.jsx) | No approved working-day commitment | Obtain SLA and communicate |
| R182 | W p.5 | Coordinator notification | PENDING IMPLEMENTATION | [CustomOrderPage.jsx](../client/src/pages/customer/CustomOrderPage.jsx) · [CustomRequestsPage.jsx](../admin/src/pages/CustomRequestsPage.jsx) | No n8n routing established | Approve destination and deduplication |
| R183 | W p.5 | Customer acknowledgement | PENDING IMPLEMENTATION | [CustomOrderPage.jsx](../client/src/pages/customer/CustomOrderPage.jsx) | No automated acknowledgement evidence | Test delivery, retry and failure notice |
| R184 | W p.5 | Progress photos and fulfilment handoff | PENDING IMPLEMENTATION | [CustomRequestsPage.jsx](../admin/src/pages/CustomRequestsPage.jsx) | Reference photo is customer input only | Design private updates and pickup process |
| R185 | W p.5 | Custom advance by UPI | DEFERRED TO LATER PHASE | [CustomRequestsPage.jsx](../admin/src/pages/CustomRequestsPage.jsx) · [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) | Excluded from COD-only Phase 1 | Revisit only with separate institutional authorization |
| R186 | F p.3 / W p.8 | Dedicated maker page and campus context | COMPLETE AND VERIFIED | [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) | /makers tested, campus image on home introduction | Maintain direct route |
| R187 | F p.6 / W p.8 | Written consent per maker | BLOCKED BY COLLEGE APPROVAL | [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) · [public.routes.js](../server/src/routes/public.routes.js) | UI checks approved and consentGiven, signed forms unverified | Department retains consent and withdrawal procedure |
| R188 | F p.6 / W p.8 | Portrait, name, department, year and short story | BLOCKED BY COLLEGE APPROVAL | [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) | Conditional profile, no confirmed profiles or displayed year | Collect year, two to three lines and rights |
| R189 | F p.6 / W p.8 | View a maker’s products | PARTIALLY COMPLETE | [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) | Direct linked products, no dedicated shop filter | Verify mappings and add maker filter |
| R190 | W p.8 | Archive graduated batches without deletion | PARTIALLY COMPLETE | [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) · [admin.routes.js](../server/src/routes/admin.routes.js) | Archived status filtered, no batch workflow evidence | Implement reversible batch archival |

### Administration and data model

| ID | Source | Requirement | Classification | Relevant file(s) | Evidence | Remaining action |
|---|---|---|---|---|---|---|
| R191 | W p.1,9 | Admin login and active Supabase identity | IMPLEMENTED BUT NOT VERIFIED | [LoginPage.jsx](../admin/src/pages/LoginPage.jsx) · [authenticate.js](../server/src/middleware/authenticate.js) | Bearer validation and admin profile lookup. Browser auth mocked | Test actual inactive, missing and revoked identities |
| R192 | W p.9 | Role-filtered menu and protected endpoints | IMPLEMENTED BUT NOT VERIFIED | [roles.js](../admin/src/config/roles.js) · [rbac.test.js](../server/tests/rbac.test.js) | Prior role tests, current browser used synthetic super admin | Test each role with direct API denials |
| R193 | W p.1 | CS super admin and user management | PARTIALLY COMPLETE | [roles.js](../server/src/config/roles.js) · [GovernancePages.jsx](../admin/src/pages/GovernancePages.jsx) | Permission declared, hosted mutation path unverified | Verify least privilege and account lifecycle |
| R194 | W p.1 | CDFT products, stock, quotes, fulfilment and bookings | PARTIALLY COMPLETE | [roles.js](../server/src/config/roles.js) · [admin.routes.js](../server/src/routes/admin.routes.js) | Roles assigned, several operations demo-dependent | Test delegated access on clone |
| R195 | W p.1 | VisCom images only | PARTIALLY COMPLETE | [roles.js](../server/src/config/roles.js) · [002_rls_policies.sql](../supabase/migrations/002_rls_policies.sql) | Additional maker and banner privileges declared | Restrict or obtain approved exception |
| R196 | W p.1 | Marketing SEO, banners, coupons, blog and analytics | PARTIALLY COMPLETE | [roles.js](../server/src/config/roles.js) · [MarketingSuitePages.jsx](../admin/src/pages/MarketingSuitePages.jsx) | Partial rights, no blog or read-only analytics proof | Review write grants and missing blog |
| R197 | W p.1 | Accounts payment, refund and revenue access | PARTIALLY COMPLETE | [roles.js](../server/src/config/roles.js) · [admin.routes.js](../server/src/routes/admin.routes.js) | Role gates exist, no proven refund lifecycle | Define reconciliation and refund audit |
| R198 | W p.1 | Hosted least privilege and RLS | BLOCKED BY SUPABASE | [002_rls_policies.sql](../supabase/migrations/002_rls_policies.sql) · [P5B1_COMPATIBILITY.md](../docs/P5B1_COMPATIBILITY.md) | Public policy scripts exist. Private grants await verification | Review anonymous, authenticated and runtime grants |
| R199 | W p.1,9 | Add and edit products | IMPLEMENTED BUT NOT VERIFIED | [ProductsPage.jsx](../admin/src/pages/ProductsPage.jsx) · [products.js](../server/src/routes/products.js) | Draft and activation paths exist, no audit writes | Test optimistic concurrency and inactive listings |
| R200 | W p.9 | Required name, category, price and type | PARTIALLY COMPLETE | [products.js](../server/src/routes/products.js) | Draft flexibility, active checks and ready default | Decide strict add versus publication rules |
| R201 | W p.9 | Three images with alt text minimum | PARTIALLY COMPLETE | [products.js](../server/src/routes/products.js) · [productPhotos.js](../server/src/store/productPhotos.js) | One photo suffices to publish | Enforce minimum and coordinate four-shot requirement |
| R202 | W p.9 | Maker, SEO title and description required | PARTIALLY COMPLETE | [products.js](../server/src/routes/products.js) · [ProductsPage.jsx](../admin/src/pages/ProductsPage.jsx) | Editable fields, incomplete publication gate | Validate all three on activation |
| R203 | W p.9 | Inventory and low-stock control | PARTIALLY COMPLETE | [ProductsPage.jsx](../admin/src/pages/ProductsPage.jsx) · [razorpay.js](../server/src/store/razorpay.js) | Catalogue editing separate from payment reservations | Reconcile stock transactionally |
| R204 | W p.9 | Category management | IMPLEMENTED BUT NOT VERIFIED | [admin.routes.js](../server/src/routes/admin.routes.js) | Role checks and reference data handlers | Test add, rename, dependencies and archive |
| R205 | W p.9 | Monthly revenue, orders, pending custom requests and upcoming bookings | PARTIALLY COMPLETE | [OverviewPage.jsx](../admin/src/pages/OverviewPage.jsx) | Conditional KPIs, incomplete cloud transactions | Validate month, status and role redaction |
| R206 | W p.9 | Recent orders and quick add | PARTIALLY COMPLETE | [OverviewPage.jsx](../admin/src/pages/OverviewPage.jsx) | Recent rows supported, live order source missing | Verify shortcuts and links |
| R207 | W p.9 | Sales by category chart | PARTIALLY COMPLETE | [OverviewPage.jsx](../admin/src/pages/OverviewPage.jsx) | Uses productCount rather than sales | Aggregate verified sales by period |
| R208 | W p.9 | Low-stock alerts in dashboard | IMPLEMENTED BUT NOT VERIFIED | [OverviewPage.jsx](../admin/src/pages/OverviewPage.jsx) | Low-stock list wired | Validate threshold and empty state |
| R209 | W p.9 | Order reports | PARTIALLY COMPLETE | [admin.routes.js](../server/src/routes/admin.routes.js) · [GovernancePages.jsx](../admin/src/pages/GovernancePages.jsx) | Catalogue-mode reports return 503 | Connect PostgreSQL reporting |
| R210 | W p.9 | Accounts CSV export | PARTIALLY COMPLETE | [admin.routes.js](../server/src/routes/admin.routes.js) | Legacy route and permission checks | Verify cloud access and CSV safety |
| R211 | U §7 / W p.1 | Audit trail | PARTIALLY COMPLETE | [admin.routes.js](../server/src/routes/admin.routes.js) · [products.js](../server/src/routes/products.js) | Product audit path, transaction coverage unproven | Test actor, time, before and after values |
| R212 | W p.9 | Banner and SEO management | PARTIALLY COMPLETE | [MarketingSuitePages.jsx](../admin/src/pages/MarketingSuitePages.jsx) · [admin.routes.js](../server/src/routes/admin.routes.js) | Admin controls, several legacy handlers and static page metadata | Verify public persistence |
| R213 | W p.1 | Category hierarchy and product catalogue fields | PARTIALLY COMPLETE | [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql) · [P5B1_COMPATIBILITY.md](../docs/P5B1_COMPATIBILITY.md) | Public DDL and later patches, deployed columns unverified | Compare migrations 001 and 005–007 |
| R214 | W p.1 | Maker and product credit relationships | PARTIALLY COMPLETE | [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql) · [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) | Public roles support maker and photographer, display incomplete | Verify joins and consent |
| R215 | W p.1 | Orders, items, options and payment fields | PARTIALLY COMPLETE | [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql) · [payments.sql](../server/sql/payments.sql) | Public and private records differ | Agree one reporting and history contract |
| R216 | W p.1 | Service and custom records | PARTIALLY COMPLETE | [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql) · [cloudCustomer.js](../server/src/routes/cloudCustomer.js) | Public booking slot and customer IDs differ from private JSON | Agree mappings without destructive changes |
| R217 | W p.1 | Review identity, text, rating and approval | PARTIALLY COMPLETE | [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql) · [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Schema and display gates, verified-purchase provenance unresolved | Limit output to genuine moderated records |

### Visual design, accessibility, performance and measurement

| ID | Source | Requirement | Classification | Relevant file(s) | Evidence | Remaining action |
|---|---|---|---|---|---|---|
| R218 | F p.4,7 | Navy, red, marigold, cream and charcoal palette | BLOCKED BY COLLEGE APPROVAL | [brand.css](../brand.css) | Current maroon identity preserved | College must decide palette before redesign |
| R219 | F p.4 | White-on-navy or red, charcoal-on-light, protected logo | BLOCKED BY COLLEGE APPROVAL | [brand.css](../brand.css) · [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Different backgrounds, existing logo retained | Approve contrast pairs and logo treatment |
| R220 | F p.4 | Playfair Display and Inter on pages and dialogs | BLOCKED BY COLLEGE APPROVAL | [brand.css](../brand.css) · [bazaar.css](../client/src/pages/customer/bazaar.css) | Cormorant Garamond, Inter and Georgia in current sources | Approve typography exception or change |
| R221 | F p.4 | 48/32px headline, 32/26px sections and 16px body | BLOCKED BY COLLEGE APPROVAL | [bazaar.css](../client/src/pages/customer/bazaar.css) · [CampusHero.jsx](../client/src/pages/customer/CampusHero.jsx) | Measured hero and section sizes differ. Body varies | Confirm responsive scale |
| R222 | F p.4 | Red primary and white navy-outline secondary CTAs | BLOCKED BY COLLEGE APPROVAL | [brand.css](../brand.css) · [bazaar.css](../client/src/pages/customer/bazaar.css) | Existing brand styles deliberately retained | Obtain decision |
| R223 | F p.4,7 | All controls at least 44px | PARTIALLY COMPLETE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) · [Creation.jsx](../client/src/pages/customer/Creation.jsx) | First card CTA 44px, home sample includes 34px button | Inventory small controls and enlarge hit areas |
| R224 | F p.7 / U §8 | Readable text and colour contrast | PARTIALLY COMPLETE | [LoginPage.jsx](../admin/src/pages/LoginPage.jsx) | P5E.2 confirmed admin login contrast at 390 and 1440 | Fix and rescan all states |
| R225 | U §8 | Keyboard navigation | PARTIALLY COMPLETE | [OrdersPage.jsx](../admin/src/pages/OrdersPage.jsx) · [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | Order region now focusable, ArrowRight scrolled 40px at 390 | Enable keyboard scrolling and check focus return |
| R226 | U §8 | Accessible forms and errors | PARTIALLY COMPLETE | [BookingsPage.jsx](../admin/src/pages/BookingsPage.jsx) · [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | Customer labels present, admin booking date lacks label | Associate label and test with screen reader |
| R227 | W p.1 | Editable titles and descriptions per page | PARTIALLY COMPLETE | [index.html](../client/index.html) · [ProductsPage.jsx](../admin/src/pages/ProductsPage.jsx) | Nine distinct private titles and descriptions tested. Public routes still share metadata | Render route-specific tags and inspect HTML |
| R228 | W p.1 | Clean product and category URLs | PARTIALLY COMPLETE | [App.jsx](../client/src/App.jsx) · [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Readable /product/:slug rather than nested example | Agree canonical URL and redirects |
| R229 | W p.1 | Single H1 per page | PARTIALLY COMPLETE | [App.jsx](../client/src/App.jsx) · [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Home, detail and extra pages sampled, shared headings may be generic | Audit route-specific heading semantics |
| R230 | W p.1 | Product structured data | PENDING IMPLEMENTATION | [index.html](../client/index.html) · [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | No JSON-LD found | Generate truthful current offers only |
| R231 | W p.1 | Breadcrumb structured data | PENDING IMPLEMENTATION | [index.html](../client/index.html) · [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) | Visual breadcrumbs only | Add validated schema |
| R232 | W p.1 | LocalBusiness structured data | PENDING IMPLEMENTATION | [index.html](../client/index.html) | No markup identified | Confirm institution identity first |
| R233 | W p.1 | sitemap.xml | PARTIALLY COMPLETE | [client/vite.config.js](../client/vite.config.js) | Generated eight public paths with a synthetic production origin | Confirm approved origin and verified public products |
| R234 | W p.1 | robots.txt | PARTIALLY COMPLETE | [client/vite.config.js](../client/vite.config.js) | Both builds emit crawl policy. Admin and previews include noindex | Verify hosted response and private route headers |
| R235 | W p.1 | Open Graph images and metadata | PENDING IMPLEMENTATION | [index.html](../client/index.html) | No storefront OG declarations | Use approved social assets |
| R236 | W p.1 | Required alt text and meaningful output | PARTIALLY COMPLETE | [admin.schemas.js](../server/src/routes/admin.schemas.js) · [SmartImage.jsx](../client/src/components/common/SmartImage.jsx) | Schema validates alt, image components often use product name | Check every upload and gallery alternative |
| R237 | W p.1 | Optimized WebP, thumbnails and lazy loading | IMPLEMENTED BUT NOT VERIFIED | [productPhotos.js](../server/src/store/productPhotos.js) · [catalogue-verification.md](../docs/catalogue-verification.md) | Prior hashes and local image loading, no hosted waterfall | Check responsive sizes, caching and hero priority |
| R238 | W p.1 | Mobile LCP under 2.5 seconds | PARTIALLY COMPLETE | [index.html](../client/index.html) · [CampusHero.jsx](../client/src/pages/customer/CampusHero.jsx) | Earlier 2588ms sample. See P5E.2 controlled local medians below | Measure hosted cold mobile p75 |
| R239 | W p.1 | GA4 via Tag Manager | PENDING IMPLEMENTATION | [index.html](../client/index.html) | No active integration found | Approve analytics consent and container |
| R240 | W p.1 | Meta Pixel | PENDING IMPLEMENTATION | [index.html](../client/index.html) | No active pixel found | Obtain privacy approval |
| R241 | W p.1,4 | whatsapp_click | PENDING IMPLEMENTATION | [ProductDetailPage.jsx](../client/src/pages/customer/ProductDetailPage.jsx) · [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) | No event found | Track once after consent without message contents |
| R242 | W p.1,7 | add_to_cart, begin_checkout, add_shipping_info and purchase | DEFERRED TO LATER PHASE | [Creation.jsx](../client/src/pages/customer/Creation.jsx) · [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) | No event pipeline found | Phase 2 map steps and deduplicate purchases |
| R243 | W p.1 | booking_submit | PENDING IMPLEMENTATION | [ServicesPage.jsx](../client/src/pages/customer/ServicesPage.jsx) | No event found | Emit after accepted booking only |
| R244 | F p.7 / W p.10 | Mobile-first and laptop layouts | PARTIALLY COMPLETE | [App.jsx](../client/src/App.jsx) | Eight browser widths, no physical-device proof | Complete real Android, iPhone and laptop tests |
| R245 | W p.1 | Automated low-stock notifications | DEFERRED TO LATER PHASE | [OverviewPage.jsx](../admin/src/pages/OverviewPage.jsx) | Dashboard only | Phase 2 define threshold and n8n delivery |
| R246 | W p.1 | Heritage Art SPAA | DEFERRED TO LATER PHASE | [HomePage.jsx](../client/src/pages/customer/HomePage.jsx) | No launch category expected | Phase 3 approve taxonomy |
| R247 | W p.1 | More selling departments | DEFERRED TO LATER PHASE | [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) | Current maker narrative only | Phase 3 define seller permissions |
| R248 | W p.1 | Corporate gifting enquiries | DEFERRED TO LATER PHASE | [CustomOrderPage.jsx](../client/src/pages/customer/CustomOrderPage.jsx) | No dedicated workflow | Phase 3 plan bulk quote path |
| R249 | W p.1 | Alumni sellers | DEFERRED TO LATER PHASE | [MakersPage.jsx](../client/src/pages/customer/MakersPage.jsx) | No onboarding model | Phase 3 define alumni lifecycle |
| R250 | P5D.3 decision vs P p.1 and W p.7 | Delivery only with COD | BLOCKED BY COLLEGE APPROVAL | [CartCheckoutPage.jsx](../client/src/pages/customer/CartCheckoutPage.jsx) · [Contract](vercel-readiness.md) | Preview only, no collection or order submission | Approve deviation and verify persistent orders and staff reconciliation |

## Launch decision and prioritized correction plan

### P0 · Before any customer transaction

1. **College and Director.** Approve the January versus December milestone, guest checkout and account policy, existing visual identity or requested changes, designated WhatsApp number and staffed hours, COD exception, cash reconciliation and dispute/refund process. Approve removal of pickup, service areas, fees, deadlines, contact permissions, privacy, terms and service exam restrictions. Keep general college contact details separate from order channels.
2. **Developer 2 · database.** Reconcile the existing 17 public tables with the missing 14 private tables. Preserve public products, media and admin identity. Review backup/restore evidence and an additive migration in isolation. Verify restricted role grants, TLS, private schema permissions, session ownership and stock/price integrity. Never substitute SQLite for production PostgreSQL. The cart reads catalogue stock while payment reservations use separate inventory. Agree one source before accepting orders.
3. **Developer 2 · Storage.** Reconcile private custom-references with the handler's required design-references. Verify no browser grants or public object paths, role and owner checks, multiple-photo policy, safe WebP processing, deletion, cleanup and independent object restore. Public product-media is unsuitable for private design references.
4. **Developer 1 · independent scope.** Keep COD preview and WhatsApp draft read-only pending verified persistence and approval. Defer online payments. Test missing config, stale estimates, limited stock, receipt errors and retry. Preserve the six startup safeguards. Verify Vercel API rewrites, cookies and Render readiness on an approved candidate only. P5B and P5C remain deferred. No undocumented P5C scope is assumed.
5. **Coordinated engineering.** A real Phase 1 order needs server repricing, a durable reference and line snapshot, safe retry, a staff queue and authorized settlement. Opening a chat or submitting a screenshot must never change paid status. D2 leads cloud history and role-scoped API work. D1 leads reviewed UI work where assigned. Resolve preview-only service routing, demo-only custom eligibility and legacy SQLite design writes. Confirm booking, custom-request and order IDs appear for the correct customer and responsible staff member after restart.
6. **Release owner.** Confirm the actual release revision contains the approved fixes. The Render blueprint targets college-feedback. Test direct refresh, approved origins, credential forwarding, readiness failure, negative role tests, hosted media, rollback and support escalation. Keep the existing demo separate. Require written release approval. No real activation is part of this audit.

### P1 · Before public promotion

- **CDFT and VisCom** supply the four-view photo register, maker and photographer credits with signed permission, all four service examples, starting prices, durations, lead times and stock sign-off. BBA DM and faculty approve policy, FAQ, social, campaign, service and product copy.
- **Coordinated UI and accessibility** fix the three admin findings, missing shop recovery link, header search, small controls, navigation and brand discrepancies after review. Follow [file ownership](TEAM_FILE_OWNERSHIP.md). Read-only references and protected designs need explicit reassignment before any correction. No file is reassigned by this report.
- **CS and marketing** address canonical URLs, unique metadata, structured data, sitemap, robots, social previews and consent-aware instrumentation. Test Android Chrome, iPhone Safari and laptop keyboard journeys including all footer and external links. Record page, action, actual outcome, expected outcome and device for each failure. Measure hosted mobile performance before acceptance.

### Phase 2 and Phase 3

**Phase 2, February–April 2027.** Complete full cart checkout, approved online gateway methods, verified webhooks, order updates, reconciled stock, coupons, moderated reviews, event measurement and sales ranking. Existing simulations do not authorize live use. The fix guide independently requires cart controls and WhatsApp at Phase 1. Password recovery and persistent accounts remain project requirements pending the guest decision.

**Phase 3, June 2027 onward.** Plan SPAA Heritage Art, additional selling departments, corporate gifting enquiries and alumni onboarding. Do not charge these expansion items against Phase 1 readiness.

## Remaining time estimate

Planning ranges in engineering hours, assuming access to an isolated hosted rehearsal environment, two coordinated developers and prompt decisions. No hosted timetable is guaranteed.

| Workstream | Effort | Dependency |
|---|---:|---|
| Private database, mapping, access and recovery rehearsal | 6–12 h | D2, approved clone and import mapping |
| Durable manual order, handoff, settlement and tracking | 10–18 h | Guest decision, approved payee and order contract |
| Real service and custom flows, private media and receipts | 8–16 h | Staff availability, Storage isolation and messaging approval |
| Content integration, policy UI, navigation and accessibility | 6–12 h | Approved assets, permissions and ownership |
| Hosting verification, negative tests, device checks and rollback sign-off | 4–8 h | Integrated candidate and real devices |
| **Phase 1 core engineering** | **34–66 h** | Excludes photography, consent, procurement, approvals and later phases |

Allow another 8–16 engineering hours for full SEO, tracking and performance work if required before promotion. Photography and third-party approvals have no verified delivery date. Parallel effort can shorten elapsed time, but safe full launch by 09:00 IST on 30 December is unsupported. The defensible milestone is a non-transactional review.

## P5E.2 · Local verification after delivery-only publication

Baseline `d97adea985a5f64d541ed01d8a9cddc7a4251181` was verified on origin/feature/payments-recovery. This follow-up is local. Historical P5E evidence above remains dated to its original run.

### Browser evidence

- Edge with intercepted network, synthetic account, catalogue, session and administrator responses, local image files and no external fonts. Eleven routes at each of 360, 390, 430, 768, 1024, 1280, 1440 and 1920 by 900. All 88 checks rendered content at the requested path without document-level overflow or missing img alt attributes. No physical-device or screen-reader claim. The initial account mock omitted history arrays. Repeated all widths with orders, bookings and customRequests arrays.
- axe-core WCAG 2.0 and 2.1 A/AA at 390 and 1440, eleven routes each. With catalogue photographs, remaining findings were login contrast and missing date label at both sizes. With missing photographs, the fallback link text also mismatched accessible names in home, shop, product and services views. Coordinate CardGallery.jsx and SmartImage.jsx to align visible fallback text with the accessible name. Verify genuine photo descriptions manually.
- OrdersPage.jsx now provides a labelled scroll region, caption, per-order status labels, view and close names. At 390 the focused region showed a 2px outline and ArrowRight moved it 40px. The order scroll violation cleared. Developer 2 must associate an explicit Blocked date label with the input at BookingsPage.jsx:223. The read-only LoginPage.jsx:73 needs an approved darker brand foreground for Administration Portal and a measured contrast retest.
- Nine private and auth screens had distinct titles and descriptions and rendered noindex, nofollow. Local synthetic production configuration emitted only the eight static public sitemap entries. Previews emitted no sitemap. Unknown path displayed the recovery page with a generic title and a soft 404. Coordinate App.jsx, public views and hosting for canonical, Open Graph, verified product data, public titles, tracking privacy and real 404 responses. See [hosting checks](vercel-readiness.md).

### Homepage performance

The historical 2588ms observation lacks a resource trace. It cannot be attributed conclusively. In the new baseline the LCP element was the CSS background of the hero section. On direct home visits an early hint now selects the same portrait WebP as CampusHero.css. A first experiment before the viewport declaration loaded both images on mobile. Moving the hint after viewport configuration yielded one matching background request per run. No hint fired on the nine private routes. No photography, layout or slideshow implementation changed.

| Width | Baseline LCP ms | Revised LCP ms | Median before → after | Median background request start ms |
|---|---|---|---|---|
| 360 | 304, 348, 288 | 300, 336, 288 | 304 → 300 | 147 → 63 |
| 390 | 304, 1336, 364 | 228, 316, 300 | 364 → 300 | 166 → 62 |
| 1440 | 496, 580, 392 | 372, 276, 360 | 496 → 360 | 154 → 77 |

One warm-up followed by three paired fresh contexts per width, alternating build order. Same local fixtures, Edge, 900px height, unthrottled browser and PerformanceObserver, sampled one second after the background appeared as LCP. These early medians are sensitive to machine load, especially at 390. Do not infer production p75 or a meaningful 360 improvement. Retest cold on hosted mobile with approved assets. Further slideshow rendering changes require ownership coordination.

### Regression stability and handoff

The P5D.2 health assertion saw a null child exit status. The shared health.test.js checks fourteen invalid configurations with synchronous child launches, a five-second per-process limit and a sixty-second test limit. Null means no normal numeric exit was observed. The assertion discards the spawn error and signal, so it cannot distinguish a timeout from another launch failure. Capture sanitized error code, signal and elapsed time per case during the next failure. Do not print environment values. Developer 2's cloudAdmin.test.js initializes PGlite, applies the isolated schema and exercises the API within the default 30-second test limit.

P5D.3 saw 97/100 while builds and tests overlapped, with failures in cloudAdmin, payments and photos. The same suite passed 100/100 alone in 66.46 seconds. A subsequent P5E.2 sequential run passed 100/100 with default deadlines. Cloud admin took 3.06s, the whole invalid-input loop 5.28s, HTTP payment simulation 2.43s and private photos 3.83s. Load-sensitive timing is plausible. The original failures lack enough diagnostics to prove a common cause. Keep test and build jobs separate and instrument fixture readiness before changing any timeout. No backend, test or startup safeguards changed.

Both local production builds and two storefront tests passed. No live gateway, email, hosted database, persistent submission, deployment or physical device was used. Continue to require delivery-only COD, pending fee handling and staff cash verification. Review pickup wording in the public information, product and tracking views outside the D1 edit list. The dormant test checkout now describes only a test subtotal.

The normal two-worker configuration also passed 100/100 with no competing builds. The cloud admin case took 2.88s and the invalid-input loop took 5.88s. Worker count alone did not reproduce the issue. The final preview and synthetic production checks each found a single noindex directive on checkout after deduplicating the preview tag.

## Original P5E Git status before P5D.2

- Branch `feature/payments-recovery`, HEAD `bfa19f8c9d625c6fa78dab12b35b24156cf8bf05`.
- Existing unstaged `docs/release.md` preserved. Git-normalized blob `b3de271972dec958669491a7cb98368ceb1ff59d` unchanged.
- New untracked `docs/P5E_COLLEGE_REQUIREMENTS_AUDIT.md` only. No application edits, migrations, hosted connections, stage, commit, push, merge or deployment.
