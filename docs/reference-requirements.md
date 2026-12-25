# Authoritative Requirements Extracted from Proposal + Wireframe

## Status and method

- Source of truth: `docs/reference-assets/MRCAS_Bazaar_Proposal.pdf` and `docs/reference-assets/MRCAS_Bazaar_Website_Wireframe.pdf` (authoritative, in project).
- Extraction method: local PDF content-stream decoding with font/ToUnicode mapping, preserving page order and text coordinates. This recovered the readable proposal body and all 10 wireframe pages. Page screenshots are not viewable to this assistant model, so visual confirmation of pixel-level styling is limited; no styling, branding, or content was invented beyond the extracted text and its page coordinates.
- Authority order remains: proposal > wireframe > product descriptions > existing code > REA/reference observations > engineering judgement.
- Placeholders shown in the wireframe (`[PRICE]`, `[N days]`, `[Student name]`, `[BAZAAR NUMBER]`, etc.) are intentional document placeholders and are recorded as open inputs, not implemented values.

## 1. Proposal requirements (one-page proposal)

### 1.1 Business idea
- MRCAS Bazaar is the college's own website for selling handmade products and services created by students.
- It is run by four departments together as a live project so students learn by doing real work with real customers.
- Student creators are from the Department of Costume Designing & Fashion Technology (CDFT).

### 1.2 Department responsibilities
| Department | Responsibility |
|---|---|
| Costume Designing & Fashion Technology (CDFT) | Make the products, check quality, deliver the services |
| Visual Communication | Product photography and videos |
| Computer Science | Build and maintain the website |
| BBA Digital Marketing | SEO, social media, digital marketing and customer enquiries |

### 1.3 Product/service taxonomy
| Category | Items listed in proposal |
|---|---|
| Home Décor | Chenille flowers, wall hangers, glass painting, embossed painting, string art, canvas painting, mandala art, jute wall hangers and clocks, jute table runners and place mats, hand-painted wall décor, crochet bags and pouches |
| Accessories | Hair clips, bows and scrunchies, chenille headbands, kundan hair clips, customised bead and charm bracelets, silk thread and kundan bangles, invisible neck chains, saree brooches |
| Others | Mobile charms, custom embroidery on kerchiefs and T-shirts, hand-painted and hand-embroidered sarees, brooch work on blouses, T-shirt printing, key chains (chenille, clay, crochet) |
| Services | Mehandi, nail art, hair-do, saree pre-pleating |

### 1.4 Benefits to MRCAS
- A strong, visible example of hands-on learning for parents and new admissions.
- Clear evidence of experiential learning and cross-department projects for NAAC.
- Students earn from what they make, building confidence and entrepreneurship.
- Students gain real work experience and a portfolio before graduation.

### 1.5 Timeline / phases
| When | What happens |
|---|---|
| November 2026 | Approval, faculty coordinators named, product photo shoot begins |
| December 2026 | Website built, social media pages set up |
| January 2027 | Launch with a Pongal campaign: orders through WhatsApp and UPI |
| Feb–Apr 2027 | Add online payment and full checkout on the website |

**Interpretation constraint:** the wireframe labels the January launch as Phase 1 (WhatsApp + UPI QR/manual confirmation) and Feb–Apr as Phase 2 (payment gateway + full checkout). This is the approved sequencing; no real payment integration is implemented in Phase 2 of this engineering plan.

## 2. Wireframe: developer brief and site map (page 00)

### 2.1 Build phases / MVP
- **Phase 1 (MVP, January 2027, Pongal):** React/Node (server-rendered pages optional), mobile-first, ready-made catalogue, categories, cart, custom orders, service bookings, WhatsApp + UPI QR, manual confirmation.
- **Phase 2 (Feb–Apr 2027):** payment gateway, customer accounts and order status tracking, discount/coupon engine, WhatsApp catalogue browsing + live ordering/admin confirmation, reviews, analytics.
- **Phase 3 (June 2027):** CDN hosting, custom domain, HTTPS, mature analytics, WhatsApp catalog integration, newsletter.

