import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_ENV_PATH = path.resolve(__dirname, '../../../../.env');
dotenv.config({ path: ROOT_ENV_PATH, override: true });
dotenv.config({ override: true });

const t = (val: string | undefined, fallback = '') => (val ?? fallback).trim();

function buildEnvSnapshot() {
  return {
    nodeEnv: t(process.env.NODE_ENV, 'development'),
    isProd: t(process.env.NODE_ENV) === 'production',
    port: Number(process.env.PORT || 5000),
    timezone: t(process.env.APP_TIMEZONE, 'Asia/Kolkata'),
    mongoUri: t(process.env.MONGODB_URI, 'mongodb://127.0.0.1:27017/elite_nonveg'),
    useInMemoryDb: t(process.env.USE_IN_MEMORY_DB) === 'true',
    redisUrl: t(process.env.REDIS_URL),
    jwtAccessSecret: t(process.env.JWT_ACCESS_SECRET, 'dev-elite-nonveg-access-secret-change-me'),
    jwtRefreshSecret: t(process.env.JWT_REFRESH_SECRET, 'dev-elite-nonveg-refresh-secret-change-me'),
    jwtAccessExpiresIn: t(process.env.JWT_ACCESS_EXPIRES_IN, '15m'),
    jwtRefreshExpiresIn: t(process.env.JWT_REFRESH_EXPIRES_IN, '7d'),
    otpExpiresMinutes: Number(process.env.OTP_EXPIRES_MINUTES || 10),
    // Local testing only: return the login OTP in the API response. Ignored in production.
    otpDevEcho: t(process.env.OTP_DEV_ECHO) === 'true' && t(process.env.NODE_ENV) !== 'production',
    bcryptRounds: Number(process.env.BCRYPT_SALT_ROUNDS || 10),
    storefrontUrl: t(process.env.STOREFRONT_URL, 'http://localhost:3000'),
    adminUrl: t(process.env.ADMIN_URL, 'http://localhost:3001'),
    riderUrl: t(process.env.RIDER_URL, 'http://localhost:3002'),
    apiPublicUrl: t(process.env.API_PUBLIC_URL, 'http://localhost:5000'),
    firebaseProjectId: t(process.env.FIREBASE_PROJECT_ID || process.env.FCM_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
    firebaseClientEmail: t(process.env.FIREBASE_CLIENT_EMAIL || process.env.FCM_CLIENT_EMAIL),
    firebasePrivateKey: t(process.env.FIREBASE_PRIVATE_KEY || process.env.FCM_PRIVATE_KEY),
    firebaseApiKey: t(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
    firebaseAuthDomain: t(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
    firebaseStorageBucket: t(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET),
    firebaseMessagingSenderId: t(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
    firebaseAppId: t(process.env.NEXT_PUBLIC_FIREBASE_APP_ID),
    firebaseVapidKey: t(process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY),
    ga4MeasurementId: t(process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || process.env.GA4_MEASUREMENT_ID),
    razorpayMode: (t(process.env.RAZORPAY_MODE, 'test') === 'live' ? 'live' : 'test') as 'test' | 'live',
    razorpayKeyId: t(process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID),
    razorpayKeySecret: t(process.env.RAZORPAY_KEY_SECRET),
    razorpayWebhookSecret: t(process.env.RAZORPAY_WEBHOOK_SECRET),
    cloudinaryCloudName: t(process.env.CLOUDINARY_CLOUD_NAME),
    cloudinaryApiKey: t(process.env.CLOUDINARY_API_KEY),
    cloudinaryApiSecret: t(process.env.CLOUDINARY_API_SECRET),
    googleMapsApiKey: t(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY),
    // Restricted by IP instead of website address, so it must be a different key on a live server.
    googleMapsServerKey: t(
      process.env.GOOGLE_MAPS_SERVER_KEY || process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    ),
    googleMapsMapId: t(process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || process.env.GOOGLE_MAPS_MAP_ID),
    storeHubName: t(process.env.STORE_HUB_NAME, 'Elite Nonveg Central Hub — Banjara Hills'),
    storeHubAddress: t(process.env.STORE_HUB_ADDRESS, 'Road No. 12, Banjara Hills, Hyderabad 500034'),
    storeHubLat: Number(process.env.STORE_HUB_LAT || 17.4126),
    storeHubLng: Number(process.env.STORE_HUB_LNG || 78.4398),
    whatsappToken: t(process.env.WHATSAPP_API_TOKEN),
    whatsappPhoneNumberId: t(process.env.WHATSAPP_PHONE_NUMBER_ID),
    openaiApiKey: t(process.env.OPENAI_API_KEY),
    openaiModel: t(process.env.OPENAI_MODEL, 'gpt-4o-mini'),
    aiDailyBudgetUsd: Number(process.env.AI_DAILY_BUDGET_USD || 10),
    smtpHost: t(process.env.SMTP_HOST),
    smtpPort: Number(process.env.SMTP_PORT || 587),
    smtpUser: t(process.env.SMTP_USER),
    smtpPass: t(process.env.SMTP_PASS),
    smtpFrom: t(process.env.SMTP_FROM, 'noreply@elitenonveg.com'),
    smsProviderKey: t(process.env.SMS_API_KEY),
    smsSenderId: t(process.env.SMS_SENDER_ID, 'ELITNV'),
    metaPageAccessToken: t(process.env.META_PAGE_ACCESS_TOKEN),
    gscServiceAccountJson: t(process.env.GSC_SERVICE_ACCOUNT_JSON),
    mcpEnabled: t(process.env.MCP_ENABLED) !== 'false',
    mcpSigningSecret: t(process.env.MCP_SIGNING_SECRET, 'dev-mcp-secret'),
  };
}

export const env = buildEnvSnapshot();

export function syncEnvObjectFromProcessEnv(): void {
  Object.assign(env, buildEnvSnapshot());
}
