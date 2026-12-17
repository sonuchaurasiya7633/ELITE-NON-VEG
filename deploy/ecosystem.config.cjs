// PM2 keeps the four apps running and restarts them after a crash or reboot.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
// The website puts its address into robots.txt and the sitemap
const envFile = path.join(root, '.env');
const siteUrl = fs.existsSync(envFile) ? /^STOREFRONT_URL=(.*)$/m.exec(fs.readFileSync(envFile, 'utf8'))?.[1].trim() : undefined;

const next = (name, dir, port) => ({
  name,
  cwd: path.join(root, 'apps', dir),
  script: 'node_modules/next/dist/bin/next',
  // Only nginx on this server can reach the app
  args: `start -H 127.0.0.1 -p ${port}`,
  env: { NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', ...(siteUrl ? { STOREFRONT_URL: siteUrl } : {}) },
  max_memory_restart: '1G',
});

module.exports = {
  apps: [
    {
      name: 'elite-api',
      cwd: path.join(root, 'apps', 'api'), // uploads are stored in apps/api/public/uploads
      script: 'dist/server.js',
      env: { NODE_ENV: 'production' },
      max_memory_restart: '1G',
      kill_timeout: 5000,
    },
    next('elite-website', 'storefront', 3000),
    next('elite-admin', 'admin', 3001),
    next('elite-rider', 'rider-app', 3002),
  ],
};
