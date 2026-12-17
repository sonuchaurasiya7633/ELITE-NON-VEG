#!/usr/bin/env bash
# Installs or updates the project from /root/elite.tar.gz. Run as root:
#   bash release.sh new.elitenonveg.com      (address of the customer website)
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run this as root."; exit 1; }
site="${1:-}"
[ -n "$site" ] || { echo "Give the website address, for example: bash release.sh new.elitenonveg.com"; exit 1; }
app=/var/www/elite
as_elite() { sudo -u elite -H env PATH="$PATH" MONGOMS_DISABLE_POSTINSTALL=1 NEXT_TELEMETRY_DISABLED=1 bash -c "cd $app && $1"; }

echo "== 1/4 Files"
[ -f /root/elite.tar.gz ] || { echo "/root/elite.tar.gz is missing. Upload it first."; exit 1; }
# Old code goes, except the settings, uploaded pictures and installed packages
find "$app" -mindepth 1 -type f -not -path '*/node_modules/*' -not -path '*/.next/*' -not -path '*/dist/*' \
  -not -path "$app/apps/api/public/uploads/*" -not -path "$app/.env" -not -path "$app/.secrets-made" -delete
tar -xzf /root/elite.tar.gz -C "$app"
if [ -f /root/elite.env ]; then
  mv /root/elite.env "$app/.env"
fi
[ -f "$app/.env" ] || { echo "The settings file is missing. Upload .env as /root/elite.env first."; exit 1; }

echo "== 2/4 Settings for this server"
sed -i 's/\r$//' "$app/.env"
setting() {
  if grep -q "^$1=" "$app/.env"; then sed -i "s|^$1=.*|$1=$2|" "$app/.env"; else printf '\n%s=%s\n' "$1" "$2" >> "$app/.env"; fi
}
setting NODE_ENV production
setting PORT 5000
setting USE_IN_MEMORY_DB false
setting STOREFRONT_URL "https://$site"
setting ADMIN_URL https://admin.elitenonveg.com
setting RIDER_URL https://rider.elitenonveg.com
setting API_PUBLIC_URL "https://$site"
setting NEXT_PUBLIC_API_BASE_URL "https://$site/api/v1"
setting NEXT_PUBLIC_SOCKET_URL "https://$site"
setting NEXT_PUBLIC_STOREFRONT_URL "https://$site"
# Own login secrets for this server, made once. With a known secret anybody could sign in as the owner.
if [ ! -f "$app/.secrets-made" ]; then
  setting JWT_ACCESS_SECRET "$(openssl rand -hex 48)"
  setting JWT_REFRESH_SECRET "$(openssl rand -hex 48)"
  touch "$app/.secrets-made"
fi
chown -R elite:elite "$app"
chmod 600 "$app/.env"

echo "== 3/4 Install and build (5 to 10 minutes)"
as_elite "pnpm install --frozen-lockfile && STOREFRONT_URL=https://$site NEXT_PUBLIC_STOREFRONT_URL=https://$site NEXT_PUBLIC_RIDER_URL=https://rider.elitenonveg.com pnpm build"

echo "== 4/4 Start"
as_elite "pm2 startOrReload deploy/ecosystem.config.cjs --update-env && pm2 save"
sleep 6
for port in 5000/health 3000/ 3001/ 3002/; do
  printf '%-14s %s\n' "$port" "$(curl -s -o /dev/null -m 30 -w '%{http_code}' "http://127.0.0.1:$port" || true)"
done
echo "All four lines above should say 200."
