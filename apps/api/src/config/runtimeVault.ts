import crypto from 'node:crypto';
import { env, syncEnvObjectFromProcessEnv } from './env.js';
import { deleteEnvFileVariable, upsertEnvFileVariable } from './envFileManager.js';
import { IntegrationSettingModel, SystemSettingModel } from '../database/models/index.js';
import { getFirebaseAccessToken, resetFirebaseTokenCache } from '../modules/platform/firebaseService.js';

export interface VaultFieldSchema {
  key: string;
  envKey: string;
  envProp: keyof typeof env;
  label: string;
  secret?: boolean;
  type?: 'text' | 'password' | 'textarea' | 'select' | 'number';
  options?: string[];
  placeholder?: string;
}

export interface VaultProviderSchema {
  provider: string;
  displayName: string;
  category: string;
  description: string;
  fields: VaultFieldSchema[];
}

export const VAULT_PROVIDER_SCHEMAS: VaultProviderSchema[] = [
  {
    provider: 'GOOGLE_MAPS',
    displayName: 'Google Maps Platform',
    category: 'Maps & Location',
    description: 'Interactive delivery pin-drop, Places autocomplete, reverse geocoding, and live rider fleet map.',
    fields: [
      { key: 'apiKey', envKey: 'GOOGLE_MAPS_API_KEY', envProp: 'googleMapsApiKey', label: 'Google Maps API Key', secret: true, type: 'password', placeholder: 'AIzaSy...' },
      { key: 'serverKey', envKey: 'GOOGLE_MAPS_SERVER_KEY', envProp: 'googleMapsServerKey', label: 'Google Maps Server Key (routes & addresses)', secret: true, type: 'password', placeholder: 'AIza...' },
      { key: 'mapId', envKey: 'GOOGLE_MAPS_MAP_ID', envProp: 'googleMapsMapId', label: 'Google Map ID (Optional)', secret: false, placeholder: 'DEMO_MAP_ID or custom styling ID' },
      { key: 'storeHubName', envKey: 'STORE_HUB_NAME', envProp: 'storeHubName', label: 'Central Hub Name', secret: false, placeholder: 'Elite Nonveg Central Hub' },
      { key: 'storeHubAddress', envKey: 'STORE_HUB_ADDRESS', envProp: 'storeHubAddress', label: 'Central Hub Address', secret: false, placeholder: 'Banjara Hills, Hyderabad' },
      { key: 'storeHubLat', envKey: 'STORE_HUB_LAT', envProp: 'storeHubLat', label: 'Hub Latitude', secret: false, type: 'number', placeholder: '17.4126' },
      { key: 'storeHubLng', envKey: 'STORE_HUB_LNG', envProp: 'storeHubLng', label: 'Hub Longitude', secret: false, type: 'number', placeholder: '78.4398' },
    ],
  },
  {
    provider: 'RAZORPAY',
    displayName: 'Razorpay Payments & Webhooks',
    category: 'Payments',
    description: 'Live/Test checkout orders, HMAC payment verification, refunds, and webhook reconciliation.',
    fields: [
      { key: 'mode', envKey: 'RAZORPAY_MODE', envProp: 'razorpayMode', label: 'Gateway Mode', secret: false, type: 'select', options: ['live', 'test'] },
      { key: 'keyId', envKey: 'RAZORPAY_KEY_ID', envProp: 'razorpayKeyId', label: 'Razorpay Key ID', secret: false, placeholder: 'rzp_live_...' },
      { key: 'keySecret', envKey: 'RAZORPAY_KEY_SECRET', envProp: 'razorpayKeySecret', label: 'Razorpay Key Secret', secret: true, type: 'password', placeholder: 'Secret key...' },
      { key: 'webhookSecret', envKey: 'RAZORPAY_WEBHOOK_SECRET', envProp: 'razorpayWebhookSecret', label: 'Webhook Secret', secret: true, type: 'password', placeholder: 'Webhook signing secret...' },
    ],
  },
  {
    provider: 'FIREBASE_ADMIN',
    displayName: 'Firebase Admin & Push (FCM)',
    category: 'Push & Auth',
    description: 'Server-side FCM push delivery for Storefront, Admin OS, and Rider PWA plus Firebase Auth verification.',
    fields: [
      { key: 'projectId', envKey: 'FIREBASE_PROJECT_ID', envProp: 'firebaseProjectId', label: 'Firebase Project ID', secret: false, placeholder: 'elite-nonveg' },
      { key: 'clientEmail', envKey: 'FIREBASE_CLIENT_EMAIL', envProp: 'firebaseClientEmail', label: 'Service Account Email', secret: false, placeholder: 'firebase-adminsdk-...@...iam.gserviceaccount.com' },
      { key: 'privateKey', envKey: 'FIREBASE_PRIVATE_KEY', envProp: 'firebasePrivateKey', label: 'Service Account Private Key (PEM)', secret: true, type: 'textarea', placeholder: '-----BEGIN PRIVATE KEY-----...' },
    ],
  },
  {
    provider: 'FIREBASE_WEB',
    displayName: 'Firebase Web SDK & VAPID',
    category: 'Push & Auth',
    description: 'Client-side Firebase config and Web Push VAPID key shared dynamically with browsers & PWAs.',
    fields: [
      { key: 'apiKey', envKey: 'NEXT_PUBLIC_FIREBASE_API_KEY', envProp: 'firebaseApiKey', label: 'Firebase Web API Key', secret: false, placeholder: 'AIzaSy...' },
      { key: 'authDomain', envKey: 'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN', envProp: 'firebaseAuthDomain', label: 'Auth Domain', secret: false, placeholder: 'elite-nonveg.firebaseapp.com' },
      { key: 'storageBucket', envKey: 'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET', envProp: 'firebaseStorageBucket', label: 'Storage Bucket', secret: false, placeholder: 'elite-nonveg.firebasestorage.app' },
      { key: 'messagingSenderId', envKey: 'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID', envProp: 'firebaseMessagingSenderId', label: 'Messaging Sender ID', secret: false, placeholder: '100973139867' },
      { key: 'appId', envKey: 'NEXT_PUBLIC_FIREBASE_APP_ID', envProp: 'firebaseAppId', label: 'Web App ID', secret: false, placeholder: '1:...:web:...' },
      { key: 'vapidKey', envKey: 'NEXT_PUBLIC_FIREBASE_VAPID_KEY', envProp: 'firebaseVapidKey', label: 'Web Push VAPID Certificate', secret: false, placeholder: 'BL9OHz8...' },
    ],
  },
  {
    provider: 'CLOUDINARY',
    displayName: 'Cloudinary Media CDN',
    category: 'Media CDN',
    description: 'Automatic image upload, optimization, and replacement for products, banners, and CMS media.',
    fields: [
      { key: 'cloudName', envKey: 'CLOUDINARY_CLOUD_NAME', envProp: 'cloudinaryCloudName', label: 'Cloud Name', secret: false, placeholder: 'your-cloud-name' },
      { key: 'apiKey', envKey: 'CLOUDINARY_API_KEY', envProp: 'cloudinaryApiKey', label: 'API Key', secret: false, placeholder: '123456789012345' },
      { key: 'apiSecret', envKey: 'CLOUDINARY_API_SECRET', envProp: 'cloudinaryApiSecret', label: 'API Secret', secret: true, type: 'password', placeholder: 'Cloudinary secret...' },
    ],
  },
  {
    provider: 'WHATSAPP',
    displayName: 'WhatsApp Business Cloud API',
    category: 'Messaging',
    description: 'Order alerts, OTP confirmations, abandoned-cart recovery, and inbox replies.',
    fields: [
      { key: 'phoneNumberId', envKey: 'WHATSAPP_PHONE_NUMBER_ID', envProp: 'whatsappPhoneNumberId', label: 'Phone Number ID', secret: false, placeholder: 'Meta Phone Number ID' },
      { key: 'token', envKey: 'WHATSAPP_API_TOKEN', envProp: 'whatsappToken', label: 'Permanent Access Token', secret: true, type: 'password', placeholder: 'EAAG...' },
    ],
  },
  {
    provider: 'OPENAI',
    displayName: 'OpenAI Smart Commerce & AI',
    category: 'AI & Copilot',
    description: 'Customer assistant, Admin AI copilot, SEO keyword generation, and automated drafts.',
    fields: [
      { key: 'apiKey', envKey: 'OPENAI_API_KEY', envProp: 'openaiApiKey', label: 'OpenAI API Key', secret: true, type: 'password', placeholder: 'sk-...' },
      { key: 'model', envKey: 'OPENAI_MODEL', envProp: 'openaiModel', label: 'Model', secret: false, placeholder: 'gpt-4o-mini' },
    ],
  },
  {
    provider: 'SMTP',
    displayName: 'Email (SMTP) & SMS Gateway',
    category: 'Messaging',
    description: 'Transactional order emails, invoices, and DLT SMS fallback credentials.',
    fields: [
      { key: 'smtpHost', envKey: 'SMTP_HOST', envProp: 'smtpHost', label: 'SMTP Host', secret: false, placeholder: 'smtp.gmail.com' },
      { key: 'smtpPort', envKey: 'SMTP_PORT', envProp: 'smtpPort', label: 'SMTP Port', secret: false, type: 'number', placeholder: '587' },
      { key: 'smtpUser', envKey: 'SMTP_USER', envProp: 'smtpUser', label: 'SMTP Username', secret: false, placeholder: 'noreply@elitenonveg.com' },
      { key: 'smtpPass', envKey: 'SMTP_PASS', envProp: 'smtpPass', label: 'SMTP Password / App Pass', secret: true, type: 'password', placeholder: '••••••' },
      { key: 'smtpFrom', envKey: 'SMTP_FROM', envProp: 'smtpFrom', label: 'From Email Address', secret: false, placeholder: 'Elite Nonveg <noreply@elitenonveg.com>' },
      { key: 'smsKey', envKey: 'SMS_API_KEY', envProp: 'smsProviderKey', label: 'SMS / DLT API Key', secret: true, type: 'password', placeholder: 'MSG91 / Fast2SMS key' },
      { key: 'smsSender', envKey: 'SMS_SENDER_ID', envProp: 'smsSenderId', label: 'DLT Sender ID', secret: false, placeholder: 'ELITNV' },
    ],
  },
  {
    provider: 'ANALYTICS',
    displayName: 'Google Analytics 4, GSC & Meta Social',
    category: 'Analytics & SEO',
    description: 'GA4 Measurement ID, Google Search Console JSON, and Meta Page Access Token.',
    fields: [
      { key: 'ga4Id', envKey: 'NEXT_PUBLIC_GA4_MEASUREMENT_ID', envProp: 'ga4MeasurementId', label: 'GA4 Measurement ID', secret: false, placeholder: 'G-XXXXXXXXXX' },
      { key: 'metaToken', envKey: 'META_PAGE_ACCESS_TOKEN', envProp: 'metaPageAccessToken', label: 'Meta Page Access Token', secret: true, type: 'password', placeholder: 'EAAB...' },
      { key: 'gscJson', envKey: 'GSC_SERVICE_ACCOUNT_JSON', envProp: 'gscServiceAccountJson', label: 'Google Search Console JSON', secret: true, type: 'textarea', placeholder: '{"type":"service_account",...}' },
    ],
  },
  {
    provider: 'REDIS',
    displayName: 'Redis Queue & Infrastructure',
    category: 'Infrastructure',
    description: 'Redis connection URL for BullMQ background workers and caching.',
    fields: [
      { key: 'redisUrl', envKey: 'REDIS_URL', envProp: 'redisUrl', label: 'Redis URL', secret: true, type: 'password', placeholder: 'redis://default:...@host:6379' },
    ],
  },
  {
    provider: 'DATABASE',
    displayName: 'MongoDB Atlas & Database',
    category: 'Infrastructure',
    description: 'Primary MongoDB Atlas connection string and local fallback switch.',
    fields: [
      { key: 'mongoUri', envKey: 'MONGODB_URI', envProp: 'mongoUri', label: 'MongoDB Connection URI', secret: true, type: 'password', placeholder: 'mongodb+srv://...' },
      { key: 'useInMemoryDb', envKey: 'USE_IN_MEMORY_DB', envProp: 'useInMemoryDb', label: 'Use In-Memory DB', secret: false, type: 'select', options: ['false', 'true'] },
    ],
  },
  {
    provider: 'AUTH_SECURITY',
    displayName: 'JWT Auth, OTP & MCP Security',
    category: 'Security & Auth',
    description: 'JWT signing secrets, token expiries, OTP TTL, bcrypt rounds, and MCP signing key.',
    fields: [
      { key: 'jwtAccessSecret', envKey: 'JWT_ACCESS_SECRET', envProp: 'jwtAccessSecret', label: 'JWT Access Secret', secret: true, type: 'password' },
      { key: 'jwtRefreshSecret', envKey: 'JWT_REFRESH_SECRET', envProp: 'jwtRefreshSecret', label: 'JWT Refresh Secret', secret: true, type: 'password' },
      { key: 'jwtAccessExpiresIn', envKey: 'JWT_ACCESS_EXPIRES_IN', envProp: 'jwtAccessExpiresIn', label: 'Access Token Expiry', secret: false, placeholder: '15m' },
      { key: 'jwtRefreshExpiresIn', envKey: 'JWT_REFRESH_EXPIRES_IN', envProp: 'jwtRefreshExpiresIn', label: 'Refresh Token Expiry', secret: false, placeholder: '7d' },
      { key: 'otpExpiresMinutes', envKey: 'OTP_EXPIRES_MINUTES', envProp: 'otpExpiresMinutes', label: 'OTP Expiry (Minutes)', secret: false, type: 'number', placeholder: '10' },
      { key: 'mcpSigningSecret', envKey: 'MCP_SIGNING_SECRET', envProp: 'mcpSigningSecret', label: 'MCP Signing Secret', secret: true, type: 'password' },
    ],
  },
  {
    provider: 'APP_URLS',
    displayName: 'Domains, Ports & Runtime URLs',
    category: 'App & Runtime',
    description: 'Public URLs for Storefront, Admin, Rider PWA, API, and timezone configuration.',
    fields: [
      { key: 'nodeEnv', envKey: 'NODE_ENV', envProp: 'nodeEnv', label: 'Node Environment', secret: false, type: 'select', options: ['development', 'production'] },
      { key: 'port', envKey: 'PORT', envProp: 'port', label: 'API Port', secret: false, type: 'number', placeholder: '5000' },
      { key: 'timezone', envKey: 'APP_TIMEZONE', envProp: 'timezone', label: 'App Timezone', secret: false, placeholder: 'Asia/Kolkata' },
      { key: 'storefrontUrl', envKey: 'STOREFRONT_URL', envProp: 'storefrontUrl', label: 'Storefront URL', secret: false, placeholder: 'https://elitenonveg.com' },
      { key: 'adminUrl', envKey: 'ADMIN_URL', envProp: 'adminUrl', label: 'Admin Dashboard URL', secret: false, placeholder: 'https://admin.elitenonveg.com' },
      { key: 'riderUrl', envKey: 'RIDER_URL', envProp: 'riderUrl', label: 'Rider App URL', secret: false, placeholder: 'https://rider.elitenonveg.com' },
      { key: 'apiPublicUrl', envKey: 'API_PUBLIC_URL', envProp: 'apiPublicUrl', label: 'API Public URL', secret: false, placeholder: 'https://elitenonveg.com' },
    ],
  },
];

