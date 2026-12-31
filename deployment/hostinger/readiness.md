# Bazaar integration checkpoint

Keep public deployment, transactions and hosted SQL on hold. The static archive is
`interactive-demo/publish/hostinger-demo.zip`. Build it after preparing the local
catalogue overlay using `npm.cmd --prefix interactive-demo run build` and
`python interactive-demo/pack.py --hostinger`. Keep all review files private.
Only the ZIP contents belong in a dedicated HTTPS document root that honours
Apache rewrite and header directives. Check CSP, a refreshed product deep link,
and denied API and admin paths. Revert by restoring the previous static tree.

## Hosting prerequisites

Record the plan, approved hostnames and isolated document roots, DNS and SSL
permissions, supported Node versions, persistent process supervision, build and
startup settings, private environment support, CPU, RAM and disk limits,
outbound TLS to PostgreSQL and HTTPS providers, SSH, VPS, Docker availability
and any Git auto-deployment. An SSH login alone does not prove API support.

Build the two frontends from the repository root with
`npm.cmd --prefix client run build` and `npm.cmd --prefix admin run build`.
Set VITE_CUSTOMER_URL to the approved HTTPS storefront origin for the admin build.
Serve separate dist roots, restrict admin access and proxy /api/v1 before each
SPA fallback. Serve fingerprinted assets with immutable caching and revalidate
index.html. Preserve secure cookies and the original HTTPS origin.

Use Node 24.16.0, server working directory and `npm start`. Use
docs/phase6.env.example with the actual process PORT, exact CORS origins,
restricted login, verified CA and TLS session pooler. Never upload local env files.
Require a successful /api/v1/health and both positive and negative permission
checks before routing traffic. Follow HOSTINGER-DEPLOYMENT.md for the separate
VPS rehearsal. Retain the last approved release and configuration for rollback.

## Data and authentication gates

The managed recovery gate requires an isolated provider restore with matching
owners, ACLs, roles, policies, extensions, triggers, sequences, replication,
Vault decryption continuity and original Storage bytes. Reconcile manifests and
application reads before approving any migration. If unavailable on this plan,
request a provider-assisted restore or eligible isolated target. A local SQL
rollback does not establish provider recovery.

Use the existing disabled production flags. The delivery draft requires the
india-flat-v1 tariff and separately approved serviceable PINs. Never backfill
historical totals. Keep old booking JSON and run the booking candidate only
after the base schema and historical import.

Phone OTP requires a separate customer-only Supabase Auth project, phone sign-in,
an approved SMS provider and Indian sender/template configuration. Set six digits,
expiry no longer than five minutes, at least 60 seconds between sends and
provider abuse limits. Disable test phone codes. Keep CUSTOMER_OTP_ENABLED=false
until approval, rehearsal of deployment/phase6/phone-identities.sql and verification
of SMS delivery, identity conflicts, logout and recovery. The candidate ends in
ROLLBACK. Preserve mappings on application rollback. Production submission
restrictions also disable OTP. The local challenge store requires one API process.
Use shared atomic throttling and challenges before horizontal scaling.
Existing mobile accounts require password proof. Email accounts never link by
profile phone alone. Keep administrator authentication separate.

Keep RESET_TEST_ENABLED=false. Confirm an approved sender domain, recovery URL
allowlists, restricted mail credentials and authorised test recipients before
hosted recovery tests. Verify Gemini credentials and model only server-side.
