# MRCAS Bazaar | Phase 6A decision record

**Hold commercial launch.** Keep the standalone demonstration isolated. No approval for deployment is implied. Local evidence on college-feedback at Phase 5 checkpoint 1c6901d, following 2a7187d. Reviewed pending paths, diffs, credential patterns and fixture sources before checkpoint. No private environment file was staged. Clean immediately after commit. Phase 6A adds documentation only.

[Local schema and counts](sqlite.md) ? [Compatibility, migration and recovery](data.md) ? [Redacted configuration](environment.md)

## Current communication paths

~~~text
interactive-demo/prepare.py -> generated React demo -> local sample state
client React -> /api/v1 with cookies -> Express customer routes -> SQLite
             -> public catalogue     -> Express -> Supabase or local fixtures
admin React  -> bearer requests      -> Express role checks -> Supabase admin Auth and catalogue
                                                           -> local request stores by mode
GitHub origin -> local source and render.yaml blueprint (live state unknown)
~~~

Evidence comes from client/src/services/apiClient.js, admin/src/services, server/src/app.js, config/env.js, config/supabase.js, store/market.js and routes. The client has an optional Supabase session helper for non-customer requests. Admin and shopper sessions have separate purposes. SQLite uses development.sqlite locally, market.sqlite in production and memory for tests. JSON fixture checkout, SQLite requests and cloud catalogue have different persistence semantics. Public catalogue mode explicitly refuses submissions. Connecting Supabase alone does not enable durable commerce. Generated demo components duplicate selected client files. Regenerate and review diffs together. Keep the demo on its own build root without live credentials or API rewrites.

## Recommended topology

~~~text
protected GitHub release -> Vercel customer SPA -> same-origin /api/v1 proxy --+
                        -> separate admin SPA  -> controlled API proxy -----+-> Render Express
                                                                               |-> private PostgreSQL role
                                                                               |-> admin Auth verification
                                                                               +-> private object storage
~~~

Compatible after a persistence adapter and verified migration. Keep Express shopper authentication through the move. Retain salt, hash, normalized account identifiers and KDF parameters in a private schema. Expire sessions at cutover. This minimizes identity changes and preserves passwords but leaves recovery, session operations and abuse prevention with the college. Supabase Auth would consolidate managed recovery and user JWT policies, but 008 assumes provisioned Auth identities. Existing hashes cannot be assumed importable. A future switch needs a verified enrollment or reset process, email delivery, mapping and rollback. Avoid parallel shopper identity systems.

### Hosting acceptance checks

