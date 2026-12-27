# Release and recovery runbook

## Local integration

Use Node 24. Keep the private staging files described in [publishing](publishing.md) outside version control. Check the environment examples in server, client and admin. For a fresh checkout install all three lockfiles with npm ci in the respective folders. From the repository root use separate terminals.

```powershell
npm.cmd --prefix client run build
npm.cmd --prefix server run marketplace
```

Open http://127.0.0.1:5052. The first launch adds the empty shopper_profiles table if missing. SQLite startup retains existing rows. Keep server/data outside the web root. For the separate admin portal use the default shared local data directory and run each command in its own terminal.

```powershell
npm.cmd --prefix server run staging:admin
npm.cmd --prefix admin run staging
```

Open http://localhost:5175. Admin saves can change staging. Publish only approved items. The document review workflow is local to staging administration. Check [publishing](publishing.md) for review steps and image visibility.

## Render preparation

1. Review all uncommitted and untracked dependencies together. Exclude credentials, real database files, temporary exports and private source documents. Keep auto-deploy off. Use render.yaml for one Node 24 API instance and the same-origin client. Use a persistent disk mounted at /var/data and MARKET_DATA_DIR=/var/data. Do not scale SQLite across instances. A new disk starts empty.
2. Configure SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY through server secret settings only. Keep ALLOW_DEMO_MODE=false and NODE_ENV=production. Set CORS_ORIGIN to exact comma-separated HTTPS storefront and admin origins without paths or trailing slashes. Keep client VITE_API_URL empty. Verify that the public HTTPS endpoint and proxy forward the correct origin and that the customer cookie is Secure and HttpOnly.
3. Host the admin bundle separately. Build from the repository root with npm --prefix admin ci --include=dev followed by npm --prefix admin run build. Publish admin/dist with a history fallback to /index.html. Set VITE_API_URL to the API HTTPS origin followed by /api/v1 and VITE_CUSTOMER_URL to the storefront HTTPS origin before building. Connect it to the same API instance and disk as the customer site.
4. Customer login uses local SQLite and has no email recovery provider. Administrators use Supabase Auth. The current admin password reset request relies on the Supabase project Site URL. Configure a controlled HTTPS recovery handler and exact redirect allowlist before enabling real recovery mail. No hosted recovery callback was verified. Keep test and production projects separate.
5. Verify /api/v1/health, /api/v1/storefront, authorized admin access, cross-account denial, upload permissions, service availability, blocked dates, logout and persistence after restart in an isolated staging environment. Do not enable payment processing. Obtain release approval before deployment.

## Backup, rehearsal and rollback

Keep archives on encrypted, access-restricted storage. The full SQLite backup contains personal data and credential hashes. Never place it or any generated files in a repository, web directory or browser bundle. From the project root choose a fresh private destination.

```powershell
$backup = Join-Path $env:LOCALAPPDATA ("MRCAS-backups/" + (Get-Date -Format yyyyMMdd-HHmmss))
node server/src/scripts/prepare-market.mjs server/data/development.sqlite $backup
```

For a hosted snapshot select the actual persistent market.sqlite source. The tool uses the SQLite online backup API, checks integrity and foreign keys, and produces counts and an identity template. Protect sessions in the backup. Never transfer sessions or passwords to Supabase Auth.

Before any remote change, obtain a recoverable Supabase backup covering PostgreSQL, Auth and Storage objects. Restore to an isolated project and verify schema versions, extensions, triggers, RLS grants, row counts and object checksums. A service key alone is insufficient to attest to a complete restore. No remote restore was performed here.

The current public.customers schema requires unique phones. SQLite shoppers have unique emails and optional profiles. The existing service_bookings table references product IDs and broad slots, while SQLite uses styling IDs and exact local times. Preserve exact times, status and original references. Keep legacy guest requests unowned pending manual verification. Resolve reused numbers and unmatched products manually.

Use an approved invitation or recovery process and independently verify each identity. Map each source shopper UUID to exactly one verified Auth UUID in a private copy of identity-template.json. Use a fresh second destination and provide the verified mapping as the third argument to the preparation script. It produces private-stage.json without sessions, salts or password hashes.

The SQL in supabase/proposals/market-stage.sql is a rehearsal only. Load the JSON texts from private-stage.json and counts.json into psql variables stage_json and counts_json in a protected session on a clone. Disable query and console logging of sensitive values. Never pass real payloads as command-line arguments. The proposal validates ownership, product and service links and table totals, then rolls back. Raw staging is denied to browser roles. The owner-read policy is a proposal with no live grants. Test signed-in customers, admins, anonymous access and service roles against the actual clone before any future cutover.

No cutover script runs at startup. Keep SQLite authoritative until approval. At cutover freeze writes, take final snapshots, reconcile counts and totals and compare each ownership mapping. If any check fails abort the transaction and keep the previous app and disk. After a committed cutover, freeze both sides, archive intervening writes, restore the previous release against a verified separate copy and reconcile all new writes before reopening. Never overwrite the original disk or reset a shared database.
