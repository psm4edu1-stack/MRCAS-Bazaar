#!/bin/bash
# Ubuntu 24.04 dedicated fresh VPS. No default deployment or database action.
set -Eeuo pipefail
umask 077
export PATH=/usr/local/bin:/usr/lib/postgresql/17/bin:/usr/sbin:/usr/bin:/sbin:/bin
base=/opt/mrcas
etc=/etc/mrcas
root=$(cd "$(dirname "$0")/../.." && pwd)
[[ $EUID == 0 ]] || exit 1
case "$1" in
install)
  . /etc/os-release
  [[ $ID == ubuntu && $VERSION_ID == 24.04 && $(uname -m) == x86_64 ]]
  [[ $2 =~ ^[a-f0-9]{64}$ && ! -e $etc && ! -d /etc/postgresql/17 ]]
  export DEBIAN_FRONTEND=noninteractive
  apt-get update
  apt-get install -y ca-certificates curl gnupg ufw age xz-utils
  tmp=$(mktemp -d)
  cd "$tmp"
  curl -fsSLo pg.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc
  [[ $(gpg --show-keys --with-colons pg.asc | awk -F: '$1=="fpr"{print $10;exit}') == B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8 ]]
  install -m644 pg.asc /usr/share/keyrings/mrcas-pgdg.asc
  echo 'deb [signed-by=/usr/share/keyrings/mrcas-pgdg.asc] https://apt.postgresql.org/pub/repos/apt noble-pgdg main' >/etc/apt/sources.list.d/mrcas-pgdg.list
  chmod 644 /etc/apt/sources.list.d/mrcas-pgdg.list
  apt-get update
  apt-get install -y postgresql-17 postgresql-client-17 nginx certbot
  umask 022
  curl -fsSLo node.tar.xz https://nodejs.org/dist/v24.16.0/node-v24.16.0-linux-x64.tar.xz
  echo "$2  node.tar.xz" | sha256sum -c -
  tar -xJf node.tar.xz --strip-components=1 -C /usr/local --no-same-owner
  chmod 755 /usr/local/bin/node
  [[ $(node -v) == v24.16.0 ]]
  for u in bazaar_api bazaar_owner bazaar_build; do useradd --system --create-home --shell /usr/sbin/nologin "$u"; done
  install -d -m755 "$base" "$base/releases" "$base/acme"
  install -d -m700 "$etc" /var/backups/mrcas
  install -d -m700 -o bazaar_owner /var/lib/mrcas-import
  systemctl enable --now postgresql
  pg_isready -h /var/run/postgresql
  ;;
firewall)
  [[ $2 =~ ^[1-9][0-9]{0,4}$ && $2 -le 65535 ]]
  ss -Hlnpt "sport = :$2" | grep -Eq "sshd|systemd"
  ufw allow "$2/tcp"
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw default deny incoming
  ufw enable
  ufw status
  ;;
database-approved)
  runuser -u postgres -- psql -X -v ON_ERROR_STOP=1 -d postgres <<'SQL'
BEGIN;
DO $$ BEGIN IF current_setting('server_version_num')::int/10000<>17 THEN RAISE EXCEPTION 'PG17 required'; END IF; END $$;
CREATE ROLE bazaar_owner LOGIN;
CREATE ROLE bazaar_runtime NOLOGIN;
CREATE ROLE bazaar_api LOGIN INHERIT;
GRANT bazaar_runtime TO bazaar_api WITH INHERIT TRUE, SET FALSE, ADMIN FALSE;
COMMIT;
CREATE DATABASE mrcas_stage OWNER bazaar_owner;
REVOKE ALL ON DATABASE mrcas_stage FROM PUBLIC;
GRANT CONNECT ON DATABASE mrcas_stage TO bazaar_api;
SQL
  ;;
build)
  [[ $2 =~ ^[a-f0-9]{40}$ && ! -e $base/releases/$2 ]]
  cd "$root"
  [[ $(git rev-parse HEAD) == "$2" ]]
  dest=$base/releases/$2
  install -d -m755 -o bazaar_build "$dest"
  umask 022
  git archive "$2" server/src server/sql server/package.json server/package-lock.json client admin deployment/phase6 deployment/hostinger publicEnvGuard.mjs brand.css shopping.mjs shopping.css shipping.mjs | runuser -u bazaar_build -- tar -xf - -C "$dest"
  cd "$dest"
  runuser -u bazaar_build -- env -i PATH="$PATH" HOME=/home/bazaar_build VITE_API_URL=/api/v1 VITE_CUSTOMER_URL="$3" bash -ec '
    umask 022
    (cd server && npm ci --omit=dev)
    for app in client admin; do (cd "$app" && npm ci && npm run build); done'
  chown -R root:root "$dest"
  chmod -R a+rX,go-w "$dest"
  ;;
activate-approved|rollback)
  [[ $2 =~ ^[a-f0-9]{40}$ && -f $base/releases/$2/server/src/server.js ]]
  [[ -f $etc/api.env && $(stat -c '%u:%a' "$etc/api.env") == 0:600 ]]
  old=$(readlink "$base/current" || true)
  switch_release(){
    ln -s "$1" "$base/next-$$"
    mv -Tf "$base/next-$$" "$base/current"
    systemctl restart mrcas
  }
  install -m644 "$base/releases/$2/deployment/hostinger/"mrcas*.* /etc/systemd/system/
  systemctl daemon-reload
  switch_release "$base/releases/$2"
  for i in {1..15}; do
    if curl -fsS --max-time 5 http://127.0.0.1:5050/api/v1/health | grep -q '"success":true'; then
      systemctl enable mrcas
      exit 0
    fi
    sleep 2
  done
  systemctl stop mrcas
  if [[ $old == "$base"/releases/* ]]; then switch_release "$old"; fi
  exit 1
  ;;
*) echo 'Choose an explicit installation, build, database or release operation.' >&2;exit 2;;
esac