### 2.2 Suggested tech stack in wireframe
- Frontend: React/Next, Tailwind, mobile-first.
- Backend: Node/Express or Supabase Postgres.
- Storage/media: Supabase Storage (private bucket for custom references).
- Payments: UPI QR, manual confirmation, later gateway.
- Security: RLS policies, admin roles, no card data stored; verify gateway webhook signatures server-side.

### 2.3 Data model named in wireframe
- `categories(id, name, slug, parent_id, image, sort)`
- `products(id, category_id, name, slug, description, price, type [ready|custom|service], stock, lead_time_days, colours[], sizes[], images[], seo_title, meta_description, status)`
- `makers(id, name, department, year, bio, photo, consent_given)`
- `product_credits(product_id, maker_id, role [made_by|photographed_by])`
- `orders(id, customer_name, phone, email, address, pickup_on_campus, total, payment_status, order_status, created_at)`
- `order_items(order_id, product_id, qty, price, options)`
- `custom_requests(id, product_id, details, reference_files[], quote, status)`
- `service_bookings(id, service_id, date, time_slot, venue, people_count, advance_paid, status)`
- `reviews(product_id, name, rating, text, approved)`

### 2.4 RBAC / RLS intent
- Admin roles listed: Super admin, CDFT faculty/students, Visual Communication, Computer Science, BBA Digital Marketing, Accounts.
- Read-only public data; authenticated maker writes; faculty/admin approves reviews and other sensitive records; department-scoped visibility for makers/faculty; BBA manages banners and site content; Accounts sees orders/revenue exports.
- RLS: public read, authenticated maker writes, faculty/admin review approval, department-scoped maker/faculty visibility, no direct client access to private reference bucket.
- Design rule in wireframe: no feature that depends on client-side trust for price, payment status, or role.

### 2.5 SEO / analytics named
- Per-page SEO title and meta description.
- Image `alt` text required.
- Google Analytics 4 events: `add_to_cart`, `begin_checkout`, `purchase`, `whatsapp_click`, `custom_request`, `service_booking`.

### 2.6 Design tokens / content rules in brief
- Header colours described as deep navy/blue with warm coral accents.
- Text rule: deep navy for body, coral for price/CTA, muted grey for supporting text.
- BBA Digital Marketing writes SEO copy: long product descriptions 150–300 words; short PDP description 2–3 lines covering material, finish and occasion.

## 3. Wireframe page inventory and layouts

### 3.1 Page 01 — Home
Layout top-to-bottom:
1. Announcement strip: "Free campus pickup · Pongal gifts live now".
2. Header: MRCAS Bazaar wordmark, search, cart count, category nav (`Home Décor`, `Accessories`, `Others`, `Services`, `Meet the makers`).
3. Hero: campus/student-made product photo, copy "For the students of MRCAS, Madurai", "Handmade gifts, student-designed", subcopy about student creators from MRCAS, CTA "Shop now".
4. Category tiles / "Shop by category" with the four taxonomy categories.
5. Bestsellers product grid with cards showing maker/department, price, "Customisable" badge where relevant, image, name.
6. "How it works": 1. Choose, 2. Order, 3. Receive — pickup on campus, custom orders via WhatsApp, UPI/cash/collection.
7. "Meet the makers" preview with student name/department and "Read their story".
8. Approved review cards (approval flag required).
9. Footer columns: MRCAS Bazaar, Help, Policies, Follow; contact/address (`Thiruparamakudi, 625005`, Madurai); FAQ/privacy/refund/terms; social links (Instagram, Facebook, YouTube).

### 3.2 Page 02 — Shop / Category listing
Layout:
- Breadcrumb: `Home / Shop / Home Décor`.
- Category title and short intro.
- Header/nav/cart as home.
- Toolbar: product count, sort (`Newest` shown), filter button.
- Filter panel: subcategory, price, type (ready/customisable), maker.
- Grid of product cards: image, name, "Customisable"/"Ready to ship" badge, maker/department, price.
- Pagination (1, 2, 3 shown).
- Dev notes: empty state for a category, preserve filter values in URL (`?cat=&sort=&type=&maker=`), page size ~12, out-of-stock "Made to order" instead of hidden.

