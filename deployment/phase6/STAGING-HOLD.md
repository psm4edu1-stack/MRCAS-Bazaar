# Staging hold

The revised UTF-8 candidate passed the authorized hosted rehearsal on 30 December. Both transactions rolled back with exit 0, zero warnings, and one btree_gist notice. SHA-256 0DBB9CD7F21D2DCF84946A1F251ABFEA44C6A6BB5A7BDC7D7D9CA94E52198544. Do not apply the legacy admin_session_active SQL. The revised candidate has no managed session grants. It checks the linked admin and expected business counts before and after rollback.

The protected static preview has no API. The proposed backend uses one instance with an in-memory admin session store. Restarts require sign-in. Require a dedicated staging admin test of password login, role removal, remote logout, expiry and replay before release. Verify provider refresh rate limits with normal parallel dashboard requests. The runtime cannot place orders. The separate WhatsApp channel migration has not been included or authorized. No transactions, service bookings or payments may be activated.

Provider metadata confirmed Vault, 17 public tables with RLS, 35 policies, logical WAL, one publication and no slots or subscriptions. This does not prove recovery parity. Retain the recovery hold until managed ownership, role memberships, policies, Vault data and replication are compared against an authorized isolated provider restoration.

PG17 automatically gives a non-superuser role creator ADMIN membership from the bootstrap superuser. Only that grant with SET and INHERIT both false is accepted. Rollback removes it. Require separate review of this administrative authority before any persistent installation.

## Runtime login proposal for separate approval

Run only after approved schema installation, from an authorized role administrator. The login starts disabled. In psql, set a generated secret using the password prompt before enabling LOGIN. Never place the secret in a file or command line.

```sql
CREATE ROLE bazaar_api_stage NOLOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 6;
GRANT bazaar_runtime TO bazaar_api_stage WITH INHERIT TRUE, SET FALSE, ADMIN FALSE;
ALTER ROLE bazaar_api_stage SET search_path = pg_catalog;
ALTER ROLE bazaar_api_stage SET statement_timeout = '10s';
```

Verify effective privileges before activation, including PUBLIC grants. Require only bazaar_runtime membership, no schema creation, ownership, session access, administrative RPC, stock functions, order writes or role switching. Use psql's password command for bazaar_api_stage and separately approve LOGIN. Confirm pooler support for this role and concurrent connections. The service must use schema-qualified SQL. Review statements requiring other search paths before activation.

## Deployment sequence after approval

1. Review the local SQL changes separately. The pushed chatbot commit excludes them. Confirm a dedicated Render service mrcas-bazaar-api and the integration/phase6-combined revision. Use deployment/phase6/render.yaml with auto-deploy off. Keep both disable switches true. Keep payments, private uploads and test mail off.
2. Set MARKET_DATABASE_URL in Render secrets using postgresql://bazaar_api_stage.mkhhridvddijgsgshcam:<percent-encoded-secret>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres and MARKET_CA_PEM from the verified CA. Use only matching staging Supabase credentials. Allowlist exact approved frontend HTTPS origins. Keep provider secrets server-side.
3. Verify TLS and /api/v1/health, restricted role, session expiry and rejected mutations. Stop if any check fails. Confirm separate Vercel staging projects for client and admin. Replace phase6-api.invalid in copies of both Vercel templates with the verified API origin. Build each with npm ci and npm run build, then deploy protected previews only after approval. Test deep links, HTTPS, cookies, authorization and transactions remaining blocked.
4. If checks fail, stop the staging service, disable the login under approval and restore the prior staging configuration. Leave the production alias and unrelated services unchanged. No production promotion or permanent migration is authorized.

## Minimum owner actions before transactions can open

1. Run the isolated provider restoration comparison for managed ownership, role memberships, RLS policies, Vault secrets and logical replication; sign off the verified backup/recovery evidence. Run `MRCAS_PG17_BIN=<PG17 bin> NODE_ENV=test node server/tests/commerce-postgres.mjs` on PostgreSQL 17 (a local PG18 disposable pass is not the formal gate).
2. Approve and apply the reviewed additive SQL (`deployment/phase6/transactional.mjs fresh|commerce|booking`) and grant the approved API login membership in `bazaar_commerce` and `bazaar_booking` in addition to `bazaar_runtime`, with `SET FALSE, ADMIN FALSE`. Approve one delivery policy in `bazaar.delivery_draft` (`active` and `approved=draft`) before any customer checkout.
3. Confirm Supabase Auth email recovery for administrators and exact HTTPS `CORS_ORIGIN` values for the customer and admin frontends; keep `VITE_RAZORPAY_TEST=false` and leave Razorpay/UPI/gateway/webhook credentials unset. No online payment credentials are needed for launch.
4. Only after 1–3 pass, flip the four Render switches to `DISABLE_PURCHASES=false`, `DISABLE_SUBMISSIONS=false`, `COD_CHECKOUT_ENABLED=true` and `ALLOW_COD_CANCELLATION=true` (with an explicit `CUSTOMER_CANCELLATION_STAGES` allowlist such as `Order Placed,Confirmed`). Verify end-to-end: customer registration → cart → COD quote → order → admin dashboard → status update → customer history/tracking → cancellation and stock restoration.
