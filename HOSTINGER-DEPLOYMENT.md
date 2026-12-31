# Hostinger | optional restricted staging rehearsal

Primary deployment remains Vercel, Render and Supabase. Nothing here authorizes a purchase, live migration or public release. Use only on a fresh dedicated Ubuntu 24.04 x86-64 VPS after approval, with recovery console access. These commands run as root in one Bash shell. Keep DNS separate from existing production. Replace uppercase placeholders privately. Stop on any failed command.

## College acceptance before provisioning

No plan is certified. Confirm dedicated administrator access, the OS and architecture above, systemd, inbound HTTPS, private PostgreSQL 17, outbound TLS, enough disk for an isolated restore, off-host encrypted backups and console rollback. Verify the workload on representative traffic before sizing. Keep Supabase Auth and Storage under college control throughout the rehearsal.

One college-owned DNS zone can host separate shop, admin and API names. The rehearsal uses the restricted configuration below. Before any public cutover, require a separate review of virtual hosts, DNS records, TLS renewal, exact origins, API proxy order, session cookies and admin reset redirects. Do not transfer Render credentials or its database URL into the peer-authenticated VPS profile.

College IT must demonstrate independent backup retrieval, restore, monitoring alerts, rollback and credential rotation. Assign owners for certificate expiry, database capacity and security updates. See [college transfer and operations](FINAL-HANDOVER.md#college-transfer-and-operations) for account transfer, sender verification, policy sign-off and separate activation gates. A local restore cannot close the Supabase provider recovery gate.

## 1. Install and build

Use a read-only GitHub deploy key. Verify the [Node 24.16.0 Linux x64](https://nodejs.org/en/download/archive/v24.16.0) tar.xz digest independently against the signed SHASUMS256.txt and review security updates before installation. The installer pins the [PostgreSQL Apt key](https://www.postgresql.org/download/linux/ubuntu/).

```bash
set -euo pipefail
umask 077
apt-get update && apt-get install -y git
git clone -b integration/phase6-combined --single-branch git@github.com:psm4edu1-stack/MRCAS-Bazaar.git /root/bazaar
cd /root/bazaar
REV=$(git rev-parse HEAD)
test "$REV" = 'APPROVED_COMMIT'
D=deployment/hostinger
CUSTOMER=APPROVED_TEST_HOST
ADMIN=APPROVED_ADMIN_TEST_HOST
bash "$D/host.sh" install VERIFIED_NODE_SHA256
bash "$D/host.sh" firewall CURRENT_SSH_PORT
ufw status verbose
bash "$D/host.sh" build "$REV" "https://$CUSTOMER"
R=/opt/mrcas/releases/$REV
```

Keep the existing SSH session open and verify a second login. Limit SSH to trusted addresses at the Hostinger firewall. Expose only SSH, HTTP and HTTPS. Confirm PostgreSQL listens on loopback and local sockets use peer authentication. Never expose 5432 or 5050. Use a clean Git checkout on Linux with LF endings.

## 2. Recovery and database gate

Stop until managed recovery approval, data handling clearance and separate role/schema authorization. Use a disposable authorized source copy. The reader must see the full approved snapshot of all 17 public tables. PostgreSQL row_security=off raises an error when policies would filter the export. It grants no extra rights. Never give the API or migration login elevated privileges to work around a denial. Resolve source visibility with the provider. A pre-existing cloud bazaar schema, unexpected SQLite tables or incompatible rows require separate reconciliation.

Use the existing prepare-market.mjs snapshot on the authorized source workstation, with no identity map. Securely transfer snapshot.sqlite and the verified Supabase CA to a private location. Verify their SHA-256 digests before use. Never use demo fixtures or raw SQLite files with uncheckpointed WAL.

```bash
bash "$D/host.sh" database-approved
I=/var/lib/mrcas-import
install -o bazaar_owner -m600 /root/snapshot.sqlite "$I/snapshot.sqlite"
install -o bazaar_owner -m600 /root/source-ca.pem "$I/ca.pem"
install -m600 /dev/null /etc/mrcas/source.env
sudoedit /etc/mrcas/source.env
```

Set SOURCE_CA=/var/lib/mrcas-import/ca.pem and SOURCE_URL=postgresql://bazaar_export.PROJECTREF:ENCODED_PASSWORD@VERIFIED_MUMBAI_SESSION_POOLER:5432/postgres. Keep the file root-only. Use a short-lived authorized source credential. Never pass it on the command line.

```bash
import_market() {
  systemd-run --wait --pipe --collect --uid=bazaar_owner -p EnvironmentFile=/etc/mrcas/source.env \
    /usr/local/bin/node "$R/server/src/scripts/vps-migrate.mjs" "$1" mrcas_stage "$I/snapshot.sqlite"
}
import_market rehearse
```

Compare all counts, IDs, product/media linkage, verified stock and prices against the frozen source. All stock stays inactive. SQLite sessions are excluded. Source JSONB rows are private snapshots, not automatic conversions of historical orders into COD orders. Auth, Storage and admin roles remain with Supabase. Confirm the source has not changed. Only with separate permanent staging import approval:

```bash
import_market approved-import
runuser -u bazaar_owner -- node "$R/server/src/scripts/vps-migrate.mjs" verify mrcas_stage
```

## 3. Protected preview only

Use approved isolated Supabase keys. Preserve all disabled flags. No remote MARKET_DATABASE_URL. The server uses Linux peer authentication, the restricted bazaar_api role and port 5050 on loopback. Point only the test DNS A records to the VPS. Confirm DNS and authorization for certificate issuance. Do not use production domains.

```bash
install -m600 "$D/api.env.example" /etc/mrcas/api.env
sudoedit /etc/mrcas/api.env
bash "$D/host.sh" activate-approved "$REV"
bash "$D/https.sh" "$CUSTOMER" "$ADMIN" TESTER_IP CERTIFICATE_CONTACT_EMAIL
curl -fsS "https://$CUSTOMER/api/v1/health" # run from approved tester IP
```

From the allowed IP verify both SPA refreshes, catalogue images and no writes. Verify 403 outside the allowlist. Nginx allows selected reads only. Admin login, checkout and bookings are deliberately unavailable. For a NEW isolated project only, after explicit first-admin approval and independent inbox ownership verification, run once with a single operator:
`bash "$D/first-admin.sh" approved-first-admin APPROVED_PROJECT_REF`. It reuses the existing Supabase bootstrap, creates an email-confirmed account and does not replace an existing super admin. Verify identity and active role privately. Never run on the existing college project.

## 4. Backup and rollback

Use an independently generated age recipient. Retain the private identity off-host. Use only its public recipient on the VPS.

```bash
sudoedit /etc/mrcas/recipients.txt
bash "$D/backup.sh" backup
systemctl enable --now mrcas-backup.timer
systemctl list-timers mrcas-backup.timer
```

Monitor nightly jobs, disk capacity and checksum receipts. Copy encrypted backups and checksums to independent approved storage. No automatic deletion. Back up Supabase Auth and Storage separately. On an authorized isolated recovery machine with the same roles, installed release and privately mounted age identity:
`bash "$D/backup.sh" restore-isolated YYYYMMDDHHMMSS.dump.age /run/private/identity`.
It restores only into a newly named database and compares the immutable import receipt. No traffic switches. Keep writes frozen. To return to an existing compatible release use `bash "$D/host.sh" rollback PREVIOUS_APPROVED_COMMIT` and repeat health checks. If incompatible, stop mrcas and reconcile offline. Never overwrite source data.
