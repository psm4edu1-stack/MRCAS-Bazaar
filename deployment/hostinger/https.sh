#!/bin/bash
# Staging only. Restrict both sites to one tester IP.
set -Eeuo pipefail
[[ $EUID == 0 && $# == 4 && $1 != "$2" ]]
for name in "$1" "$2"; do
  [[ $name =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]]
  [[ $name != vercel.app && $name != *.vercel.app && $name != localhost ]]
done
python3 -c 'import ipaddress,sys;ipaddress.ip_address(sys.argv[1])' "$3"
file=/etc/nginx/conf.d/mrcas.conf
[[ ! -e $file ]]
cat >"$file" <<EOF
server {
 listen 80;
 server_name $1 $2;
 location ^~ /.well-known/acme-challenge/ { root /opt/mrcas/acme; }
 location / { return 301 https://\$host\$request_uri; }
}
EOF
nginx -t && systemctl reload nginx
certbot certonly --non-interactive --agree-tos --email "$4" --webroot -w /opt/mrcas/acme --cert-name mrcas -d "$1" -d "$2"
for app in client admin; do
  host=$1
  if [[ $app == admin ]]; then host=$2; fi
  cat >>"$file" <<EOF
server {
 listen 443 ssl;
 server_name $host;
 ssl_certificate /etc/letsencrypt/live/mrcas/fullchain.pem;
 ssl_certificate_key /etc/letsencrypt/live/mrcas/privkey.pem;
 ssl_protocols TLSv1.2 TLSv1.3;
 allow $3;
 deny all;
 access_log off;
 root /opt/mrcas/current/$app/dist;
 add_header X-Robots-Tag "noindex, nofollow" always;
 add_header X-Content-Type-Options nosniff always;
 add_header Referrer-Policy no-referrer always;
 add_header Content-Security-Policy "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; connect-src 'self'" always;
 add_header Cache-Control "private, no-store" always;
 location ~ ^/api/v1/(health|storefront|products(/[^/]+)?|assistant/status|admin/auth/mode|customer/session)$ {
   limit_except GET { deny all; }
   proxy_set_header Host \$host;
   proxy_set_header X-Forwarded-For \$remote_addr;
   proxy_set_header X-Forwarded-Proto https;
   proxy_pass http://127.0.0.1:5050;
 }
 location /api { return 403; }
 location / { try_files \$uri /index.html; }
}
EOF
done
nginx -t
systemctl reload nginx
printf '%s\n' '#!/bin/sh' 'nginx -t && systemctl reload nginx' >/etc/letsencrypt/renewal-hooks/deploy/mrcas
chmod 755 /etc/letsencrypt/renewal-hooks/deploy/mrcas
systemctl enable --now certbot.timer
