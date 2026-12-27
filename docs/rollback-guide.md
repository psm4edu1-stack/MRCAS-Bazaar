# Stage 9 recovery guide

Current private root is `server/data/stage9/<SNAPSHOT_TIMESTAMP>` (placeholder `<PRIVATE_STAGE9_ROOT>`). The verified API export is `<CLOUD_EXPORT_DIR>`. Any earlier incomplete cloud directory must not be used. Never publish these folders, the archive, the database, temporary PostgreSQL clusters or any mapping file. No connected rollback is required for 9A.

## Local recovery rehearsal

~~~powershell
Set-Location '<REPO_ROOT>'
$root='server/data/stage9/<SNAPSHOT_TIMESTAMP>'
python server/src/scripts/restore-check.py $root
python server/src/scripts/stage9.py $root --rehearse
~~~

The first command verifies local.json, extracts source.zip to a fresh restricted directory, validates its contents against files.json, uses SQLite backup to reconstruct the local database and compares SQL dumps, foreign keys and integrity. The second creates a separate cluster, rolls back schema plus import, checks absence of the schema, injects an abort during a second import and verifies restart. Never run a restored server from a backup without isolating credentials. The backup includes prior environment files and dependency lockfiles. Dependencies and generated builds are recreated with npm.cmd ci in each package then the build commands in migration-plan.md.

## Native backup required before approval

With authorized direct PostgreSQL access use a verified TLS connection, the dashboard-provided CA, approved PGHOST, PGUSER, PGDATABASE and protected PGPASSFILE. Never put credentials in commands. Capture public application definitions, grants and rows and review for additional schemas. These commands are pending and must use a fresh directory for each run.

~~~powershell
$env:PGSSLMODE='verify-full'
pg_dump -w -Fc --schema=public --file="$root/public.dump"
if ($LASTEXITCODE) { throw 'Backup failed' }
pg_restore --list "$root/public.dump"
Get-FileHash "$root/public.dump" -Algorithm SHA256
# Only on a separately verified empty Supabase recovery project with dependencies
pg_restore --exit-on-error --single-transaction --dbname=$env:RECOVERY_DATABASE --host=$env:RECOVERY_HOST "$root/public.dump"
~~~

Check recovery host and database variables are set and different from the source. Restore managed dependencies and roles first using supported provider procedures. Include bazaar in future post-cutover dumps. Verify functions, triggers, grants, policies, storage bucket rules, indexes, row digests, sequences, Auth provider configuration, redirect allowlists, users, MFA and role mappings in an isolated recovery project. Use provider backup or point-in-time recovery where available. Recreate bucket configuration, then restore object bytes by original key from objects.json, verify content hashes and permissions. The REST export lacks credentials and managed Auth recovery data. See [Supabase backups](https://supabase.com/docs/guides/platform/backups).

## Decision and reversal

Freeze writes before the final export. Record a cutoff, map and application version. Stop for any permission failure, unexpected catalogue change, missing record, invalid identity, scheduling conflict, auth failure or failed recovery. Before commit execute ROLLBACK in the same transaction. After commit with no new writes keep the new schema isolated, disable the new route, restore prior application configuration using the verified source copy and retest on the intact local database. Require fresh sign-in. Do not restore revoked sessions.

If writes have resumed, first freeze again and export all changes including deletes with a reliable change ledger. Archive the new database and identity map. Reconcile by immutable owner and entity IDs, preserve newer carts, saved items, profile edits, service availability, bookings and references. Resolve conflicts manually, validate against both snapshots and obtain owner sign-off before reopening. New Auth-only users require a supported account recovery process. Never copy hashes back. Without a tested reverse importer and a write ledger keep maintenance mode active and repair forward. Neither is implemented today.
