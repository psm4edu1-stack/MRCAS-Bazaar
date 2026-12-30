# Option A — Managed-Platform Recovery Exception Report (Staging Review Only)

**Status:** **PENDING HUMAN APPROVAL — FULL RECOVERY NOT MARKED PASSED**  
**Scope:** Staging review only (`mrcas-bazaar-staging`, ref `mkhhridvddijgsgshcam`).  
**Authoritative receipt:** `recovery-diagnostics-1798632627166.json` (`archiveSha256: 57f20975ad7267b0058919317c47633f46ebc7e3370d591d96bdf352448bac7e`, `approval: "closed"`).  
**Companion archives preserved unchanged:** `staging-1798601291095.dump.gpg` (`105,289 B`), `storage-1798602836817.gpg` (`3,278,648 B`).  
**Acceptance gate:** Existing `rehearse17.mjs` criteria remain **unmodified and closed**. This document records an explicit, evidence-based exception proposal without suppressing errors, falsifying receipts, or executing hosted migrations.

---

## 1. Verified Recovery Evidence (Application & Storage)

| Stage / Check | Result | Verified Metrics |
|---|---|---|
| **Encrypted archive integrity** | **Verified** | Both `.gpg` archives match their `.sha256` sidecars (no BOM/CR) and decrypt with original passphrases. |
| **Storage reconciliation** | **Verified** | **`28/28` objects** matched IDs, paths, byte lengths, MIME types, image decodes, and SHA-256 hashes (`product-media: 28`, `site-assets: 0`, `custom-references: 0`). |
| **Application restore (`recovery_loader`)** | **Verified (`clean: true`)** | Exit `0`, **`0` errors**, **`0` warnings** across `224` selected TOC entries. |
| **Public schema & definitions** | **Verified** | `17` public tables, **`147` definitions compared (`true`)**, `indexesReady: true`, `linkedAdmin: true`, `22` media entries, **`0` missing media**, `storageLinks: true`. |
| **UTC COPY row comparison** | **Verified (`identical: true`)** | **`18/18` tables identical**, `0` missing rows, `0` extra rows, `0` changed tables, `nullDelta: 0`, `duplicateDelta: 0`, `utcOnlyMatch: true`. |
| **Local-TZ vs UTC difference** | **Explained (zero data loss)** | `nativeZoneComparison` showed `6` tables (`46` missing / `46` extra text lines, `nullDelta: 0`, `duplicateDelta: 0`, `serializationCandidates: 6`), resolving to `0` differences under `PGTZ=UTC`. |
| **Baseline native restore** | **Expected drift (`status: 1`)** | `50` errors matching prior baseline receipt (`local_configuration: 4`, `managed_extension: 8`, `acl_permission: 38`) + `138` warnings (`46` revocation / `92` grant ineffective). |
| **Full native recovery** | **NOT passed (`status: 1`)** | `44` managed-platform errors (`managed_extension: 8`, `acl_permission: 36`) + `201` warnings (`101` revocation / `100` grant ineffective). |

---

## 2. Complete Classification of All 44 Native `recovery` Errors

**Application, data, constraint, index, RLS, or policy failures: `0`.** Every error originates from Supabase-managed platform internals that stock local PostgreSQL `17.12` with a non-superuser loader (`recovery_loader`) cannot reproduce:

| Group | Count | Error # / TOC IDs | Kind & Scope | Reason |
|---|---:|---|---|---|
| **Supabase Vault (`supabase_vault`)** | **8** | `#1` (`5`), `#2` (`4668`), `#5` (`3731`), `#10–#14` (`4770–4772, 4877–4878`) | `EXTENSION` (`-`), `COMMENT` (`-`), `TABLE DATA` (`vault`), `ACL` (`vault`) | Proprietary Supabase extension (`supabase_vault`) absent from stock PG `17.12`. |
| **Managed `DEFAULT ACL` (7 schemas)** | **24** | `#15–#17` (`2499, 2500, 2498`, `auth`), `#18–#20` (`2506, 2505, 2504`, `extensions`), `#21–#23` (`2509, 2508, 2507`, `graphql`), `#24–#26` (`2501, 2503, 2502`, `graphql_public`), `#27–#32` (`2491, 2492, 2490, 2494, 2489, 2493`, `public`), `#33–#35` (`2510–2512`, `realtime`), `#36–#38` (`2497, 2496, 2495`, `storage`) | `DEFAULT ACL` (`auth`, `extensions`, `graphql`, `graphql_public`, `public`, `realtime`, `storage`) | `ALTER DEFAULT PRIVILEGES` for provider roles requires superuser or original owner membership. |
| **Supabase `EVENT TRIGGER`s** | **6** | `#39–#44` (`3725–3730`) | `EVENT TRIGGER` (`-`) | Creating PostgreSQL event triggers requires superuser; managed directly by Supabase. |
| **Supabase `realtime` internal functions & ACLs** | **4** | `#3–#4` (`413–414`, `FUNCTION`), `#8–#9` (`4756–4757`, `ACL`) | `FUNCTION` & `ACL` (`realtime`) | Provider-owned internal functions and cascading ACL grants. |
| **Platform `extensions` & `pg_catalog` ACLs** | **2** | `#6` (`4702`, `extensions`), `#7` (`4738`, `pg_catalog`) | `ACL` (`extensions`, `pg_catalog`) | Requires superuser / catalog ownership. |
| **TOTAL** | **44** | **`8 + 24 + 6 + 4 + 2 = 44`** | — | **All 44 are managed-platform differences.** |

---

## 3. Explicitly Unresolved Limitations (Carried Forward)

Approving Option A for staging review **does NOT resolve or waive** the following platform-fidelity limitations:

1. **`supabase_vault` extension & secrets:** Vault schema, encrypted rows, and ACLs were not restored into stock PG `17.12`. Verify separately before relying on Vault-stored secrets.
2. **Original object ownership & role memberships:** Stand-in non-login roles were used (`originalOwners: false`, `roleStandIns: true`).
3. **Managed `DEFAULT ACL`s & `EVENT TRIGGER`s:** Not re-applied locally (`30` of the `44` errors).
4. **Replication configuration:** Logical replication / publications / subscriptions were not reproduced (`replication: false`).
5. **Production cutover:** A full provider-equivalent restore rehearsal (disposable Supabase project or Supabase Branch) remains recommended prior to any live production customer data migration.

---

## 4. Sign-Off Record (To Be Completed by Owner — Do Not Auto-Fill)

- Exception approved for **read-only / gated staging review only**: `[ ] Approved   [ ] Rejected`
- Owner name & date: `__________________________`
- Notes / conditions: `Keep MARKET_POSTGRES=false, DISABLE_PURCHASES=true, DISABLE_SUBMISSIONS=true until separate migration approval.`
