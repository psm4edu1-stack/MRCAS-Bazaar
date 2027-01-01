# MRCAS Bazaar customer authentication release checklist

Status is NO-GO until the checks below pass and the release owner approves activation. No hosted SQL, billing, provider change, merge or deployment is part of the branch.

See the [Hostinger release procedure](customer-google-release.md) for the current SQL, activation and rollback sequence.

## Architecture and release gates

Hostinger starts the shop and admin as separate same-origin Express applications. Confirm the actual dashboard branch and startup command before any release. The older Render blueprint targets integration/phase6-combined and disables automatic deployment. Do not sync it as part of this change.

Production startup requires DISABLE_SUBMISSIONS=true. The former customer registration handler treated that setting as a ban on registration. Keep that global gate, DISABLE_PURCHASES=true, RESET_TEST_ENABLED=false, CUSTOMER_OTP_ENABLED=false, PRIVATE_PHOTOS_ENABLED=false, COD_CHECKOUT_ENABLED=false, RAZORPAY_TEST_ENABLED=false and ALLOW_DEMO_MODE=false. Keep all existing recovery approvals and private database checks. CUSTOMER_REGISTRATION_APPROVED defaults off and requires explicit clearance for new customer writes. It applies to both mobile and new Google shoppers. Existing mobile sign-in remains available.

Google uses the [server authorization code flow](https://developers.google.com/identity/protocols/oauth2/web-server) with PKCE and [Google UserInfo](https://developers.google.com/identity/openid-connect/openid-connect). The backend alone exchanges the code and uses the resulting access token. No browser-supplied identity claims, email matches or contact numbers authorize linking. The permanent key is Google's subject. Customer sessions stay in bazaar.sessions. Supabase Auth is used by the admin system and can [automatically link identities by email](https://supabase.com/docs/guides/auth/auth-identity-linking). Keeping customers out of that directory avoids shared administrator credentials and identity linking.

## Private dashboard steps

1. In [Google Cloud](https://console.cloud.google.com/) select the college-controlled project or create one through the project selector. No billing or paid APIs are required. Under Google Auth Platform → Branding → Get started, enter MRCAS Bazaar, a monitored support address and developer contacts. Add mrcasbazaar.com to authorized domains, verify ownership and supply the HTTPS homepage, published privacy and terms URLs after confirming the actual pages. Complete any Google verification prompts.
2. Under Audience choose External for public customers. While Testing, add approved test accounts. Under Data Access request only openid, email and profile. Publish to Production only after consent review and launch approval.
3. Under Clients → Create client → Web application, leave Authorized JavaScript origins empty. Add exactly one Authorized redirect URI, with no trailing slash or wildcard.

       https://mrcasbazaar.com/api/v1/customer/google/callback

   This is the route mounted in this branch. No staging origin is assumed. Use a separately reviewed configuration for any other host.
4. In [Hostinger hPanel](https://www.hostinger.com/support/how-to-edit-or-add-environment-variables-after-deployment/) → Websites → mrcasbazaar.com → Website Dashboard → Environment variables, configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET privately for the shop only. Set CUSTOMER_GOOGLE_ENABLED and CUSTOMER_REGISTRATION_APPROVED to false initially. Never use VITE_ for credentials. Saving runtime changes can restart the site, so wait for change approval. Keep BAZAAR_SITE=client, NODE_ENV=production, MARKET_POSTGRES=true and the existing MARKET_DATABASE_URL, MARKET_CA_PEM, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY (or existing legacy SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY pair). CORS_ORIGIN must include https://mrcasbazaar.com. Retain the approved admin origin. Use same-origin /api/v1 and a normal shop build.
5. Supabase Dashboard → Authentication → Sign In / Providers → Google requires no customer configuration. Leave the admin project unchanged. Authentication → URL Configuration requires no customer Site URL or Redirect URLs. The storefront origin is https://mrcasbazaar.com. Do not add a Supabase callback or change admin recovery redirects. Supabase hosts the private PostgreSQL data.

## Migration and rollback

- Verify recovery clearance, restorable backup, schema ownership, runtimeProbe, bazaar_runtime membership and existing base and reset schemas including reset_backend. With separate explicit SQL approval run server/sql/customer-google.sql as schema owner in the correct database. It adds a private identity mapping, expiring proof storage and a scoped password recovery function. Never re-run base.sql on the hosted database.
- Rehearse the migration with COMMIT replaced by ROLLBACK in a disposable database and confirm to_regclass('bazaar.google_identities') is null. The Google integration test covers this. After commit, roll back the release by disabling both new switches and restoring the prior build. Retain the mapping table and all shopper records. Google-only customers need Google restored to sign in again. Never remove populated mappings.
- OAuth proofs are stored in PostgreSQL for five minutes and consumed atomically across workers. Rate limits remain process-local. Verify ingress overwrites forwarded headers, does not cache authenticated responses and redacts query strings and cookies in logs. Confirm HTTPS, secure host-only cookies, private schema permissions and administrator denial.
- With configuration, security checks and production approval complete, deploy only the reviewed commit through the existing release process. Enable CUSTOMER_GOOGLE_ENABLED=true on the shop after the mapping exists. Set CUSTOMER_REGISTRATION_APPROVED=true only after customer-write approval. Never disable the global submission block. Test real consent, cancellation, first and returning users, duplicate phones, login/logout, session renewal, linking, recovery replay, existing orders, reviews, bookings and saved items with authorized test accounts before public sign-off. Stop and roll back on failed checks.

Customers who already have a password should sign in first and use My Account → Link Google. An unrelated first Google sign-in cannot identify a mobile-only shopper. Separate accounts are never silently combined. Profile phone numbers are contact information only. For accounts without a linked recovery method, support must establish ownership independently before any separately approved intervention.

## Local verification

Run npm --prefix server test, npm --prefix client run build and npm --prefix admin run build. Set PLAYWRIGHT_CORE to an installed playwright-core module path and run node qa/customer-google.mjs with Edge available. The browser fixture intercepts network traffic. The Google route test uses mocked Google endpoints and a disposable PGlite database.
