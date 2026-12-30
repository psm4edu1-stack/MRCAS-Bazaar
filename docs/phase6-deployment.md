# Phase 6 staging deployment review

**Approval required.** The three files in [deployment/phase6](../deployment/phase6/) are inactive candidates for separate staging projects. Leave the existing public website, root Blueprint, domains, DNS, provider projects and production credentials untouched. No platform sync, Git operation or deployment is part of this review.

## Local checks

Run `node --test --test-isolation=none deployment/phase6/verify.test.mjs` from the repository root. This checks configuration values against the backend startup guard, Vite settings, route patterns and caching rules. It cannot confirm provider routing, transport or access controls. Require a provider configuration review before creation, then an isolated smoke test after deployment approval.

## Approval sequence

1. Record the previous working service revision, front-end deployment IDs, DNS aliases and secret manager version identifiers without copying values. Verify encrypted database and Storage recovery, the [database review](phase6-hosted-plan.md), hosted role limits and identity isolation. Require explicit independent approvals for hosted changes, a merged Git revision, push, deployment and any later promotion. Review the actual revision for every required shared source file and for the absence of archives, customer data, local environments and credentials.
2. Select three separate staging origins. Reserve stable HTTPS aliases for customer and admin on separate restricted Vercel projects. Record the authorized Render API origin. No wildcard domains, embedded credentials, path suffix, query, fragment or trailing slash. Do not connect staging to the existing production projects or reuse their domains. Disable automatic Git deploys in provider settings before import. Creating or syncing a service may start a deployment.
3. Require staging access controls on **both** browser origins and the direct API origin. Deny writes by default, including direct access around the proxies. Allow anonymous health probes only as required by Render. Require separate approval and synthetic records before allowing any scoped test mutations. Origin validation and browser headers alone cannot prevent direct requests. Block checkout, bookings, customization, payment routes, WhatsApp submission, SMS, recovery mail and all outbound transactional traffic. Delivery and COD are the only approved future business options.

## Render backend

Use [the candidate Blueprint](../deployment/phase6/render.yaml) with the branch pinned for review at `integration/phase6-combined`. Confirm its head is the approved revision immediately before any authorized sync. Use only the reviewed candidate path. The existing root Blueprint refers to a different branch. No schema, seed, restore or migration command runs at startup.

| Setting | Value |
|---|---|
| Service root | `server` |
| Runtime | Node 24.16.0 or newer within 24 |
| Build | `npm ci --omit=dev` |
| Start | `node src/server.js` |
| Probe | `/api/v1/health` |
| Automatic deploy trigger | Off |

Use the [Render input checklist](phase6-render.md) for the six externally supplied variables. `CORS_ORIGIN` contains only the two approved browser origins separated by a comma. The API additionally checks the Render external URL. Verify the TLS CA, the dedicated database login's inherited grants, connection budget and the session RPC independently of health. Keep all seven application switches exactly as defined in the Blueprint. Never add owner, inventory worker or backup credentials. The guard disables purchases and submissions but other authenticated and customer writes may still be reachable. Keep the ingress restrictions in place. [Render Blueprint reference](https://render.com/docs/blueprint-spec).

## Vercel applications

| Setting | Customer | Admin |
|---|---|---|
| Root Directory | `client` | `admin` |
| Candidate | [client.vercel.json](../deployment/phase6/client.vercel.json) | [admin.vercel.json](../deployment/phase6/admin.vercel.json) |
| Framework and Node | Vite, 24.x | Vite, 24.x |
| Install and build | `npm ci`, then `npm run build` | `npm ci`, then `npm run build` |
| Output directory | `dist` | `dist` |
| Public variables | `VITE_API_URL=/api/v1`, `VITE_RAZORPAY_TEST=false` | `VITE_API_URL=/api/v1`, `VITE_CUSTOMER_URL` set to the approved customer HTTPS origin |

Enable inclusion of source files outside each Root Directory. Both apps import the repository-level `publicEnvGuard.mjs` and `brand.css`. The customer also needs `shopping.mjs` and `shopping.css`. Keep private folders, local credentials and backups out of the deployment source. Use production Vite mode even for restricted staging. The admin staging mode hardcodes loopback. Leave site indexing, UPI, WhatsApp, payment, Supabase browser keys and all other optional environment inputs unset.

After authorization, prepare each candidate as `vercel.json` in its corresponding app root in an isolated release copy. Replace only `https://phase6-api.invalid` with the exact verified HTTPS API origin. The reserved placeholder cannot serve traffic. Review the resulting diff and obtain release approval before use. Do not overwrite an existing configuration. Keep [Git deployments disabled](https://vercel.com/docs/project-configuration/git-configuration) and staging protection enabled. Use [external rewrites](https://vercel.com/docs/routing/rewrites) for same-origin `/api/v1/*` requests. API paths bypass the SPA fallback. Static files should resolve from the build output. Both candidates restrict connections to the current origin and mark the staging sites noindex. No public promotion should use these staging settings unchanged.

## Smoke checks and rollback

- Verify TLS, hostname ownership and staging access restrictions before sending credentials. Validate both static assets and direct deep links, product detail and browser Back, guest redirects, protected admin URLs and all five roles. Check images and fonts. Confirm every API response is uncached, including 401, 403 and 503. A missing API route must not return the SPA.
- Check method, query, body, Origin, Authorization, X-MRCAS, Cookie and Set-Cookie forwarding with authorized synthetic tests. Verify host-only Secure, HttpOnly, SameSite=Lax shopper cookies. Test IP attribution and rate limiting behind both proxies. Confirm logout replay fails across backend instances. Validate negative business paths without submitting real transactions. Require no payment, messaging or booking activity.
- On failure stop tester ingress, disable the candidate routes and keep providers off. Preserve logs without tokens or private data. Leave original production aliases untouched. With explicit authorization route staging back to its recorded working artifacts and compatible secret versions, or leave a new staging project inaccessible if it has no predecessor. Recheck health, account isolation and original catalogue and Storage counts. Retain additive data structures. Separate database reconciliation and rollback require fresh approval.
