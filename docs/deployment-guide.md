# Live deploy: Hostinger VPS (Ubuntu 24.04, 2 CPU, 8 GB RAM)

Sab kuch ek VPS par chalta hai. nginx HTTPS sambhalta hai, PM2 chaaron apps chalata hai, database MongoDB Atlas par rehta hai.

| App | Address | Port (sirf server ke andar) |
|---|---|---|
| Website | elitenonveg.com (test: new.elitenonveg.com) | 3000 |
| Admin | admin.elitenonveg.com | 3001 |
| Rider | rider.elitenonveg.com | 3002 |
| API | har address par `/api/v1` | 5000 |

`VPS_IP` ki jagah apna IP likhein.

## A. Pehli baar
1. hPanel > VPS > OS: **Ubuntu 24.04 (plain)**. Root password ya SSH key set karein.
2. MongoDB Atlas > Network Access > Add IP Address > VPS ka IP.
3. DNS (GoDaddy): A record `new`, `admin`, `rider` -> VPS_IP. `@`, `www` aur MX ko abhi na chhedein: `@` par purani WordPress site hai, MX par email.
4. PC par project ka package banayein aur upload karein (neeche "Package").
5. `.env` upload karein: `scp .env root@VPS_IP:/root/elite.env`
6. Server par:
   ```bash
   mkdir -p /root/deploy && tar -xzf /root/elite.tar.gz -C /root/deploy --strip-components=1 deploy
   bash /root/deploy/setup-server.sh
   bash /root/deploy/release.sh new.elitenonveg.com
   certbot --nginx --redirect -d new.elitenonveg.com -d admin.elitenonveg.com -d rider.elitenonveg.com
   ```
7. Catalog import, ek hi baar. Pehle preview, phir `--apply`:
   ```bash
   sudo -u elite -H bash -c "cd /var/www/elite && pnpm --filter @elite/api catalog:import"
   sudo -u elite -H bash -c "cd /var/www/elite && pnpm --filter @elite/api catalog:import --apply"
   ```

## B. Asli domain par lana
1. Purani site ki 7 photos project mein `apps/storefront/public/WhatsApp-Image/` mein hon. Homepage unhe `https://elitenonveg.com/WhatsApp-Image/...` se dikhata hai.
2. DNS: A record `@` -> VPS_IP, aur `www` -> `@` (CNAME) ya VPS_IP. Purana IP likh kar rakhein (14 Dec 2026 ko 46.28.45.87): wapas jaana ho to wahi daal dein.
3. Server par, DNS badalne ke baad:
   ```bash
   certbot --nginx --redirect --expand -d elitenonveg.com -d www.elitenonveg.com -d new.elitenonveg.com -d admin.elitenonveg.com -d rider.elitenonveg.com
   bash /root/deploy/release.sh elitenonveg.com
   ```
4. Razorpay Dashboard > Webhooks: `https://elitenonveg.com/api/v1/payments/webhook/razorpay`. Secret wahi jo `.env` ke `RAZORPAY_WEBHOOK_SECRET` mein hai.
5. Google Maps: docs/live-tracking.md ke hisaab se dono keys aur dukaan ki jagah set karein. Firebase mein naye domains allow karein.

## Package (PC par, project folder mein, PowerShell)
```powershell
tar.exe --exclude=node_modules --exclude=.next --exclude=dist --exclude=.env --exclude="*.tsbuildinfo" -czf "$HOME\Desktop\elite.tar.gz" apps packages deploy package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json
scp "$HOME\Desktop\elite.tar.gz" root@VPS_IP:/root/elite.tar.gz
```

## Update karna
Package dobara banakar upload karein, phir `bash /root/deploy/release.sh elitenonveg.com`. Settings aur upload ki hui photos bachi rehti hain. Build ke waqt website kuch minute ruk sakti hai.

## Kaam ke commands (server par)
```bash
sudo -u elite -H pm2 status
sudo -u elite -H pm2 logs elite-api --lines 50
sudo -u elite -H pm2 restart all
nano /var/www/elite/.env     # badalne ke baad restart all
```

## Kabhi na karein
- Live par `pnpm seed`: staff ke passwords wapas default ho jate hain.
- MX records badalna: email band ho jayega.