// Capture immutable baseline from .env before any DB overrides are applied
const BASELINE_ENV_VALUES: Record<string, string> = {};
for (const schema of VAULT_PROVIDER_SCHEMAS) {
  for (const f of schema.fields) {
    BASELINE_ENV_VALUES[f.envKey] = String((env[f.envProp] ?? '') || '');
  }
}

const CUSTOM_VAULT_KEY = 'VAULT_CUSTOM_CREDENTIALS';
const WIPED_VALUE_SENTINEL = '__ELITE_VAULT_WIPED__';

function deriveVaultKey(): Buffer {
  return crypto.scryptSync(env.jwtAccessSecret || 'elite-nonveg-vault-default', 'elite-nonveg-vault-v1', 32);
}

export function encryptVaultJson(obj: Record<string, string>): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveVaultKey(), iv);
  const raw = JSON.stringify(obj);
  const encrypted = Buffer.concat([cipher.update(raw, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptVaultJson(token: string): Record<string, string> {
  if (!token || typeof token !== 'string' || !token.includes('.')) return {};
  try {
    const [ivB64, tagB64, dataB64] = token.split('.');
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const data = Buffer.from(dataB64, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveVaultKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(decrypted);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function maskSecretValue(val: string): string {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  if (s.length <= 12) return `${s.slice(0, 2)}••••${s.slice(-2)}`;
  return `${s.slice(0, 5)}••••••${s.slice(-4)}`;
}

function applyFieldToRuntimeEnv(field: VaultFieldSchema, rawValue: string) {
  const cleaned = rawValue === WIPED_VALUE_SENTINEL ? '' : rawValue;
  process.env[field.envKey] = cleaned;
  const target = env as unknown as Record<string, unknown>;
  if (field.type === 'number') {
    const fallbackNum = Number(BASELINE_ENV_VALUES[field.envKey] || 0);
    target[field.envProp] = cleaned !== '' && Number.isFinite(Number(cleaned)) ? Number(cleaned) : fallbackNum;
  } else if (field.envProp === 'razorpayMode') {
    target[field.envProp] = cleaned === 'live' ? 'live' : 'test';
  } else {
    target[field.envProp] = cleaned;
  }
}

function applyProviderOverridesToRuntime(schema: VaultProviderSchema, overrides: Record<string, string>) {
  for (const field of schema.fields) {
    if (Object.prototype.hasOwnProperty.call(overrides, field.key)) {
      applyFieldToRuntimeEnv(field, String(overrides[field.key] ?? ''));
    } else {
      // Revert to .env baseline when not overridden
      applyFieldToRuntimeEnv(field, BASELINE_ENV_VALUES[field.envKey] ?? '');
    }
  }
  if (schema.provider === 'FIREBASE_ADMIN') {
    resetFirebaseTokenCache();
  }
}

export async function hydrateRuntimeVaultFromDb(): Promise<void> {
  try {
    const [settingsDocs, customDoc] = await Promise.all([
      IntegrationSettingModel.find().lean(),
      SystemSettingModel.findOne({ key: CUSTOM_VAULT_KEY }).lean(),
    ]);

    const byProvider = new Map(settingsDocs.map((d) => [d.provider, d]));
    for (const schema of VAULT_PROVIDER_SCHEMAS) {
      const doc = byProvider.get(schema.provider);
      const encrypted = (doc?.publicConfig as { __vaultEnc?: string } | undefined)?.__vaultEnc;
      if (encrypted) {
        const decrypted = decryptVaultJson(encrypted);
        applyProviderOverridesToRuntime(schema, decrypted);
      }
    }

    const customEncrypted = (customDoc?.value as { __vaultEnc?: string } | undefined)?.__vaultEnc;
    if (customEncrypted) {
      const customList = decryptVaultJson(customEncrypted) as unknown as Array<{ envKey: string; value: string }>;
      if (Array.isArray(customList)) {
        for (const item of customList) {
          if (item?.envKey) process.env[item.envKey] = String(item.value ?? '');
        }
      }
    }
  } catch (err) {
    console.warn('[VAULT] Failed to hydrate credentials from DB:', err instanceof Error ? err.message : err);
  }
}

export async function listVaultOverview() {
  const [dbDocs, customDoc] = await Promise.all([
    IntegrationSettingModel.find().lean(),
    SystemSettingModel.findOne({ key: CUSTOM_VAULT_KEY }).lean(),
  ]);
  const byProvider = new Map(dbDocs.map((d) => [d.provider, d]));

  const providers = VAULT_PROVIDER_SCHEMAS.map((schema) => {
    const doc = byProvider.get(schema.provider);
    const enc = (doc?.publicConfig as { __vaultEnc?: string } | undefined)?.__vaultEnc;
    const overrides = enc ? decryptVaultJson(enc) : {};

    let configuredFields = 0;
    const fields = schema.fields.map((f) => {
      const hasOverride = Object.prototype.hasOwnProperty.call(overrides, f.key);
      const overrideVal = hasOverride ? overrides[f.key] : undefined;
      const effectiveVal = hasOverride
        ? overrideVal === WIPED_VALUE_SENTINEL
          ? ''
          : String(overrideVal ?? '')
        : String(env[f.envProp] ?? '');

      const hasValue = Boolean(effectiveVal.trim());
      if (hasValue) configuredFields += 1;

      return {
        key: f.key,
        envKey: f.envKey,
        label: f.label,
        secret: Boolean(f.secret),
        type: f.type || 'text',
        options: f.options || [],
        placeholder: f.placeholder || '',
        hasValue,
        source: hasOverride ? (overrideVal === WIPED_VALUE_SENTINEL ? 'CLEARED' : 'VAULT') : hasValue ? 'ENV' : 'UNSET',
        previewValue: f.secret ? (hasValue ? maskSecretValue(effectiveVal) : '') : effectiveVal,
      };
    });

    const isConfigured = configuredFields > 0;
    const isEnabled = doc?.isEnabled ?? isConfigured;

    return {
      provider: schema.provider,
      displayName: schema.displayName,
      category: schema.category,
      description: schema.description,
      mode: doc?.mode || (schema.provider === 'RAZORPAY' && env.razorpayMode === 'test' ? 'TEST' : 'LIVE'),
      isEnabled,
      configured: isConfigured,
      status: !isEnabled ? 'DISCONNECTED' : isConfigured ? 'CONNECTED' : 'CONFIGURATION_REQUIRED',
      hasVaultOverride: Boolean(enc && Object.keys(overrides).length > 0),
      lastCheckedAt: doc?.lastCheckedAt || null,
      lastSuccessAt: doc?.lastSuccessAt || null,
      lastError: doc?.lastError || null,
      fields,
    };
  });

  const customEnc = (customDoc?.value as { __vaultEnc?: string } | undefined)?.__vaultEnc;
  const rawCustom = customEnc ? (decryptVaultJson(customEnc) as unknown as Array<Record<string, unknown>>) : [];
  const customCredentials = Array.isArray(rawCustom)
    ? rawCustom.map((c) => ({
        id: String(c.id || c.envKey),
        envKey: String(c.envKey || ''),
        displayName: String(c.displayName || c.envKey || ''),
        category: String(c.category || 'Custom'),
        secret: Boolean(c.secret),
        description: String(c.description || ''),
        hasValue: Boolean(String(c.value || '').trim()),
        previewValue: c.secret ? maskSecretValue(String(c.value || '')) : String(c.value || ''),
        updatedAt: c.updatedAt || null,
      }))
    : [];

  return { providers, customCredentials };
}

export async function revealVaultProvider(providerCode: string): Promise<Record<string, string>> {
  const schema = VAULT_PROVIDER_SCHEMAS.find((s) => s.provider === providerCode);
  if (!schema) throw new Error(`Unknown credential provider: ${providerCode}`);
  const doc = await IntegrationSettingModel.findOne({ provider: providerCode }).lean();
  const enc = (doc?.publicConfig as { __vaultEnc?: string } | undefined)?.__vaultEnc;
  const overrides = enc ? decryptVaultJson(enc) : {};

  const revealed: Record<string, string> = {};
  for (const f of schema.fields) {
    if (Object.prototype.hasOwnProperty.call(overrides, f.key)) {
      revealed[f.key] = overrides[f.key] === WIPED_VALUE_SENTINEL ? '' : String(overrides[f.key] ?? '');
    } else {
      revealed[f.key] = String(env[f.envProp] ?? '');
    }
  }
  return revealed;
}

export async function saveVaultProvider(
  providerCode: string,
  inputFields: Record<string, unknown>,
  options?: { mode?: 'LIVE' | 'TEST'; isEnabled?: boolean; syncToEnv?: boolean }
) {
  const schema = VAULT_PROVIDER_SCHEMAS.find((s) => s.provider === providerCode);
  if (!schema) throw new Error(`Unknown credential provider: ${providerCode}`);

  const existing = await IntegrationSettingModel.findOne({ provider: providerCode });
  const existingEnc = (existing?.publicConfig as { __vaultEnc?: string } | undefined)?.__vaultEnc;
  const currentOverrides = existingEnc ? decryptVaultJson(existingEnc) : {};

  const nextOverrides: Record<string, string> = { ...currentOverrides };
  const syncToEnv = options?.syncToEnv !== false;

  for (const f of schema.fields) {
    if (!Object.prototype.hasOwnProperty.call(inputFields, f.key)) continue;
    const raw = inputFields[f.key];
    // Skip masked placeholders unless user replaced them
    if (typeof raw === 'string' && raw.includes('••••')) continue;
    const clean = String(raw ?? '').trim();
    if (clean === '') {
      // Explicit empty clears this field cleanly
      nextOverrides[f.key] = WIPED_VALUE_SENTINEL;
      if (syncToEnv) deleteEnvFileVariable(f.envKey, 'clear');
    } else {
      nextOverrides[f.key] = clean;
      if (syncToEnv) upsertEnvFileVariable(f.envKey, clean);
    }
  }

  applyProviderOverridesToRuntime(schema, nextOverrides);
  syncEnvObjectFromProcessEnv();

  const hasAnyValue = schema.fields.some((f) => Boolean(String(env[f.envProp] ?? '').trim()));
  const nextEnabled = options?.isEnabled !== undefined ? Boolean(options.isEnabled) : hasAnyValue;
  const nextMode = options?.mode || existing?.mode || 'LIVE';

  const saved = await IntegrationSettingModel.findOneAndUpdate(
    { provider: providerCode },
    {
      provider: providerCode,
      displayName: schema.displayName,
      category: schema.category,
      isEnabled: nextEnabled,
      mode: nextMode,
      status: !nextEnabled ? 'DISCONNECTED' : hasAnyValue ? 'CONNECTED' : 'CONFIGURATION_REQUIRED',
      publicConfig: { __vaultEnc: encryptVaultJson(nextOverrides), updatedAt: new Date().toISOString() },
      lastCheckedAt: new Date(),
    },
    { upsert: true, new: true }
  ).lean();

  return saved;
}

export async function deleteVaultProvider(providerCode: string, action: 'revert' | 'wipe' = 'revert') {
  const schema = VAULT_PROVIDER_SCHEMAS.find((s) => s.provider === providerCode);
  if (!schema) throw new Error(`Unknown credential provider: ${providerCode}`);

  if (action === 'revert') {
    await IntegrationSettingModel.deleteOne({ provider: providerCode });
    applyProviderOverridesToRuntime(schema, {});
    return { action: 'reverted_to_env', provider: providerCode };
  }

  // Wipe completely (clears runtime even if .env had baseline)
  const wipedOverrides: Record<string, string> = {};
  for (const f of schema.fields) {
    wipedOverrides[f.key] = WIPED_VALUE_SENTINEL;
    deleteEnvFileVariable(f.envKey, 'clear');
  }
  applyProviderOverridesToRuntime(schema, wipedOverrides);
  syncEnvObjectFromProcessEnv();

  await IntegrationSettingModel.findOneAndUpdate(
    { provider: providerCode },
    {
      provider: providerCode,
      displayName: schema.displayName,
      category: schema.category,
      isEnabled: false,
      status: 'DISCONNECTED',
      publicConfig: { __vaultEnc: encryptVaultJson(wipedOverrides), wipedAt: new Date().toISOString() },
      lastCheckedAt: new Date(),
    },
    { upsert: true, new: true }
  );

  return { action: 'wiped', provider: providerCode };
}

export async function upsertCustomVaultCredential(input: {
  id?: string;
  envKey: string;
  displayName: string;
  category?: string;
  secret?: boolean;
  value: string;
  description?: string;
}) {
  const cleanKey = String(input.envKey || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  if (!cleanKey) throw new Error('Environment key name is required');

  const doc = await SystemSettingModel.findOne({ key: CUSTOM_VAULT_KEY }).lean();
  const enc = (doc?.value as { __vaultEnc?: string } | undefined)?.__vaultEnc;
  const list = enc ? (decryptVaultJson(enc) as unknown as Array<Record<string, unknown>>) : [];
  const existingArr = Array.isArray(list) ? [...list] : [];

  const idx = existingArr.findIndex((c) => c.id === input.id || c.envKey === cleanKey);
  const existingVal = idx >= 0 ? String(existingArr[idx].value || '') : '';
  const newVal =
    typeof input.value === 'string' && input.value.includes('••••') ? existingVal : String(input.value ?? '').trim();

  const record = {
    id: idx >= 0 ? String(existingArr[idx].id || cleanKey) : cleanKey,
    envKey: cleanKey,
    displayName: String(input.displayName || cleanKey).trim(),
    category: String(input.category || 'Custom').trim(),
    secret: input.secret !== false,
    description: String(input.description || '').trim(),
    value: newVal,
    updatedAt: new Date().toISOString(),
  };

  if (idx >= 0) existingArr[idx] = record;
  else existingArr.push(record);

  process.env[cleanKey] = newVal;

  await SystemSettingModel.findOneAndUpdate(
    { key: CUSTOM_VAULT_KEY },
    {
      key: CUSTOM_VAULT_KEY,
      category: 'VAULT',
      value: { __vaultEnc: encryptVaultJson(existingArr as unknown as Record<string, string>) },
    },
    { upsert: true, new: true }
  );

  return record;
}

export async function revealCustomVaultCredential(idOrKey: string): Promise<string> {
  const doc = await SystemSettingModel.findOne({ key: CUSTOM_VAULT_KEY }).lean();
  const enc = (doc?.value as { __vaultEnc?: string } | undefined)?.__vaultEnc;
  const list = enc ? (decryptVaultJson(enc) as unknown as Array<Record<string, unknown>>) : [];
  const found = Array.isArray(list) ? list.find((c) => c.id === idOrKey || c.envKey === idOrKey) : null;
  if (!found) throw new Error('Custom credential not found');
  return String(found.value || '');
}

export async function deleteCustomVaultCredential(idOrKey: string): Promise<void> {
  const doc = await SystemSettingModel.findOne({ key: CUSTOM_VAULT_KEY }).lean();
  const enc = (doc?.value as { __vaultEnc?: string } | undefined)?.__vaultEnc;
  const list = enc ? (decryptVaultJson(enc) as unknown as Array<Record<string, unknown>>) : [];
  if (!Array.isArray(list)) return;

  const target = list.find((c) => c.id === idOrKey || c.envKey === idOrKey);
  if (target?.envKey) delete process.env[String(target.envKey)];
  const next = list.filter((c) => c.id !== idOrKey && c.envKey !== idOrKey);

  await SystemSettingModel.findOneAndUpdate(
    { key: CUSTOM_VAULT_KEY },
    {
      key: CUSTOM_VAULT_KEY,
      category: 'VAULT',
      value: { __vaultEnc: encryptVaultJson(next as unknown as Record<string, string>) },
    },
    { upsert: true, new: true }
  );
}

export async function testVaultProvider(providerCode: string): Promise<{ ok: boolean; status: string; message: string; details?: unknown }> {
  let ok = false;
  let message = 'Tested configuration';
  let details: unknown = null;

  try {
    if (providerCode === 'GOOGLE_MAPS') {
      if (!env.googleMapsApiKey) {
        return { ok: false, status: 'CONFIGURATION_REQUIRED', message: 'Google Maps API Key is not set.' };
      }
      const keyToTest = env.googleMapsServerKey || env.googleMapsApiKey;
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=Banjara+Hills+Hyderabad+500034&key=${encodeURIComponent(keyToTest)}`
      );
      const data = (await res.json()) as { status?: string; error_message?: string; results?: Array<{ formatted_address?: string }> };
      if (data.status === 'OK') {
        ok = true;
        message = `Google Maps Geocoding OK: ${data.results?.[0]?.formatted_address || 'Hyderabad verified'}`;
      } else if (data.status === 'REQUEST_DENIED' && /referer restrictions/i.test(data.error_message || '')) {
        // Browser key with HTTP referrer restrictions is valid for frontend Maps JS API,
        // but Google blocks server-side REST Geocoding calls with referrer-restricted keys.
        const jsCheck = await fetch(
          `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(env.googleMapsApiKey)}&libraries=places&region=IN`,
          { headers: { Referer: env.storefrontUrl || 'https://elitenonveg.com/' } }
        );
        ok = jsCheck.ok;
        message = jsCheck.ok
          ? 'Google Maps Browser Key active (HTTP referrer-restricted). Frontend maps work on allowed domains; add a separate unrestricted GOOGLE_MAPS_SERVER_KEY only if you need server-side geocoding.'
          : `Google Maps JS check returned HTTP ${jsCheck.status}`;
      } else {
        message = `Google Maps API returned ${data.status || res.status}${data.error_message ? `: ${data.error_message}` : ''}`;
      }
      details = { status: data.status };
    } else if (providerCode === 'RAZORPAY') {
      if (!env.razorpayKeyId || !env.razorpayKeySecret) {
        return { ok: false, status: 'CONFIGURATION_REQUIRED', message: 'Razorpay Key ID or Secret is missing.' };
      }
      const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders?count=1', { headers: { Authorization: `Basic ${auth}` } });
      if (res.ok) {
        ok = true;
        message = `Razorpay ${env.razorpayMode.toUpperCase()} credentials verified cleanly.`;
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: { description?: string } };
        message = `Razorpay returned HTTP ${res.status}: ${err?.error?.description || 'Authentication failed'}`;
      }
    } else if (providerCode === 'FIREBASE_ADMIN') {
      const token = await getFirebaseAccessToken();
      ok = Boolean(token);
      message = `Firebase Admin OAuth2 token generated cleanly for ${env.firebaseProjectId}.`;
    } else if (providerCode === 'FIREBASE_WEB') {
      ok = Boolean(env.firebaseApiKey && env.firebaseAppId && env.firebaseVapidKey);
      message = ok ? 'Firebase Web SDK & VAPID config ready.' : 'Missing Firebase Web API Key, App ID, or VAPID key.';
    } else if (providerCode === 'CLOUDINARY') {
      if (!env.cloudinaryCloudName || !env.cloudinaryApiKey || !env.cloudinaryApiSecret) {
        return { ok: false, status: 'CONFIGURATION_REQUIRED', message: 'Cloudinary Cloud Name, API Key, or Secret is missing.' };
      }
      const auth = Buffer.from(`${env.cloudinaryApiKey}:${env.cloudinaryApiSecret}`).toString('base64');
      const res = await fetch(`https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/resources/image?max_results=1`, {
        headers: { Authorization: `Basic ${auth}` },
      });
      if (res.ok) {
        ok = true;
        message = `Cloudinary CDN (${env.cloudinaryCloudName}) verified cleanly.`;
      } else {
        message = `Cloudinary ping returned HTTP ${res.status}`;
      }
    } else if (providerCode === 'OPENAI') {
      if (!env.openaiApiKey) return { ok: false, status: 'CONFIGURATION_REQUIRED', message: 'OpenAI API Key missing.' };
      const res = await fetch('https://api.openai.com/v1/models?limit=1', {
        headers: { Authorization: `Bearer ${env.openaiApiKey}` },
      });
      ok = res.ok;
      message = ok ? `OpenAI API Key valid (${env.openaiModel}).` : `OpenAI returned HTTP ${res.status}`;
    } else if (providerCode === 'WHATSAPP') {
      if (!env.whatsappToken || !env.whatsappPhoneNumberId) {
        return { ok: false, status: 'CONFIGURATION_REQUIRED', message: 'WhatsApp Token or Phone Number ID missing.' };
      }
      const res = await fetch(`https://graph.facebook.com/v19.0/${encodeURIComponent(env.whatsappPhoneNumberId)}`, {
        headers: { Authorization: `Bearer ${env.whatsappToken}` },
      });
      ok = res.ok;
      message = ok ? 'WhatsApp Cloud API verified.' : `WhatsApp Graph API returned HTTP ${res.status}`;
    } else {
      ok = true;
      message = 'Configuration saved cleanly.';
    }
  } catch (err) {
    ok = false;
    message = err instanceof Error ? err.message : 'Connection test failed';
  }

  await IntegrationSettingModel.findOneAndUpdate(
    { provider: providerCode },
    {
      $set: {
        status: ok ? 'CONNECTED' : 'ERROR',
        lastCheckedAt: new Date(),
        ...(ok ? { lastSuccessAt: new Date(), lastError: undefined } : { lastError: message }),
      },
    }
  );

  return { ok, status: ok ? 'CONNECTED' : 'ERROR', message, details };
}
