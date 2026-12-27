# Stage 9 operator instructions

## Current boundary

Only local rehearsal is approved. The runtime still uses the original Express routes. No automatic fallback or dual writes. The schema in supabase/proposals/008_market.sql is outside auto-applied migrations. The isolated harness is built for PostgreSQL 18, Python 3.14 and Node 24. Use the application root, never the demo folder. Use the existing two private staging configuration files. Do not run these steps in an elevated shared session.

~~~powershell
Set-Location '<REPO_ROOT>'
npm.cmd --prefix client run build
npm.cmd --prefix admin run build
npm.cmd --prefix server run marketplace
# Separate terminals from the same root for the existing admin portal
npm.cmd --prefix server run staging:admin
npm.cmd --prefix admin run staging
~~~

Customer http://127.0.0.1:5052/shop and administrator http://localhost:5175/products. Never point development at production.

## Fresh backup and rehearsal

~~~powershell
python server/src/scripts/backup.py
# Use the exact new UTC directory printed above.
$root = 'server/data/stage9/<SNAPSHOT_TIMESTAMP>'
node server/src/scripts/cloud-backup.mjs $root
if ($LASTEXITCODE) { throw 'Incomplete backup' }
python server/src/scripts/restore-check.py $root
python server/src/scripts/stage9.py $root
python server/src/scripts/stage9.py $root --rehearse
~~~

For an existing verified backup skip both backup commands. The cloud command requires the private Stage 8 post-check snapshot for origin and row comparison. Intentional later catalogue changes must be investigated and rebaselined with approval. Never revert those records to make a check pass. Each cloud run creates a distinct directory. Discard incomplete runs from consideration. Keep the snapshots on encrypted storage with owner-only permissions and an approved retention schedule. Do not expose server/data through a static route.

The no-flag audit reads local backup files only. The rehearsal creates a new loopback-only PostgreSQL cluster with random credentials and stops it after testing. Protected test clusters remain inside the backup folder. Auth users and JWT subjects are simulated. No real mail or managed writes. Primary-key inserts in batches of 100 run in one transaction. Restart the entire transaction after a failure. Field reconciliation rejects skipped or mismatched rows. Do not resume half a committed import.

~~~powershell
$env:PLAYWRIGHT_CORE="$env:TEMP\mrcas-ui-check\node_modules\playwright-core"
$env:TEMP=(Resolve-Path server/data).Path
$env:TMP=$env:TEMP
node --test client/src/services/storefront.test.js
npm.cmd --prefix server test -- --maxWorkers=2 --minWorkers=1 --testTimeout=60000 --hookTimeout=60000
node qa/storefront.mjs
node qa/stage9-admin.mjs
foreach ($app in 'client','admin','server') { npm.cmd --prefix $app audit --omit=dev }
~~~

Browser checks require installed Edge and playwright-core. The customer run adds isolated test records in a new temporary directory. The administrator harness proxies the built console to a local test fixture, so it does not test live CORS or a managed administrator.

## Identity and application cutover design

SQLite has no ownership verification flag. Its scrypt hashes and session digests never enter the transfer. Reserve normalized legacy emails before registration. Require explicit account claim, proof of inbox ownership with a one-use Supabase link, and independent proof of the original account such as successful legacy reauthentication or approved institutional review. Existing, ambiguous, administrator or conflicting matches require manual resolution. Compare verified Auth UUID and normalized email with the approved map. No default passwords, pre-verification, merging by phone, or direct writes to managed Auth. Bind a fixed HTTPS callback, PKCE verifier and one-use state to the requesting session. Validate the session server-side before password update. Rotate cookies and revoke old sessions at cutover. Rate-limit requests and never enumerate addresses. Test signup, login, logout, reset, redirect abuse, expiry and replay with the approved isolated mail sink first.

Map shoppers to members by unique legacy ID and verified owner UUID. Optional profiles retain name and phone. One logical cart per owner with unique product and JSON options. Preserve unavailable product references. Reject new invalid quantities and never reserve stock for a cart. Keep service IDs, references, unmodified JSON and appointment wall time in Asia/Kolkata. Convert explicit IST to UTC only at API boundaries if needed. A missing confirmed duration conservatively reserves that local day. Confirm cross-midnight business rules before launch. Scope new appointments to authenticated owners and set Pending on the server. Preserve local unavailable dates and design requests separately.

Before any switch, implement and test Express repositories for all customer mutations, saved-item removal, booking creation, service management and custom requests. Use one explicitly selected repository per deployment, preserve response shapes and validate roles server-side. No fallbacks. Wire verified Auth only during authorized 9B. Resolve concurrent date blocking and all JSON field allowlists before exposing any new interface.

## Future staging-only execution procedure — unauthorized now

1. Obtain separate authorization, verified native backups and recovery, a managed sandbox rehearsal and a write freeze. Repeat all audits with current source and target. Review generated SQL privately. Production has no execution mode.
2. Use the existing exporter only inside the restricted directory to get the keys for manual review.

~~~powershell
node server/src/scripts/prepare-market.mjs "$root/development.sqlite" "$root/identity-review"
(Get-FileHash "$root/development.sqlite" -Algorithm SHA256).Hash.ToLower()
~~~

3. A designated reviewer creates private reviewed-map.json at the snapshot root with scope staging, approved true, direct host db.PROJECTREF.supabase.co, source_sha256, owners mapping each legacy ID to a verified UUID, and proof_reviewed mapping each ID to true after evidence review. The prior cloud identity export must already contain confirmed matches. No secrets in the file. Verify the host against the platform dashboard, independent of the export. No such map exists today.
4. The following is a proposed operator procedure only. The packaging branch has no verified real mapping and has not been exercised against managed Postgres. Test it on an authorized disposable Supabase clone first. Supply the approved hostname, protected password file and CA certificate outside source control. Use a direct connection with verified TLS, no transaction pooler. The package is for a fresh schema only. Never replay after a successful commit. Verify previous success by comparing every row before deciding whether to retry.

~~~powershell
python server/src/scripts/stage9.py $root --prepare-staging
if ($LASTEXITCODE) { throw 'No verified package' }
$env:PGSSLMODE='verify-full'
$env:PGHOST=(Get-Content "$root/reviewed-map.json" -Raw | ConvertFrom-Json).host
$env:PGDATABASE='postgres'
$env:PGUSER='postgres'
# Only after separate permission to test against the selected clone
psql -X -w -v ON_ERROR_STOP=1 -v apply=false -f "$root/reviewed-staging.sql"
# Future approved staging import only after checking the rollback pass
psql -X -w -v ON_ERROR_STOP=1 -v apply=true -f "$root/reviewed-staging.sql"
~~~

Do not enable query logging of private payloads. SQL delivery is sensitive even when encoded. Stop on mismatched destination, active writers, unresolved identities, missing grants, errors, skipped validations or nonzero differences. A schema import alone never switches the running application.
