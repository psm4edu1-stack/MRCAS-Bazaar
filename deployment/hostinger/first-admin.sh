#!/bin/bash
# Never run for a project with an existing administrator.
set -Eeuo pipefail
umask 077
[[ $EUID == 0 && $1 == approved-first-admin && $2 =~ ^[a-z0-9]{20}$ && -t 0 ]]
[[ $(stat -c '%u:%a' /etc/mrcas/api.env) == 0:600 ]]
grep -Fxq "SUPABASE_URL=https://$2.supabase.co" /etc/mrcas/api.env
exec 9>/run/mrcas-bootstrap.lock
flock -n 9
read -rsp 'Authorized administrator email: ' email; echo
read -rsp 'New unique password (16+ characters): ' password; echo
read -rsp 'Confirm: ' confirm; echo
[[ $email =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ && $password == "$confirm" && ${#password} -ge 16 ]]
cd /opt/mrcas/current/server
# A pipe keeps both values out of command arguments, files and shell history.
printf '%s\n%s\n' "$email" "$password" | systemd-run --quiet --pipe --wait --collect \
  --uid=bazaar_api -p EnvironmentFile=/etc/mrcas/api.env -p WorkingDirectory="$PWD" \
  -p NoNewPrivileges=yes -p LimitCORE=0 /usr/local/bin/node --input-type=module -e '
    import {readFileSync} from "node:fs";
    const [email,password]=readFileSync(0,"utf8").split("\n");
    process.env.INITIAL_SUPER_ADMIN_EMAIL=email.trim().toLowerCase();
    process.env.INITIAL_SUPER_ADMIN_PASSWORD=password;
    await import("./src/scripts/seedSuperAdmin.js");
  ' >/dev/null 2>&1 || { echo "Bootstrap failed. Reconcile Auth and admin_users before retry."; exit 1; }
echo 'Check the authorized identity and role privately. Existing super admins are never replaced.'