### 3.3 Page 03 — Product detail
Layout:
- Breadcrumb: `Home / Accessories / Bangles / Kundan Bangles`.
- Header/nav/cart.
- Two-column PDP: main image (zoom hover, swipe on mobile) + video; title `Kundan Bangles`; rating/reviews; price; short description (2–3 lines: material, finish, occasion); size options (2.4, 2.6, 2.8); colour; quantity stepper; personalisation note (optional); maker credit (`Made by [Student name], B.Sc. CDFT, [Year]`); photographer credit (`B.Sc. Visual Communication`); custom-piece request link.
- CTAs: Phase 1 `Order on WhatsApp`; Phase 2 `Add to cart` swaps primary CTA.
- Tabs/sections: Details, Care, Shipping & returns, Reviews.
- "You may also like".
- Dev notes: WhatsApp deep link `wa.me/[BAZAAR NUMBER]?text=` with prefilled product name, size, colour, qty, URL; GA4 `whatsapp_click`; long description 150–300 words written by BBA DM; image alt text required.

### 3.4 Page 04 — Custom order request
Layout:
- Header/nav.
- Title "Request a custom piece".
- "How custom orders work" 1–5: send request; sketch and price by WhatsApp in `[N]` working days; advance payment by UPI; students make it with progress photos; pickup on campus or we deliver.
- Form fields: "What would you like?" (example hand-painted saree); "Describe your idea" (colours, motif, name/text, size, occasion); reference images (JPG/PNG, up to 5 files, 5 MB each); quantity and needed-by date; name; WhatsApp number; consent checkbox "I agree to be contacted on WhatsApp about this request"; "Send request".
- Dev notes: save to `custom_requests` with status `new → quoted → advance_paid → in_making → ready → delivered`; uploads go to private Supabase Storage bucket; notify CDFT coordinator on WhatsApp with acknowledgement to customer.

### 3.5 Page 05 — Book a service
Layout:
- Header/nav.
- Title "Book a service"; intro: services for weddings, receptions, college events and festivals, on campus or at your venue in Madurai.
- Service cards: Mehandi, Nail art, Hair-do, Saree pre-pleating, each with "From [PRICE] per person", gallery of past work, "Book now".
- Booking panel: "Booking details · Mehandi"; good-to-know copy; event date, time slot (`Morning` shown), where (`At MRCAS campus` / venue address/notes), number of people, design style (bridal/simple, saree count for pre-pleating), name, WhatsApp number, "Request booking".
- Dev notes: save to `service_bookings`; admin sets blocked dates (exams, holidays) so the date picker greys them out; services are not offered during university exam weeks; confirmation on WhatsApp after checking availability; send a reminder one day before.

### 3.6 Page 06 — Cart & checkout
Layout:
- Progress: `1 Cart › 2 Details › 3 Payment`.
- Left: "Your details" (full name, mobile/WhatsApp, email, PIN code), address with two delivery choices: "Deliver to my address · [SHIPPING FEE]" and "Pickup at MRCAS campus · Free"; coupon code + Apply.
- Right: "Order summary" with line items (examples: Kundan Bangles, size 2.4, Maroon, qty 1; Crochet Key Chain, qty 2), subtotal, delivery, total, consent text "By placing the order you agree to the shipping, returns and privacy policies", "Place order".
- Payment section: Phase 1 "Order confirmation shows the college UPI QR and order ID. Customer pays and sends banking screenshot on WhatsApp; admin marks paid automatically" (wording as extracted; screenshot/manual verification workflow). Phase 2 "Payment gateway pop-up: UPI, cards, net banking. Webhook marks the order paid." Guest checkout only in Phase 1 (no customer accounts).
- Dev notes: Order ID format `M-BYYM-M0001`; GA4 `begin_checkout`, `add_shipping_info`, `purchase`; never store card details; verify gateway webhook signatures server-side.

### 3.7 Page 07 — Meet the makers / About
Layout:
- Header/nav.
- Intro: "MRCAS Bazaar is a student enterprise of Manikam Ramaswami College of Arts and Science, Madurai. Four departments work together so that every product is made, photographed, sold and shipped by students. Made by students. Run by students."
- Department strips: Costume Designing & Fashion Technology ("We make"), Visual Communication ("We photograph"), Computer Science ("We build"), BBA Digital Marketing ("We tell the story").
- Maker grid: `[Student name]` + course/department; "View their work" per maker.
- Dev notes: maker appears only when `consent_given = true` (written consent collected by department); clicking maker filters shop to their products; each maker batch archived, not deleted, at graduation.

