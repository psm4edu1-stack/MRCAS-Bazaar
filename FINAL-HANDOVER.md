# MRCAS Bazaar | Phase 9 hosted integration hold

## Phase 9 decision record

Local verification GO applies only to isolated development and demonstrations. Staging deployment, hosted integration, full provider recovery, production and commercial activation remain NO GO. Handover of the source and runbooks is ready for college review. Operational transfer awaits verified college access and recovery sign-off.

Both production bundles built. The three npm production dependency audits reported no known vulnerabilities. Common credential signatures were absent from 347 tracked source and documentation files and six built JS, CSS and HTML files. These checks do not establish absence of all secrets. Express requires a successful production readiness probe before binding to the supplied port on all interfaces. Render restarts invalidate admin handles. Test cold starts and graceful restart on an isolated host.

## Remaining staging holds

Owner-confirmed dashboard inventory: no Render backend service and no Vercel admin project. The Render Free form is prepared and unsubmitted. The protected customer preview and production sites remain unchanged. No service URL, deployed backend revision or admin deployment exists yet.

1. **Inventory complete.** Keep the existing draft. Do not re-enter the defaults. Leave MARKET_DATABASE_URL and ADMIN_RECOVERY_ORIGIN unset. Keep RESET_TEST_ENABLED=false and remove the temporary Resend key, test sender and personal recipient from the draft before submission.
2. **Recovery and runtime** — no authorized free substitute identified. [Supabase CLI dump](https://supabase.com/docs/reference/cli/supabase-db-dump) excludes managed schemas. Disposable PostgreSQL and encrypted logical archives support application checks only. A second empty project or current source metadata cannot prove restored key continuity, effective privileges or replication. Require the managed comparison below and written approval before any permanent migration. Only then separately authorize the [restricted login proposal](deployment/phase6/STAGING-HOLD.md), verify positive and negative grants and the runtime probe before using MARKET_DATABASE_URL. Keep it unset now. Never substitute an owner or backup login.
3. **Customer protection** — anonymous GETs to / and /api/v1/health at https://agile-frost-ou2gxzo-f69sv45e2-tech-4eaa.vercel.app both returned 302 to Vercel authentication. This proves protection only. Local Express checks allowed credentialed preflight for the exact customer origin, rejected an unlisted origin, rejected missing and unlisted admin recovery targets and returned 503 for disabled customer reset. Live CORS remains untested. Use plain origin strings without Markdown, paths or trailing slashes.
4. **New admin project, approval required.** After college authorization, prepare a separate Vercel project with root `admin`, Vite, install `npm ci`, build `npm run build`, output `dist`. Include parent source files, use Preview environment scope and require sign-in protection before first exposure. Keep automatic Git deployment off. Do not repurpose either customer project. Use only the assigned protected admin origin once verified. Leave recovery disabled until Supabase Authentication → URL Configuration allows its exact /reset-password redirect and the admin email template matches. Verify admin login, expiry, logout, replay rejection and customer denial with isolated accounts. If the first preview fails, withdraw access and keep it unpromoted. There is no previous admin deployment to roll back to.
5. **Resend** — retain RESET_TEST_ENABLED=false. Do not add RESET_ORIGIN on Render. The three owner-entered mail variables are unused in this profile. Omit the unused key and personal mailbox from the submitted environment. For a separately approved isolated local test only, use the existing mail settings in a private development environment with RESET_ORIGIN equal to the local customer origin, RESET_TEST_ENABLED=true and only a disposable shopper registered to the [Resend account owner's mailbox](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain). No personal address belongs in Git. Verify one delivery and token lifecycle, then disable test mode. No email was sent. A hosted customer recovery path still needs review.

## Local checkpoint

Both Vite builds passed. Edge checked nine hero widths and seven shop widths with isolated data, including search, filters, details and return navigation. Health and recovery passed 13 tests, deployment 6, COD and selection 6, isolation and booking guards 2 (3 filtered). Public GETs returned HTML 200 on both customer homepages and the primary shop. Hosted application behavior is unverified.

The gateway router and its CSP exceptions are disconnected. Keep submissions disabled. Use the COD request UUID in the admin form only after independent confirmation. A draft reserves nothing. A new page load can generate another reference. Check existing orders before recording a new reference.

1. College — recovery BLOCKED. The owner’s December 31 dashboard evidence for mrcas-bazaar-staging shows Free Plan, no scheduled provider backups. Restore to a new project requires Pro or higher and physical backups enabled. Eligibility review is complete. No upgrade or purchase is authorized. Application restore passed (147 definitions, 18 tables under UTC, 28 Storage objects). Keep the full provider recovery gate closed.
2. Owner — after recovery sign-off and separate migration, runtime and staging approvals, use the prepared Render form. Record the assigned HTTPS origin and deployed revision from Events. Require healthy JSON before connecting protected previews.
3. Owner — Resend → Domains → approved sender → verify DNS records with college IT. Verify delivery and reset links with authorized isolated accounts. Test admin role denials, logout, revocation and replay on staging.
4. College — approve WhatsApp destination, delivery fees and coverage, service availability and pricing. Require hosted end-to-end checks and separate technical release and commercial approvals. Keep the protected demo and production domain unchanged.

## Phase 9 connectivity checkpoint

- Staging Supabase anonymous HEAD on categories (id only, limit one) returned 200 JSON. This covers catalogue API connectivity only. Restricted PostgreSQL, hosted Auth, Storage and email still require staging verification.
- Public /api/v1/health returned 200 HTML on mrcasbazaar.vercel.app and 404 on mrcas-bazaar.vercel.app. Neither proves Express readiness. Leave both domains and preview protection unchanged.
- Disposable PostgreSQL 17 passed concurrent slot rejection, confirmed interval protection, cancellation release, amended WhatsApp replay rejection, shared inventory, tracking and status safeguards. Eighteen isolated smoke-runner tests and seven deployment configuration tests passed. No live messages, orders or bookings. Prior English and Tamil Gemini evidence retained. Hosted assistant remains pending.

**Next owner action** — secure written college authorization for an isolated managed recovery target and named database reviewer. Obtain approval for the separate protected admin project and backend independently. Do not create resources while approvals are pending.

The settings helper prints only public configuration. Apply client and admin sections to their respective Vercel Preview scopes. Keep BAZAAR_RENDER_ORIGIN build-only. Use the render section only after validating both origins and approving admin recovery. The helper checks syntax and known customer production aliases, not ownership or access protection. Do not use the existing demo as proof of an integrated staging build.

After authorized staging configuration, from the repository root in PowerShell use the actual origins without trailing slashes. This anonymous GET check requires staging routes accessible to the runner. If sign-in intercepts requests, keep protection and use an approved signed-in browser for equivalent checks. Never pass tokens in URLs.

```powershell
$env:BAZAAR_RENDER_ORIGIN = Read-Host 'Confirmed Render HTTPS origin'
$customer = Read-Host 'Approved customer Vercel staging origin'
$admin = Read-Host 'Approved admin Vercel staging origin'
# Format only. No API calls or environment writes. Review against assigned origins.
node deployment/phase6/hosted-smoke.mjs --settings $customer $admin
if ($LASTEXITCODE) { throw 'Stop at origin validation' }
# After the approved protected backend is up, before proxy deployment
node deployment/phase6/hosted-smoke.mjs --backend-only $customer $admin
if ($LASTEXITCODE) { throw 'Stop at direct backend verification' }
# Only once the protected proxy previews are available
node deployment/phase6/hosted-smoke.mjs $customer $admin
```

Require exit 0. The GET-only runner checks API identity, catalogue categories, product presence, purchase and submission holds, Gemini configuration, closed registration, disabled OTP, an empty uncached guest session, 401 for customer history and admin orders, and exact CORS behavior. Configuration does not establish live Gemini response quality. Anonymous runners must fail on sign-in redirects. Never relax protection to make the script pass.

### Authorized isolated integration acceptance

| Stage | Required evidence |
|---|---|
| Protected read-only | Verify proxy JSON after Vercel sign-in, reload a product deep link, search and return with filters intact. Check product image requests and session cookies. Verify unapproved origins and guest history/admin reads are denied. |
| Authorized identities | Two disposable shoppers and an isolated admin. Confirm secure HttpOnly host cookies, refresh persistence, cross-account isolation, invalid login, logout, expiry, admin replay denial and customer denial on admin endpoints. Keep registration closed until separately authorized on an isolated target. |
| Approved fixture writes only | Compare profile, cart and wishlist after login. Intercept WhatsApp links before navigation. Compare reference, lines and total to the server quote. Race COD requests and retries, check one deduction, cancellation restoration and status history. Race simultaneous service slots, verify one winner, interval conflicts and cancellation release. Use server/tests/commerce-postgres.mjs only on its local disposable cluster. Never point fixture scripts at hosted data. |
| External dependencies | Check English and Tamil availability and prices against the active catalogue and verify fallback on simulated AI failure. Check reset expiry, single use and revocation with the approved mailbox. A provider response alone does not prove inbox delivery. |

Record sanitized timestamps, target revisions, expected and actual outcomes. Stop on a failed gate. No hosted login, email or fixture write is authorized by these instructions. Separately check server-side controls. With college-authorized synthetic accounts only, test customer registration, login, refresh, logout, isolation and admin role separation plus replay rejection. Use an authorized recovery mailbox, confirm Resend → Emails shows delivered, verify inbox receipt, reset and single use. Keep test-only mail settings off production. Verify the assistant against current catalogue prices and fallback in staging. Do not authorize deployment or commerce from a smoke result alone.

## Render configuration worksheet — prepare only

**Inventory resolved.** These values describe the unsubmitted draft. This worksheet is a reference for the new service, not an instruction to deploy.

| Step 2 field | Value from deployment/phase6/render.yaml |
|---|---|
| Name | mrcas-bazaar-api |
| Repository | psm4edu1-stack/MRCAS-Bazaar |
| Branch | integration/phase6-combined |
| Runtime / Region | Node / Singapore |
| Root Directory | server |
| Build Command | `npm ci --omit=dev` |
| Start Command | `node src/server.js` |
| Instance | Free if available for isolated testing only |
| Advanced → Health Check Path | /api/v1/health |
| Advanced → Auto-Deploy | Off |

**Render → Environment Variables** — the eleven defaults are already entered. The ignored server/.env.render.staging is a local reference only. Never import the developer .env. The generator refuses overwrites.

The owner has entered the Supabase key pair, CA and customer CORS origin. Keep those private. The restricted connection still requires managed recovery sign-off, approved migrations and verified role provisioning. Render assigns PORT, RENDER and RENDER_EXTERNAL_URL. Leave pre-deploy command, disks and secret files empty. Stop before Deploy Web Service.

The generated defaults passed seven deployment checks. Isolated startup validation rejected the incomplete set and attempts to enable purchases, submissions or COD checkout. The holds do not provide network isolation.

```dotenv
NODE_VERSION=">=24.16.0 <25"
SUPABASE_URL=https://mkhhridvddijgsgshcam.supabase.co
NODE_ENV=production
MARKET_POSTGRES=true
ALLOW_DEMO_MODE=false
DISABLE_PURCHASES=true
DISABLE_SUBMISSIONS=true
PAYMENT_MODE=cod
COD_CHECKOUT_ENABLED=false
RESET_TEST_ENABLED=false
PRIVATE_PHOTOS_ENABLED=false
```

- Mandatory private inputs — Supabase staging → Connect → Session pooler. Set MARKET_DATABASE_URL to `postgresql://<approved-restricted-login>.<ref>:<percent-encoded-password>@<session-pooler>:5432/postgres` without query parameters. Use matching project CA certificate PEM in MARKET_CA_PEM. No owner, backup or elevated login. No login creation here.
- Set SUPABASE_URL from staging and SUPABASE_PUBLISHABLE_KEY plus SUPABASE_SECRET_KEY from the same project's Settings → API Keys. Backend only. CORS_ORIGIN is the two exact approved HTTPS preview origins separated by a comma, no paths, wildcards or trailing slashes.
- Local comparison — project URL matches. Local NODE_ENV and MARKET_POSTGRES differ. Node version setting, hosted database URL, CA and modern pair are absent. Legacy key names exist locally. Never mix pairs. Omit ALLOW_COD_CANCELLATION entirely despite its local presence. No new JWT secret or demo secret is required for these server-managed sessions. Dashboard values remain unknown.
- Optional after approval — ADMIN_RECOVERY_ORIGIN must match the approved HTTPS admin site and CORS allowlist for Supabase admin recovery. Do not enable customer test mail on Render.
- Optional for startup — GEMINI_API_KEY on Render only, required for hosted AI. Verify catalogue stock, prices, English/Tamil, throttling and fallback with approved staging access. Omit WHATSAPP_NUMBER and WHATSAPP_ORDERING_APPROVED until business release.
- Email blocker — reset.js only supports a registered test mailbox. Its RESEND_API_KEY, RESET_FROM, RESET_TEST_TO and RESET_ORIGIN belong in approved private test settings only. Production startup forbids RESET_TEST_ENABLED=true. A verified sender alone cannot enable hosted customer recovery. Require a separately reviewed recovery path and database permissions. Verify a 15-minute expiry, single use and session invalidation. Admin Auth email is separate. No Resend order or booking mailer was found.
- Routing — neither app root in the integration checkout has a generated vercel.json. The templates require preparation below. Public HTML and 404 responses confirm missing usable proxy routes, but the exact deployed settings require owner inspection. Vercel → each project → Settings → Environment Variables → Preview only. Set BAZAAR_RENDER_ORIGIN, VITE_API_URL and admin VITE_CUSTOMER_URL as below. Keep production and the existing protected demo unchanged. Inspect deployment source revision and generated rewrites, with API before SPA fallback.
- After staging approval — require backend Events revision equal to the approved commit. Inspect Logs for startup errors without copying secrets. Verify HTTPS health JSON on cold and warm starts. Following an approved isolated restart verify old admin handles fail. Use two synthetic shoppers and a separate authorized admin, never the primary account. Confirm profile, cart, wishlist persistence, cookie attributes, invalid and expired sessions, cross-account denial, role denial, logout and replay rejection. Check refresh on a product URL, photos, badges and filter return. Intercept WhatsApp navigation. Exercise write scenarios only in disposable fixtures while hosted writes are held.
- College sign-off — approve hosting, recovery resources, authorized administrators, sender domain, official Bazaar contacts, delivery-only coverage and fees, COD confirmation, cancellations, returns, privacy and terms. The policies page explicitly lacks approved text. General college contacts are not ordering destinations. Confirm availability, prices, working hours, duration, capacity and cancellation rules for each of the four services. Require separate production and commercial approvals.
- Fulfilment remains delivery only. Campus pickup is out of scope.
- Evidence recheck — both encrypted SHA-256 sidecars and pinned hashes matched. Database manifest size and checksum matched. Both successful receipts agree on the decrypted dump fingerprint, 147 definitions and 18 tables. Prior verification covered 28 Storage objects. No new decryption or provider rehearsal was performed.

## Retained Phase 8 evidence

**Recovery CLOSED. Production NO-GO.** No hosted changes authorized. Use only psm4edu1-stack/MRCAS-Bazaar on integration/phase6-combined. Phase 7 baseline ef039d8. Maintain the protected static demo and the existing public site.

## Local evidence

- Phase 8 server tests passed 47/47 across eight files. Supabase JS 2.120.0 was exercised with synthetic keys and intercepted Auth, catalogue and Storage calls. No real credentials or email were used. The 18 deployment checks and one isolated metadata test passed. Both production builds passed. The clients built with Node 24.16.0. Both package locks are v3 and their root dependency declarations match. The offline recovery comparison test detected policy drift and emitted only section names, counts and fingerprints.
- Phase 7 evidence retained: 8 customer widths, five admin roles with 401 after logout, shopper persistence, moderated reviews, nine demo product pages, isolated PostgreSQL 17.12 rollback and transaction tests. No inference of hosted readiness.
- Use [Supabase API keys](https://supabase.com/docs/guides/api/api-keys) from the same project. Set SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY together. The server also accepts a temporary legacy pair under SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY. Never mix variable pairs. Remove old variable assignments only from the proposed service configuration when switching. Do not revoke provider keys. The storefront requires no Supabase variables. The transport removes the SDK's opaque API-key bearer fallback while retaining explicit user tokens.

## Recovery decision

Receipt recovery-diagnostics-1798632627166.json has native status 1. The existing [TOC classification](docs/phase6-recovery-exception.md) is evidence only. No exception is approved. Pinned encrypted hashes, sidecars and manifest matched in Phase 7. The decrypted database digest agreed with the earlier application receipt. A failed passphrase entry is not evidence of archive corruption. Preserve all original files. No repeat decryption required.

| Native finding | Count | Required proof |
|---|---:|---|
| Vault extension, comment, data and five ACLs | 8 | Managed extension, encryption root continuity and authorized canary verification without logging values |
| Provider-owned default ACLs | 24 | Compare original grantors and default privileges in seven schemas |
| Provider event triggers | 6 | Compare managed trigger definitions, owners and enabled state |
| Realtime function creation | 2 | Verify both managed functions and owners |
| Missing Realtime ACL targets | 2 | Resolve the preceding functions first, then compare grants |
| Extensions and pg_catalog ACLs | 2 | Compare provider grants with the source |
| Ineffective revocations and grants | 101 + 100 warnings | Check residual and missing privileges, including PUBLIC and inherited access |

All 44 errors are genuine native restore failures. The evidence identifies no independent application table, index or RLS-policy error. Original ownership and effective RLS equivalence remain unknown. Local role stand-ins cannot prove provider equivalence. No blanket grants, forced ownership, unofficial Vault replacement or local privilege escalation. The application-only restore matched 147 definitions and 18 UTC table comparisons with all 28 media objects previously checked.

1. Only after the college supplies an eligible environment and separately authorizes an isolated rehearsal, use [Restore to a New Project](https://supabase.com/docs/guides/platform/clone-project) with a known backup timestamp. Never restore in place. Record its distinct reference, region, restore timestamp and source checkpoint. Do not connect it to live apps, mail, jobs, webhooks or customer traffic.
2. Restrict both connections to authorized operators. Use verified per-project CA files, PGSSLMODE=verify-full, PGSSLROOTCERT and PGCLIENTENCODING=UTF8. From the repository root run the following twice, substituting each project's own read-only connection details. Enter passwords only at the psql prompt.

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -X -W -v ON_ERROR_STOP=1 -h '<session-pooler>' -p 5432 -U '<authorized-reader>.<ref>' -d postgres -f deployment/phase6/recovery-metadata.sql
```

3. Compare sections at equal visibility and equivalent timestamps. Missing rows, permissions, changed fingerprints or SQL errors require investigation. The comparison covers roles, membership flags, owners, grants, RLS, policies, functions, extensions, triggers, publication tables, slots, subscriptions and bucket metadata. It cannot prove secret decryption, object contents, trigger behavior or effective access. Have the provider verify Vault continuity and managed internals. Reconcile expected changes against the restored timestamp. Reapply approved Storage settings and copy authorized objects separately, verifying paths, byte hashes, MIME and access rules. Reconcile Realtime settings and logical replication independently. Check that replication and external jobs cannot affect live data. Record isolated role-denial and positive tests, rollback proof and owner recovery sign-off. Stop here without approval.

## Configuration after separate approvals

- [Render blueprint](deployment/phase6/render.yaml) and [copy-ready variable template](docs/phase6.env.example). Owner-reported mrcas-bazaar-api, Singapore, Free, Auto-Deploy off, root server, Node >=24.16.0 <25, npm ci --omit=dev, node src/server.js. Do not sync the unrelated root blueprint. Render supplies PORT. Do not upload .env. [Free instance limits](https://render.com/docs/free) include 15-minute idle sleep, 750 shared free hours/month and ephemeral files. Use for restricted testing only. Require always-on production capacity. One instance only until shared admin session storage is reviewed. Restarts invalidate all in-memory admin handles.
- Mumbai staging pooler aws-0-ap-south-1.pooler.supabase.com:5432/postgres. Recheck Connect for each project. Use only a restricted login qualified by the matching project reference, percent-encode credentials, omit URL options. Put the verified CA certificate contents in MARKET_CA_PEM with real or escaped newlines. Never use a private key. The pool verifies TLS, max six connections per process, six-second connection and ten-second statement timeouts. Allow for overlapping revisions. Health GET /api/v1/health must be uncached, HTTP 200, success true, service mrcas-bazaar-api. A failed probe gives 503 or prevents startup. Verify Storage, Auth and permission denials independently.
- Preserve both customer projects and the existing rollback deployment. The primary customer domain remains https://mrcasbazaar.vercel.app and the separate secondary remains https://mrcas-bazaar.vercel.app. No admin project or approved admin domain exists. Confirm commercial hosting eligibility before production.
- Use a clean, separate release checkout for each Vercel target. Set BAZAAR_RENDER_ORIGIN to the exact approved https://...onrender.com origin without a slash in the preparation shell and Vercel build environment. From repo root run node deployment/phase6/prepare-vercel.mjs client preview or node deployment/phase6/prepare-vercel.mjs admin preview. Only after production approval substitute production for preview. Supply the generated app-root vercel.json with the deployment source. The generator refuses overwrites. Keep parent files available, including deployment/phase6 and publicEnvGuard.mjs. Do not apply templates directly. Missing or mismatched configuration fails the hosted build. Keep deployment protection on. Do not treat noindex as access control.
- Roots client and admin, npm ci, npm run build, dist. Both VITE_API_URL=/api/v1. Set admin VITE_CUSTOMER_URL to the corresponding approved storefront. Only the production customer build gets VITE_SITE_URL=https://mrcasbazaar.vercel.app. API proxy precedes SPA fallback, no-store for API responses, connect-src self. Preview and admin stay noindex. Official public customer pages can be indexed. Check direct reloads and private-route noindex before promotion.
- Use the approved customer site as the Supabase Site URL and allow only the exact authorized admin recovery redirect in the corresponding isolated project. Customer sessions use __Host-mrcas, Secure, HttpOnly, SameSite=Lax, Path=/ and no Domain. Keep same-origin proxies. Never add wildcard previews or substitute a customer URL for the admin origin.
- Supabase Auth → Email → Reset password template: use the fixed approved admin origin followed by /reset-password#token_hash={{ .TokenHash }}. The browser strips the fragment before form submission. POST /api/v1/admin/auth/reset-password validates recovery type, origin and active role before changing the password and revoking local handles. Use [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) through an authorized college sender or verify an existing college domain in Resend with DNS permission. Default Supabase mail is team-limited. Configure SMTP at Supabase, never in Vite. Verify expired-link rejection, replay, sign-in, password change, logout and delivery with an isolated approved account. No primary-admin testing.

## Release sequence and rollback

1. Record owner policy: local delivery only, COD only, cancellation only at Order Placed or Confirmed, services Mehendi, Nail Art, Hair-do and Saree Pre-pleating. Future candidate CUSTOMER_CANCELLATION_STAGES=Order Placed,Confirmed. Keep ALLOW_COD_CANCELLATION unset. Wait for delivery fee and coverage, schedules, prices and official WhatsApp number. Do not substitute demo values.
2. Complete managed recovery comparison and written sign-off. Obtain separate approval for additive base, commerce including channel, booking and reviews migrations. Rehearse against the approved isolated baseline first. See [staging hold](deployment/phase6/STAGING-HOLD.md). Do not strip ROLLBACK to deploy.
3. Provision only the approved restricted runtime after permission checks. Current startup explicitly rejects writer privileges. A separately reviewed activation change is required before transactional tests. Retain all disabled flags and default-deny ingress including the direct API.
4. Obtain approval for protected Render and both Vercel previews. Verify 200 health, CORS rejections, same-origin cookies, TLS, Auth, email, Storage and disabled writes. Then obtain separate staging-only approval for isolated COD lifecycle, stock and cancellation, service overlap, moderation and rollback tests.
5. Obtain production approval with writes disabled. Confirm exact rollback IDs and database compatibility first. Smoke-test the customer and admin revision. Require explicit activation approval and final college launch sign-off.
6. On failure close writes and ingress, restore previously verified Render and Vercel revisions and corresponding secret references. Reconfirm last known customer deployment dpl_BnCjWuR1pUcvDmsUHKQGgZE6Hwfj before use. Recheck health, sessions, inventory and disabled writes. Never reverse database changes or restore over the source without an approved data reconciliation plan.

## Optional VPS hold

[Hostinger commands](HOSTINGER-DEPLOYMENT.md) are for a separate, approved read-only staging rehearsal only. Vercel, Render and Supabase remain primary. Confirm hosting, recovery, private source visibility, operator IP and DNS before any provisioning. The disposable PG17 migration, rollback, tamper detection, native dump and separate restore passed locally. Shell syntax passed. Ubuntu provisioning, firewall, TLS, encrypted timer jobs and live admin creation remain unexecuted.


## College transfer and operations

- College IT owns the repository organization, provider organizations, DNS, billing, support mailbox and backup custody. Invite named maintainers with MFA and least privilege. Verify independent access before rotating server keys, database login, email and Gemini credentials. Revoke temporary access only after acceptance. Never transfer credentials through Git or email.
- One approved domain can serve shop, admin and API on separate HTTPS subdomains. Point each DNS record to the verified host and validate certificate issuance and renewal. Preserve same-origin /api/v1 proxies on both browser sites, host-only cookies, exact CORS and reset redirect allowlists. Update the production origin guard in deployment/phase6/proxy.mjs and its tests before switching from the pinned Vercel domain.
- No permanent plan has been verified. Require Node 24.16+ below 25, native module support, persistent process supervision, HTTPS reverse proxy, private secrets, outbound TLS to Supabase and approved APIs, access controls and monitoring. Static-only hosting cannot run Express. VPS database migration additionally needs PostgreSQL 17, encrypted off-host backup custody and an isolated restore drill. Retain Supabase Auth and Storage until a separately approved transition. The Hostinger runbook is a rehearsal candidate only.
- IT assigns on-call owners for failed readiness, elevated 5xx and latency, certificate expiry, database pool pressure, Storage errors, backup freshness and restore exercises. Agree recovery time and data loss limits, retention, escalation and rollback authority before cutover. Verify independent restore access and document a rollback drill. Redact logs and rotate credentials after any suspected exposure.
- College operations signs off inventory ownership, delivery timelines, fulfilment responsibility, cash custody and reconciliation, customer support and escalation in addition to the business holds above. Campus pickup remains excluded. No approval is implied by this checklist.
