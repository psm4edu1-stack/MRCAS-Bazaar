#!/bin/bash
set -Eeuo pipefail
umask 077
[[ $EUID == 0 ]]
export PATH=/usr/lib/postgresql/17/bin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
cd /var/backups/mrcas
verify(){
  runuser -u bazaar_owner -- node /opt/mrcas/current/server/src/scripts/vps-migrate.mjs verify "$1"
}
case "$1" in
backup)
  verify mrcas_stage
  out=$(date -u +%Y%m%d%H%M%S).dump.age
  [[ ! -e $out && ! -e $out.partial ]]
  runuser -u bazaar_owner -- pg_dump -h /var/run/postgresql -Fc --no-owner --exclude-table-data=bazaar.sessions mrcas_stage |
    age -R /etc/mrcas/recipients.txt -o "$out.partial"
  mv "$out.partial" "$out"
  sha256sum "$out" >"$out.sha256"
  echo "$out"
  ;;
restore-isolated)
  [[ $2 =~ ^[0-9]{14}\.dump\.age$ && -f $2 && -f $3 ]]
  sha256sum --check "$2.sha256"
  target=mrcas_restore_$(date -u +%Y%m%d%H%M%S)
  runuser -u postgres -- createdb -O bazaar_owner "$target"
  runuser -u postgres -- psql -X -v ON_ERROR_STOP=1 -d "$target" -c "REVOKE ALL ON DATABASE $target FROM PUBLIC"
  age -d -i "$3" "$2" | runuser -u bazaar_owner -- pg_restore --single-transaction --exit-on-error --no-owner -d "$target"
  verify "$target"
  echo "Verify independently. No traffic switched to $target"
  ;;
*) exit 2;;
esac
