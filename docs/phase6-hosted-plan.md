# Phase 6 hosted integration review

**Approval pending.** This is a review plan for `mrcas-bazaar-staging`. No SQL in this document changes a hosted database. Obtain explicit approval before each hosted schema, extension, role, grant, policy, bucket or data change, and separately before deployment. Keep checkout, bookings, custom work, payments, messaging and real submissions closed. The eventual fulfilment scope is delivery and COD only.

## D1.6.4 recovery and preservation gates

### Local evidence and operator command

The SHA-256 sidecars match both archives. The database manifest and recovery receipt are present. Database data recovery verified 54 tables including 17 public tables, 17 products, 22 media links, 3 categories, 1 linked admin, 28 object records and 3 buckets. The operator reported Storage recovery of 28 product-media objects and zero objects in the other two buckets. The Storage manifest is inside the ciphertext. Do not run either backup again for this check.

From the workspace root run the following in a private terminal.

~~~powershell
powershell.exe -NoProfile -File .\server\src\scripts\rehearse17.ps1
~~~

Enter the existing database passphrase followed by the existing Storage passphrase. The script rechecks the pinned hashes and decrypts both in memory. It compares object identities, paths, byte lengths, ETags if present, MIME types, decoded images and SHA-256 hashes. It starts an isolated PostgreSQL 17.12 instance only in a restricted temporary folder protected by verified BitLocker or EFS. It requires the temporary 17.12 binary directory named in the wrapper and the installed PostgreSQL 18 archive tools. Stop on missing encryption, version drift, mismatches, incomplete cleanup or any restore error. Never redirect it to another database.