- Git origin points to GitHub. No tracked Actions workflow or vercel.json was found. Branch protections, provider auto-deploy hooks, live URLs, project ownership, billing and domain settings are unverified. Require reviewed PRs, secret scanning, isolated previews, locked installs, protected release environments and manual promotion of a tested commit.
- Vercel candidate roots client and admin each use npm ci --include=dev then npm run build and dist. Keep interactive-demo independent. Configure [external rewrites](https://vercel.com/docs/rewrites) before SPA fallback, forward cookies and Set-Cookie unchanged and disable caching for session, customer and admin responses. Apply HTTPS, CSP and security headers to each static host. Helmet on Express cannot configure Vercel HTML.
- render.yaml today builds client and server together with npm --prefix client ci --include=dev && npm --prefix client run build && npm --prefix server ci --omit=dev. Start npm --prefix server start. It omits admin. After splitting hosts, review static fallback before removing the client build. Node 24 configured and 24.16.0 local. Pin and rehearse the runtime including node:sqlite. Auto-deploy trigger off in file. Starter and a 1 GB disk at /var/data are proposals only. No purchase authorized. [Render disk persistence](https://render.com/docs/disks) is path-specific. Verify mounts, restore and capacity before any SQLite use. Avoid multiple independent SQLite writers.
- GET /api/v1/health returns 503 for configured DB errors. A 200 alone does not prove correct mode, SQLite durability or transaction readiness. Check expected auth/data modes, guard flags and storage separately. Alert on failed health, 5xx, login failures, abnormal denials, latency, pool and disk saturation and failed backups.
- **Live Render status unknown.** No authorized provider inventory was available. Before launch verify service ID, owner, latest successful release SHA, environment names, health and disk through read-only provider access. No probing of guessed domains. Cloud schema drift also remains unverified. Use local provider sign-in with read-only permissions or a sanitized provider export outside Git. Never send secrets in chat.

## Defensive review

Severity describes release impact. No critical issue was established. This is a review of existing controls and operational readiness, not a penetration test or proof of absence of defects.

|Priority|Evidence and exposure|Required control|
|---|---|---|
|High|store/market.js and public.routes.js use distinct stores. One unlinked appointment exists. 008 requires Auth IDs.|Resolve mappings and rehearse restore. Exclude unverified ownership from customer views.|
|High|env.js defaults both transaction disable flags to false. Blueprint omits them. Some routes have additional guards.|Set both true explicitly and test denial for every submission mode before connecting live services.|
|High|Customer cookie is SameSite Lax. Separate unrelated hosting domains make API fetches cross-site.|Use the same-origin proxy and verify real browser persistence before launch.|
|High|config/supabase.js constructs a service-role client. 008 grants schema usage to anon and authenticated. Usage alone does not grant table access.|Review effective grants. Restrict privileged operations and enforce ownership in Express and DB.|
|High|Local stock logic and booking isolation tests do not establish cloud atomicity.|Require transactional inventory, idempotency keys and database slot constraints. Rehearse concurrent requests and retries.|
|High|Zod version falls within a published advisory range despite clean audit output. See below.|Resolve advisory applicability and test a supported patched dependency before release.|
|High|backup.py archives broad paths including potential private configuration. Local backups share the workspace failure domain.|Use separate encrypted vaults, approved file lists, access logs and verified offline restores.|
|Medium|Admin API client stores bearer state in browser storage, including persistent storage when remembered.|Minimize lifetime, review revocation and remembered sessions, enforce CSP and evaluate an HttpOnly backend session separately.|
|Medium|app.js trusts one proxy hop and uses credentialed CORS. Production proxy path unverified.|Verify trusted hops and forwarded headers. Test direct access, origin rejection and correct rate-limit identity.|
|Medium|No approved customer recovery provider or private reference store.|Keep features disabled pending provider, recovery verification and storage authorization tests.|
|Low|Demo and main frontends use different router major versions and generated copies.|Pin lockfiles, review generated drift and repeat route checks on each release.|

### Authentication and input handling

- customer.routes.js uses scrypt N=131072, r=8, p=1, 24 random salt bytes represented as hex, 64 derived bytes stored as hex and timing-safe comparison. One stored row matches expected lengths. No password was read out or tested. A 32-byte random token is stored server-side as a SHA-256 digest with seven-day expiry. Login replaces the current session, logout revokes it. Test global revocation separately.
- Production __Host-mrcas is Secure, HttpOnly, path / and SameSite Lax. API fetch includes credentials. Direct unrelated Vercel and Render domains are cross-site. CORS permission does not override [cookie delivery rules](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie). Same-site subdomains still require exact credentialed CORS. Prefer proxying. Require HTTPS redirects and HSTS verification. Do not weaken cookie attributes.
- Customer mutations require JSON and X-MRCAS shop. Keep strict origin checks alongside these CSRF controls. CORS allows absent Origin for non-browser clients and is not authorization. Shared login/register limiter counts 20 unsuccessful attempts per 15 minutes. API, tracking and submission limits are 300, 10 and 25 per 15 minutes respectively. Verify coordinated limits across replicas, including successful registration abuse and admin sign-in.
- Review covered parameter binding in shopper queries, explicit account projections, strict request schemas, two-owner checks and admin role tests. Keep SQL identifiers allowlisted, validate nested input sizes and permitted update fields, derive ownership from sessions, reject unknown fields and retest every role. No raw HTML sink via dangerouslySetInnerHTML found in the three source trees. Preserve React escaping, restrict media URLs and enforce host CSP.
- Keep uploads disabled for customer designs. Product photos have separate catalogue controls. Require file signature and size checks, isolated decoding, metadata removal, random keys and authorized object access. Retain generic errors and exclude request bodies, cookies, bearer headers, contact fields, signed links and private query strings from logs. Review provider logs before activation.

### Database and storage boundary

Use a non-owner runtime role without BYPASSRLS, separate migration and backup identities and restricted catalogue views. Deny public writes and direct anonymous access to private schemas. Enable explicit [row-level policies](https://supabase.com/docs/guides/database/postgres/row-level-security) and test negative access for each role. An Express cookie does not populate auth.uid(). Use a server-validated transaction-local owner context with a restricted role, clear it on transaction completion and test pool reuse. Service-role calls can bypass policies. Require explicit role checks and owner filters before privileged operations. No service-role variable reference found in frontend source. Deployed bundles unverified.

Choose a bounded [PostgreSQL pool](https://supabase.com/docs/guides/database/connecting-to-postgres) with verified TLS certificates, statement timeouts and tested transaction semantics. Use private buckets, owner-linked metadata and server-issued short-lived signed access after authorization. Deny public listing, restrict administrator access by duty and audit reads. Require approved deletion and retention rules.

## Verification record

- Fresh run with NODE_ENV=test and npm test -- --dir tests --maxWorkers=2 --minWorkers=1 in server passed 80 of 80 tests across 15 files. Node storefront tests passed 2 of 2. Coverage includes session handling, role restrictions, two-account isolation, bookings, preview guards, error handling and catalogue changes. No live DB was used for tests.
- Permanent discovery proposal for later approval: set server package test script to vitest run --dir tests and include only tests/**/*.test.js in Vitest config. Keep restored archives outside the source tree. Assert discovered paths in CI and require nonzero active tests. Current script still uses unscoped vitest run. No config edited in this audit.
- Reviewed Phase 5 shopping-check, layout-check, verify and integration-check evidence for nine products, four services and eight widths. Browser suites and builds were not rerun for this documentation-only phase. Add real proxy browser tests, shared rate-limit tests, private media denial, role and RLS matrix, multi-worker stock/slot races, duplicate retries, schema parity, backup restore, session revocation across devices and failure recovery.
- npm audit --json returned zero for each of server, client, admin and interactive-demo. No fixes applied. Lockfiles show Express 4.22.3, Vitest 3.2.7, Vite 6.4.6 in frontends and 7.3.8 in server. React Router 6.30.6 in client/admin and 7.18.8 in demo are outside the affected ranges in [GHSA-jjmj-jmhj-qwj2](https://github.com/advisories/GHSA-jjmj-jmhj-qwj2). Zod 3.25.76 is above the [older email validation fix](https://github.com/advisories/GHSA-m95q-7qp3-xv42) but within the published range of [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Confirm registry metadata and major-version applicability, bound inputs and test migration to a patched version. No claim of runtime exploitability.

## Release gates and estimates

- **Standalone demonstration** requires synthetic data, persistent safety notice, no live credentials, external submission or private storage, approved public media and a clean static build. Existing local evidence supports continued isolated review. Hosted state has not been certified.
- **Commercial technical gates** require signed data mapping, tested migration and rollback, resolved high findings, verified hosting, secrets, recovery, logging, monitoring, private media controls if enabled and successful acceptance tests. Keep orders, submissions and payments off.
- **College gates** require official WhatsApp destination and inbox, approved product prices and physical counts, service prices and availability, maker consent, pickup and delivery rules, returns and refunds, privacy and terms. Confirm institutional ownership, support, budget and retention.

Suggested planning ranges for one engineer in working days, excluding approval queues and provider delays. These are proposed stages only.

|Stage|Work|Days|
|---|---|---|
|6B|Read-only cloud reconciliation, dependency review, test discovery and recovery rehearsal|3?5|
|6C|Approved schema, identity mapping and isolated import verification|5?8|
|6D|PostgreSQL adapters, authorization, atomic stock and scheduling|7?12|
|6E|Private media, proxy staging, monitoring and session validation|4?7|
|6F|Acceptance, recovery drill and separately authorized release preparation|3?5|

Total 22?37 engineering days. No Phase 6B work started. No production changes, migration, deployment, domain change, push, merge, authentication replacement, visual change or activation occurred.