### 3.8 Page 08 — Admin dashboard
Layout:
- Title "Bazaar Admin"; "This month"; primary action "Add product".
- KPI cards: Orders, Revenue, Pending custom requests, Upcoming bookings.
- Sidebar/menu modules: Overview, Orders, Products & stock, Categories, Coupons, Banners & SEO, Makers, Custom requests, Service bookings, Reviews, Reports, Users & roles.
- Recent orders table columns: Order ID, Customer, Items, Total, Payment status; examples show statuses `Paid (UPI) | Delivered`, `Paid (UPI) | Ready for pick-up`, `Paid (UPI) | Packed`, `Pending | New`.
- Reports section: Low stock, Sales by category, bar chart.
- Dev notes: menu items shown per role; add-product form must require category, name, price, type, at least 3 images with alt text, maker credit, SEO title and meta description; export orders to CSV for Accounts.

### 3.9 Page 09 — Mobile home (390 px)
Layout:
- Announcement strip, logo + search, sticky WhatsApp button bottom-right, menu opens as full-screen drawer.
- Hero: "Handmade by MRCAS students", "Shop now".
- Category shortcuts; "Bestsellers" two-column product grid with price and maker credit; "Book a service" CTA; "Mehandi, nail art, hair-do and saree pre-pleating for your event".
- Dev notes: mobile-first because traffic comes from Instagram; sticky WhatsApp button.

### 3.10 Page 00 site map (page inventory)
Header row: `MRCAS Bazaar` / `/CS` / `Home`.
Site map paths extracted: Home; `/shop` category; PDP; custom order; service booking; cart & checkout; meet the makers / about; track order or pickup; contact; FAQ/policies/privacy/refunds/terms; admin dashboard; login (Bazaar admin).

## 4. Business workflows to preserve

1. **Browse/discover:** home → category or bestseller → shop/category listing (URL-preserving filters/sort) → PDP.
2. **Ready-made purchase (Phase 1):** PDP → WhatsApp order or cart → checkout details/address/coupon → place order → UPI QR + order ID → customer pays and sends screenshot via WhatsApp → admin marks paid → packing/delivery/pickup.
3. **Ready-made purchase (Phase 2):** cart → checkout → gateway (UPI/cards/net banking) → signed webhook marks order paid → fulfilment. No card data stored.
4. **Custom order:** request form → CDFT coordinator quote on WhatsApp → advance UPI payment → make with progress photos → ready → pickup/delivery; status lifecycle `new → quoted → advance_paid → in_making → ready → delivered`; private reference-image upload.
5. **Service booking:** service catalogue → booking form with date/slot/people/style/venue → admin blocks exam/holiday dates → WhatsApp confirmation after checking availability → reminder one day before.
6. **Maker/consent:** only `consent_given = true` makers are public; maker click filters shop; graduated makers archived rather than deleted.
7. **Reviews:** customer submits review → admin/faculty approves → approved reviews appear on PDP/home.
8. **Admin operations:** role-scoped menu; products require category/name/price/type/≥3 images with alt text/maker credit/SEO; orders exportable to CSV for Accounts; reports for low stock and sales by category.

## 5. Open inputs / ambiguities (do not invent)
- Official logo/icon pack and exact wordmark treatment are still unconfirmed.
- Exact prices, shipping fee, lead times, `[N]` working days, `[BAZAAR NUMBER]`, and physical address detail beyond "Thiruparamakudi, 625005 / Madurai" are placeholders.
- Exact department/faculty role identities and permissions beyond the role names listed in the wireframe are not specified.
- Payment gateway provider and credentials are not specified; only generic gateway/webhook requirements are documented.
- "Admin marks paid automatically" in the cart wireframe is internally ambiguous with manual screenshot verification; treat as admin-controlled confirmation until an official signed-webhook flow is supplied.
- No production deployment, no real payment transaction, and no DB migration changes are authorized by these requirements alone.
