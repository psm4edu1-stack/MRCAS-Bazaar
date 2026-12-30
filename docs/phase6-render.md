# Phase 6 Render API candidate

**Hold deployment.** This is an offline configuration for review. Keep the existing Render service, Blueprint, branch and secrets unchanged. The pending merge and untracked security files cannot be deployed from Git. The repository's [render.yaml](../render.yaml) still names `college-feedback`. Review the exact merged revision and obtain separate approval before any sync, push or deployment. Keep the interactive demo independent.

## Candidate settings

This example targets a separate, access-restricted staging API after approval. The actual service name, plan, ingress and revision need operator confirmation. No pre-deploy hook, migration, seed, background worker or persistent disk is required by this API. A Blueprint sync can create resources even with automatic deploys off. When updating an existing service, set each external value separately because Render skips `sync: false` entries on updates. See the [Render Blueprint specification](https://render.com/docs/blueprint-spec).

```yaml
services:
  - type: web
    name: mrcas-bazaar-api
    runtime: node
    branch: integration/phase6-combined
    rootDir: server
    autoDeployTrigger: "off"
    buildCommand: npm ci --omit=dev
    startCommand: node src/server.js
    healthCheckPath: /api/v1/health
    envVars:
      - key: NODE_VERSION
        value: ">=24.16.0 <25"
      - key: NODE_ENV
        value: "production"
      - key: MARKET_POSTGRES
        value: "true"
      - key: ALLOW_DEMO_MODE
        value: "false"
      - key: DISABLE_PURCHASES
        value: "true"
      - key: DISABLE_SUBMISSIONS
        value: "true"
      - key: COD_CHECKOUT_ENABLED
        value: "false"
      - key: RAZORPAY_TEST_ENABLED
        value: "false"
      - key: RESET_TEST_ENABLED
        value: "false"
      - key: PRIVATE_PHOTOS_ENABLED
        value: "false"
      - key: MARKET_DATABASE_URL
        sync: false
      - key: MARKET_CA_PEM
        sync: false
      - key: SUPABASE_URL
        sync: false
      - key: SUPABASE_ANON_KEY
        sync: false
      - key: SUPABASE_SERVICE_ROLE_KEY
        sync: false
      - key: CORS_ORIGIN
        sync: false
```

## External inputs and checks

- Use only the reviewed `deployment/phase6/render.yaml` candidate. The root Blueprint belongs to a different branch. Verify the actual service identifier before sync. The Git branch must be available on the remote before Render can build it.
- For the verified staging integration the shared session endpoint is `aws-0-ap-south-1.pooler.supabase.com:5432/postgres`. Recheck this against Connect for any new project. Use the dedicated login followed by a dot and the same project reference as the Supabase API. Port 6543 is transaction mode. A successful TLS handshake does not confirm login or inherited privileges.
- Use the platform's `PORT`, `RENDER` and HTTPS `RENDER_EXTERNAL_URL`. Production listens on all interfaces and includes the external URL in the origin check. Enter the customer and admin HTTPS origins as a comma-separated `CORS_ORIGIN` without wildcards, paths, trailing slashes or empty items.
- Set `SUPABASE_URL` to the staging project HTTPS origin. Use its distinct anon and service-role keys only on the API. Keep secrets out of Git, client builds, screenshots and logs. Omit initial administrator, demo, payment, SMS, mail and reset credentials, local modes and `MARKET_DATA_DIR`.
- Set `MARKET_DATABASE_URL` in the secret manager with the approved restricted login, URL-encoded credentials, verified pooler host, session port 5432 and database `postgres`. Use a pooler-qualified login for this project. The API does not issue `SET ROLE`. Verify inherited runtime permissions and the absence of ownership, privileged memberships, superuser and RLS bypass. Never reuse the backup login. Exclude query parameters, whitespace and fragments. Put the verified staging CA certificate contents in `MARKET_CA_PEM`, with actual or escaped newlines. [The pool](../server/src/store/postgres.js) enables certificate verification and allows six connections per process. Budget for overlapping revisions and the platform connection limit.
- Configure each browser site separately with `VITE_API_URL=/api/v1` and a same-origin reverse proxy for `/api/v1/*` before SPA fallback. Set the admin `VITE_CUSTOMER_URL` to the exact HTTPS storefront origin and customer `VITE_RAZORPAY_TEST=false`. No proxy rewrites were verified here. Preserve query, method, request body, Origin, Authorization, X-MRCAS, Cookie and Set-Cookie. Disable API caching. Check forwarded IP handling against Express's single trusted hop.

## Release gates

1. Require verified database and Storage recovery, approved schema and role changes, and a reviewed source revision. Verify the session RPC separately. [Startup and health](../server/src/routes/health.routes.js) probe ten private tables with a zero-row query and read public categories within 3.5 seconds. Missing schema or privileges block startup. A 200 cannot certify Auth, RPC, object access, write permissions or inventory parity.
2. After explicit deployment approval, limit staging access to approved testers. Keep a default-deny write policy at ingress including direct API access until scoped test writes are approved. CORS alone permits requests without Origin. The preview switches still allow customer registration, profile, cart and wishlist writes, plus authorized catalogue changes. Keep `COD_CHECKOUT_ENABLED=false`, `DISABLE_PURCHASES=true` and `DISABLE_SUBMISSIONS=true`: orders, bookings, custom requests, pickups, WhatsApp submission, all payment channels and messaging stay closed. Delivery-only and COD-only remain business rules. The server payment-mode options do not implement COD.
3. In the approved isolated environment, expect health 200 and no-store, foreign Origin 403, missing shopper mutation header 403, and disabled payments, orders and submissions to stay unavailable. Supabase Auth administrator password recovery stays reachable only when the provider's email recovery is enabled; no email is sent when it is not. Confirm no messages, charges, bookings or transactions. Verify that a dependency outage yields health 503 and that shutdown drains connections. Test only synthetic credentials and records with explicit permission.
4. Confirm shopper cookie `__Host-mrcas` is Secure, HttpOnly, SameSite=Lax, host-only and scoped to `/`. Verify admin bearer 401, disallowed role 403 and post-logout replay 401 across instances. The phone UI lacks an injected provider and the API accepts email/password. Keep SMS disabled. Admin endpoints using `getDemoStore()`, including order CSV, return 503 in Supabase mode. Verify hosted coverage independently of local role tests.
5. On failure, stop ingress and keep providers disabled. With approval, restore the last compatible reviewed revision and its secret references. Recheck health, access restrictions and preserved counts. Keep additive tables and objects intact. Never run database restore or schema rollback from Render.