The native rehearsal requests all archive sections including policies and ACLs with a local non-superuser loader. It substitutes non-login roles and excludes ownership, tablespaces, publications and subscriptions. Managed extensions, exact ownership, role membership, provider defaults, Auth services and Storage enforcement still need an isolated provider-equivalent check. See the [PostgreSQL archive restore reference](https://www.postgresql.org/docs/18/app-pgrestore.html) for restore options. A synthetic native 17.12 recovery verified tables, a primary key, check constraint, extension, RLS, policy, ACL and row. The separate synthetic migration test verified rollback, least privilege, catalogue sync and session removal. Do not treat these results as an actual managed restore.

### Required before any change

1. Verify the source project, TLS certificate, archive hash and encrypted database and Storage manifests. Record snapshot times, coverage and any write activity between snapshots. Freeze changes before cutover and reconcile any differences. A logical dump alone cannot establish Storage byte coverage or preserve all provider settings and cluster roles.
2. Restore only into an isolated disposable target. Check all table data, constraints, indexes, grants, functions, triggers, RLS policies, identity links and Storage metadata against the source inventory. Separately recover the encrypted object payloads, compare every key, size and SHA-256, and verify bucket visibility and access rules. Never route the rehearsal backend to hosted Auth, Storage or payment providers. Missing provider extensions or role definitions mean partial coverage. Record each omission.
3. Compare counts and protected per-table fingerprints before and after every approved phase. Preserve the 17 existing public tables including 17 products, 22 product media entries, 3 categories, 1 administrator and its original Auth identity. Customers, orders, order items, service bookings, custom requests and makers were reported empty. Investigate drift without removing records. Preserve private `custom-references` and public `product-media` and `site-assets` including their policies. Never infer object counts from media row counts.

### Read-only preflight

Run only in the intended project over verified TLS. Save results privately. Enumerate all existing tables and role collisions, including unexpected overloads. Compare full column types, ACLs, default privileges and role memberships in an isolated review. Stop if the project differs, a proposed object already exists, required rights are absent or an existing grant would leak access.

~~~sql
BEGIN READ ONLY;
SELECT current_database(), current_setting('server_version'), current_user;
SELECT table_name FROM information_schema.tables
 WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1;
SELECT (SELECT count(*) FROM public.products) products,
       (SELECT count(*) FROM public.product_media) media,
       (SELECT count(*) FROM public.categories) categories,
       (SELECT count(*) FROM public.admin_users) admins;
SELECT to_regnamespace('bazaar'), to_regclass('auth.sessions');
SELECT column_name, data_type FROM information_schema.columns
 WHERE table_schema = 'auth' AND table_name = 'sessions'
   AND column_name IN ('id','user_id','not_after');
SELECT rolname, rolcanlogin, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb
 FROM pg_roles WHERE left(rolname,7) = 'bazaar_';
SELECT oid::regprocedure FROM pg_proc
 WHERE pronamespace = 'public'::regnamespace AND proname = 'admin_session_active';
SELECT name, installed_version FROM pg_available_extensions WHERE name = 'btree_gist';
SELECT b.id, b.public, count(o.id) FROM storage.buckets b
 LEFT JOIN storage.objects o ON o.bucket_id = b.id GROUP BY b.id, b.public ORDER BY 1;
ROLLBACK;
~~~

## Reviewed SQL dependency order

Files live in [server/sql](../server/sql). The first seven target a fresh private schema. Exclude proposal 008 and any initialization or seed script. Do not apply the scripts blindly to hosted Supabase.

| Order | File | Required conditions and effects |
|---|---|---|
| 1 | `base.sql` | Requires absent `bazaar`. Creates the schema, shopper tables, inventory, scheduling, design requests, constraints and date helper. |
| 2 | `payments.sql` | Requires shoppers. Supplies the reservation tables referenced by runtime grants and the stock function. Creating tables does not authorize payment operations. |
| 3 | `reset.sql` | Requires shoppers. Creates RLS-enabled password resets. |
| 4 | `photos.sql` | Requires design requests. Creates RLS-enabled reference metadata only. Steps 2–4 are independent after step 1. |
| 5 | `runtime.sql` | Requires steps 1–4 and the runtime role. Grants access and creates two cross-account policies. Contains its own transaction. |
| 6 | `constraints.sql` | Requires appointments, the date helper and the available PostgreSQL 17 [btree_gist extension](https://www.postgresql.org/docs/17/btree-gist.html). Verify the approved extension schema and operator class visibility. Adds the confirmed-booking overlap exclusion. |
| 7 | `inventory_sync.sql` | Requires inventory, payment orders and four pre-provisioned roles. Adds two restricted definer functions. Independent of step 6 after step 5. |
| 8 | `admin_session_active.sql` | Independent of steps 1–7. Requires Supabase `auth.sessions`, UUID id and user_id, timestamp not_after, and anon, authenticated and service_role. Adds only the reviewed public RPC. Contains its own transaction. Required before enabling hosted admin login. |

Additional COD proposal after step 7 and before step 8: `cod_orders.sql` creates private delivery-only COD history. It grants selected read columns to the runtime and no writer.

Use PostgreSQL 17 with matching extensions to rehearse the complete sequence. The native harness runs steps 1–7 as a local cluster administrator. Repeat with the proposed non-superuser migration identity and test step 8 against synthetic Auth data. A PostgreSQL 18 pass alone cannot prove hosted permissions or provider compatibility. Check NULL and missing required JSON keys separately because SQL CHECK constraints can accept unknown results.

## Proposed role and grant boundaries

Use new NOLOGIN groups with no superuser, CREATEDB, CREATEROLE, replication or BYPASSRLS privileges. Issue separate restricted login identities only where required. Verify effective inherited privileges, default grants, PUBLIC access and search paths. Keep `bazaar` outside the exposed API schemas and reject direct anonymous and authenticated access.

| Principal | Scope |
|---|---|
| Migration operator | Controlled, time-limited owner access. Own the schema and private tables separately from the application. Must be able to transfer the two inventory functions to the definer role under [PostgreSQL 17 ownership rules](https://www.postgresql.org/docs/17/sql-alterfunction.html). |
| `bazaar_owner` | Inventory function owner only. No application membership. Step 7 grants table access and temporary schema CREATE. Verify CREATE is removed and the schema is owned by a different principal. Review narrowing payment reads to items/status and inventory writes to used columns. |
| `bazaar_runtime` | Express login inherits only this group's application privileges. No ownership, DDL, sync, stock adjustment function, direct Auth or Storage grants. Never put a migration or provider administrator login into MARKET_DATABASE_URL. |
| `bazaar_catalog_sync` | Dedicated worker with restricted product/category columns, inventory IDs and execution of sync_inventory_metadata. Two named SELECT policies permit reconciliation of inactive rows. |
| `bazaar_admin_stock` | Schema USAGE and execution of set_inventory_physical_stock only. Keep disconnected from the demo. |
| Admin session RPC | Dedicated restricted definer with only required Auth reads if supported. Verify the owner can actually see the necessary sessions under provider RLS. Service role only for API execution. No service key in browsers. |

**Grant review required before approval.** Step 5 gives the runtime writes to payment, reset, photo, booking, design, schedule and stock data. Its reset/photo policies permit access across accounts. Use the proposed preview-grants.sql subset covering shopper registration/login, sessions, profiles, cart, wishes and required reads. Withhold inactive feature writes. The shopper row lock requires a column UPDATE grant. A trigger rejects identity changes. Check readiness and API queries under that subset and deny ingress writes until authorized. Do not grant the full file and assume feature flags enforce database least privilege. Explicitly inspect all function ACLs including Supabase default grants. Restrict execution of private helper functions to their necessary callers. Verify no untrusted role can CREATE in a definer search path. Follow [Supabase function privilege guidance](https://supabase.com/docs/guides/database/functions).

## Cutover and rollback

1. After backup, restore evidence and written authorization, record the reviewed script hashes, role/grant manifest, extension location, operator, freeze window and recovery point. Use an isolated migration connection with stop-on-error and bounded statement and lock timeouts. No API traffic during migration.
2. Use the [review generator](../deployment/phase6/prepare.mjs) from the workspace root. Run `node deployment/phase6/prepare.mjs` to print the candidate without connecting. It requires PostgreSQL 17, a clean role/schema namespace and the preserved baseline. It composes one transaction, removing the inner transaction markers from the COD and RPC files. It provisions five NOLOGIN groups, uses btree_gist in extensions, applies steps 1?4, replaces step 5 with [preview grants](../deployment/phase6/preview-grants.sql), applies 6?7, adds [COD history](../server/sql/cod_orders.sql), then applies 8 with a dedicated session reader. It ends with ROLLBACK. No separate runtime.sql or duplicate initialization. Verify the migration operator can manage those groups, grant the required Auth columns and create functions, that the extensions schema exists, and that RLS permits the restricted reader. Stop if any grant, default ACL, extension or ownership differs from the review.
3. Even a hosted rollback rehearsal needs explicit authorization. Only after signed schema and role approval, save a reviewed copy outside Git, replace only the final ROLLBACK with COMMIT, record its SHA-256 and review that final diff. Use a separate verified staging connection with psql -X -W -v ON_ERROR_STOP=1 -f and the approved file. Never supply a password on the command line. Inspect the preflight again after commit and compare all existing counts, IDs and object fingerprints. Provision independent restricted login credentials through a separate authorized secret-management step, granting each only its one group. Do not grant the web login any sync or stock group. Keep traffic blocked. Before any import, compare the entire source catalogue to a dry-run mapping by immutable ID, including inactive and deleted records. Reconcile missing products explicitly. Preserve customer IDs, password hashes, salts and expiry units when authorized. Quarantine ambiguous ownership. Never auto-link shopper identities to Auth by phone or email. No imported active sessions.
4. On any failure stop and roll back the open transaction. Keep committed additions isolated and unused. Do not rerun partially applied files. Disable new application access and revert to the last approved maintenance or local demonstration configuration. Keep admin access unavailable if session verification fails. Never re-enable a version accepting revoked tokens. Record any post-snapshot writes and reconcile them in isolation. Obtain separate approval for revoking newly added memberships or grants and any further repair. Never drop the hosted schema, extension, bucket or existing identity, restore over staging or replace public tables.

## Acceptance matrix for an authorized isolated environment

Use synthetic fixtures only. Record status codes and aggregate checks without tokens, cookies, object paths or customer details. All HTTP paths below are relative to `/api/v1`.

* **Admin revocation.** Use [the two-instance harness](../deployment/phase6/check-admin.mjs) only with approved staging origins, synthetic credentials from an authorized runner and a controlled restart callback. Confirm direct RPC denial for anon and authenticated, success only for matching active sessions via service role, and false for wrong user, absent or expired sessions. For each of the five roles create two independent synthetic logins. Verify allowed reads and denied modules, POST `/admin/auth/logout` on instance A and replay the first credential against `/admin/auth/me` and protected resources on B and after restart. Require 401, with the second session still valid. Verify provider sign-out failure reports failure and RPC unavailability never authorizes access. See [Supabase session lifetime](https://supabase.com/docs/guides/auth/sessions).
* **Inventory.** After separate authorization use the dedicated sync worker with INVENTORY_SYNC_DATABASE_URL and MARKET_CA_PEM and run `node server/src/scripts/syncInventory.mjs --expected-products=17` for a read-only dry run. Only a separately approved data import may add --apply. No startup sync. Reconcile again at IST offer boundaries. Validate ID, name, stock_qty, decimal price, offer fields and IST dates, status, type, deleted_at, sizes and colours. Test an initial 10 units at ₹200, ₹150 eligible offer, then metadata resync with stock 99 and expired offer. Expect stock 10 and price 20,000 paise. Validate archived/deleted/invalid-price deactivation, date rollover, missing-row reconciliation, variant matching and duplicate sync. With two synthetic pending units, setting physical stock to 7 must leave 5 available. Reject 1 and negative inputs. Test concurrent updates and cross-role denial. No gateway calls.
* **Storage.** The photo route now requires the existing private custom-references bucket. The historical photos.sql bucket comment is superseded. Keep uploads disabled until the existing private bucket is confirmed WebP-only with a 5 MiB limit, direct browser access is denied and operational approval is granted. Never rename, repurpose or change access to existing buckets. On a disposable copy test direct access denial, owner-only reads, other shopper denial, permitted staff reads and Accounts denial. Check private no-store headers, WebP normalization, UUID names, spoofed content and over-5-MiB rejection, replacement and cleanup retry using test doubles. With submissions disabled, uploads and deletes must be blocked.
* **Customer persistence.** Use two independent cookie jars, JSON requests with `X-MRCAS: shop` and synthetic accounts. Exercise `/customer/register`, `/customer/login`, `/customer/profile`, cart, wishlist and `/customer/session`. Verify ownership after reconnect and backend restart. Check cross-account edits, logout replay, expiration, wrong CA, missing database access and absence of local fallback. The adapter uses verified TLS, a query-free dedicated URI and a six-connection pool per process. Confirm only approved records persist. History reads private COD orders by session shopper. Preview has no writer grant or injected writer. Require separate authorization for any checkout wiring, shipping fee or phone provider.
* **Preview.** Verify disabled checkout, payments, custom requests, bookings, private uploads, real mail and SMS. No pickup or external order submission. Repeat the preservation gate before requesting deployment approval.
