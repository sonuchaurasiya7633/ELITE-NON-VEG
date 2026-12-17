import type { CapacitorConfig } from '@capacitor/cli';

/** The app shows this website, so a change to the rider app needs no new APK. Set RIDER_APP_URL for a test server. */
const url = process.env.RIDER_APP_URL || 'https://rider.elitenonveg.com';

const config: CapacitorConfig = {
  appId: 'com.elitenonveg.rider',
  appName: 'Elite Rider',
  webDir: 'www',
  server: { url, cleartext: url.startsWith('http://'), errorPath: 'index.html' },
  // Positions and logins must not end up in the log of the phone
  loggingBehavior: 'none',
  plugins: { SystemBars: { insetsHandling: 'native', style: 'DARK' } },
};

export default config;
