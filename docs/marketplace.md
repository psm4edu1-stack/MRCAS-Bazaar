# Interactive marketplace demo

Use Node 24 with bundled SQLite. Run commands from the repository root. For a fresh checkout install the three locked dependency sets.

```powershell
npm.cmd --prefix server ci
npm.cmd --prefix client ci
npm.cmd --prefix admin ci
```

## Local demonstration

1. Use the existing dedicated staging project and its existing schema. Keep SUPABASE_URL and SUPABASE_ANON_KEY (publishable key) in server/.env.staging.local. Put only SUPABASE_SERVICE_ROLE_KEY (backend secret key) in server/.env.staging-admin.local. See [publishing](publishing.md). Neither file goes into Git. No SQL Editor action, schema reset or remote seed is needed for this change.
2. Leave client VITE_API_URL empty. Build and launch the storefront.

```powershell
npm.cmd --prefix client run build
npm.cmd --prefix server run marketplace
```

3. Open http://127.0.0.1:5052/shop in the browser. Use this same origin throughout the demo. Choose Add on an in-stock product, follow Register, enter a demonstration email and a unique password of 12 to 128 characters. Verify the cart after reloading. Sign out through Account. Request appointment opens a three-step booking form. Sign in to submit a pending campus request in India time. References appear in Account. Use test information only during demonstrations.
4. For source development, run `npm.cmd --prefix client run dev` separately. Vite on 5173 proxies to 5052 if both staging admin configuration and an empty VITE_API_URL are detected and server/.env is absent. Otherwise the default proxy targets 5000. For the isolated catalogue-only preview use `npm.cmd --prefix server run staging` and `npm.cmd --prefix client run dev -- --mode readonly` instead. Port 5050 remains read-only.
5. To manage the staging catalogue, restart any older admin API before running these commands in separate terminals.

```powershell
npm.cmd --prefix server run staging:admin
npm.cmd --prefix admin run staging
```

Use http://localhost:5175/products with an authorized Supabase administrator. Review actual stock, price, active category, image permissions and status before publishing. See [document review](publishing.md) for the private Word entries, including 1.3 held for review as three rings. Only approved public photos belong in product-media. Product and service uploads support JPEG, PNG and WebP. Catalogue saves write to the selected Supabase project. The customer page refreshes on focus and at ten-second intervals. Only active consenting makers are shown.

Under Service Bookings, a CDFT or super administrator can review pending requests. Verify service details, duration and price, then clear the demo checkbox when appropriate. Both local APIs use server/data/development.sqlite by default. A custom MARKET_DATA_DIR on the marketplace process changes that location, so use the default when sharing with the staging admin. Admin login never uses a shopper account.

## Storage and access

- PostgreSQL continues to hold products, prices, inventory, categories, sellers and media metadata. Supabase Auth and existing roles protect admin access. No RLS changes. Supabase checkout and payments remain unavailable.
- server/src/store/market.sql initializes SQLite automatically on startup. The four labeled example services are inserted once. The tables are shoppers, shopper_profiles, sessions, cart_lines, wishes, styling, unavailable_dates, appointments, design_requests and applied. Local runtime files stay outside the served directory. Customer accounts are independent of Supabase Auth. There is no email verification, password recovery or automatic synchronization between machines.
- /api/v1/customer supports register, login, logout, session, cart, quantity, wishlist and bookings. Authenticated requests derive ownership from a hashed opaque session token with a seven-day lifetime. Production uses an HttpOnly Secure cookie. Passwords use salted scrypt. All customer writes require JSON and the X-MRCAS shop header. Keep CORS origins restricted. Booking requests do not reserve inventory or guarantee a time slot.
- Keep one API instance per SQLite disk. Protect file access and arrange tested, SQLite-aware backups before collecting personal information. Never copy local demo accounts into a hosted system. Services and bookings on a hosted disk are independent of the local admin API.

## Render deployment

The root render.yaml describes a single Node web service serving the customer build and API on one HTTPS origin. Review [Render web services](https://render.com/docs/web-services), [disk pricing and limitations](https://render.com/docs/disks) and [Blueprint settings](https://render.com/docs/blueprint-spec) before provisioning.

1. Review and commit the complete application including previously untracked source dependencies and lockfiles in a private repository. Exclude secrets, private photos, database files and server/data. Connect Render to the reviewed revision. Select New Blueprint, check the paid starter plan and persistent disk, then approve only with billing authorization.
2. Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in server settings for the approved project. For a public demo use a dedicated demonstration project. The blueprint supplies NODE_ENV=production, ALLOW_DEMO_MODE=false, MARKET_DATA_DIR=/var/data and Node 24. Render supplies PORT and RENDER_EXTERNAL_URL. The production database is /var/data/market.sqlite. Use HTTPS. If adding a custom domain or separate admin origin, set CORS_ORIGIN to the exact allowed origins separated by commas.
3. Leave VITE_API_URL unset for same-origin /api/v1. Optional public build settings are VITE_CONTACT_PHONE, VITE_WHATSAPP_NUMBER and VITE_SITE_URL. Verify the existing college email and pickup hours before public use. Never use VITE_ variables for secrets. Automatic deployments are disabled after initial creation.
4. Keep the admin portal private. To operate the hosted API from an authorized admin build, set admin VITE_API_URL to the full HTTPS API address ending /api/v1 and VITE_CUSTOMER_URL to the customer origin. Run `npm.cmd --prefix admin run build` and serve admin/dist with SPA fallback on the approved admin origin. The staging command always targets the local admin API.
5. Verify /api/v1/health reports connected, /api/v1/storefront contains the intended active rows, /shop loads directly and no console errors occur. Test login, private cart, wishlist, authorized booking review and persistence after a restart with approved demonstration data. Keep checkout disabled. The blueprint alone is not a verified deployment.

## Repeatable checks

```powershell
npm.cmd --prefix server test -- --testTimeout=20000
node --test --test-isolation=none client/src/services/storefront.test.js
npm.cmd --prefix client run build
npm.cmd --prefix admin run build
```

## File inventory for the interactive demo

Created

- render.yaml
- docs/marketplace.md
- client/src/components/shop/CardGallery.jsx
- client/src/context/useShopper.js
- client/src/pages/customer/AuthPage.jsx
- server/src/routes/customer.routes.js
- server/src/store/market.js and market.sql
- server/tests/market.test.js

Modified

- README.md, docs/staging.md and docs/publishing.md
- admin/src/pages/BookingsPage.jsx
- client/.env.example and client/vite.config.js
- client/src/App.jsx, index.css, config/constants.js, context/StoreContext.jsx and services/apiClient.js
- client/src/components/layout/FloatingActions.jsx, Footer.jsx, Navbar.jsx and useActiveNavigation.js
- client/src/components/shop/ProductCard.jsx
- client/src/pages/customer/AccountPage.jsx, CartCheckoutPage.jsx, HomePage.jsx, MakersPage.jsx, ProductDetailPage.jsx, ServicesPage.jsx, ShopPage.jsx and WishlistPage.jsx
- server/.env.example and server/package.json
- server/src/app.js, server.js, config/env.js and store/catalogue.js
- server/src/routes/admin.routes.js, admin.schemas.js, index.js and public.routes.js
- server/tests/supabaseCatalogue.test.js

Build output and runtime databases are ignored by Git.
