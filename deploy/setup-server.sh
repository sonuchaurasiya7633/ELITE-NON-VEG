#!/usr/bin/env bash
# Run once as root on a new Ubuntu server: bash setup-server.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run this as root."; exit 1; }
here="$(cd "$(dirname "$0")" && pwd)"
export DEBIAN_FRONTEND=noninteractive

echo "== 1/5 System updates and tools"
apt-get update
apt-get -y upgrade
apt-get -y install curl ca-certificates nginx certbot python3-certbot-nginx ufw fail2ban

echo "== 2/5 Node.js 22, pnpm and PM2"
curl -fsSL https://deb.nodesource.com/setup_22.x -o /tmp/nodesource.sh
bash /tmp/nodesource.sh
apt-get -y install nodejs
npm install -g pnpm@9.15.0 pm2

echo "== 3/5 A separate user for the apps, without root rights"
id elite >/dev/null 2>&1 || adduser --system --group --home /home/elite --shell /bin/bash elite
mkdir -p /var/www/elite
chown elite:elite /var/www/elite
pm2 startup systemd -u elite --hp /home/elite

echo "== 4/5 Firewall: only SSH and the websites"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "== 5/5 Nginx"
if [ ! -f /etc/nginx/sites-available/elite ]; then
  cp "$here/nginx.conf" /etc/nginx/sites-available/elite
fi
ln -sf /etc/nginx/sites-available/elite /etc/nginx/sites-enabled/elite
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

echo
echo "Server is ready: Node $(node -v), pnpm $(pnpm -v)"
