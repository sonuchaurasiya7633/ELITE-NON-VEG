import fs from 'node:fs';
import { ROOT_ENV_PATH, syncEnvObjectFromProcessEnv } from './env.js';
import { resetFirebaseTokenCache } from '../modules/platform/firebaseService.js';

export interface ParsedEnvEntry {
  key: string;
  category: string;
  isSecret: boolean;
  hasValue: boolean;
  previewValue: string;
}

const SENSITIVE_KEY_RE = /(SECRET|PRIVATE_KEY|PASSWORD|PASS|TOKEN|MONGODB_URI|REDIS_URL|API_KEY|SIGNING|CERT|VAPID)/i;
const PUBLIC_EXCEPTION_RE = /^(NEXT_PUBLIC_FIREBASE_API_KEY|NEXT_PUBLIC_FIREBASE_APP_ID|NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN|NEXT_PUBLIC_FIREBASE_PROJECT_ID|NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID|NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET|NEXT_PUBLIC_GA4_MEASUREMENT_ID|NEXT_PUBLIC_RAZORPAY_KEY_ID|NEXT_PUBLIC_API_BASE_URL|NEXT_PUBLIC_SOCKET_URL)$/i;

export function isSecretEnvKey(key: string): boolean {
  if (PUBLIC_EXCEPTION_RE.test(key)) return false;
  return SENSITIVE_KEY_RE.test(key);
}

function inferEnvCategory(key: string, currentSection = ''): string {
  if (/RAZORPAY/i.test(key)) return 'Razorpay';
  if (/FIREBASE|FCM/i.test(key)) return 'Firebase & Push';
  if (/CLOUDINARY/i.test(key)) return 'Cloudinary CDN';
  if (/GOOGLE_MAPS|STORE_HUB/i.test(key)) return 'Google Maps & Hub';
  if (/MONGODB|REDIS|IN_MEMORY/i.test(key)) return 'Database & Cache';
  if (/JWT|OTP|BCRYPT|MCP/i.test(key)) return 'Security & Auth';
  if (/OPENAI|AI_/i.test(key)) return 'OpenAI & AI';
  if (/WHATSAPP|SMTP|SMS/i.test(key)) return 'Messaging';
  if (/GA4|META|GSC/i.test(key)) return 'Analytics & SEO';
  if (/URL|PORT|NODE_ENV|TIMEZONE/i.test(key)) return 'App & Runtime';
  return currentSection || 'General';
}

function maskValue(val: string): string {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  if (s.length <= 12) return `${s.slice(0, 2)}••••${s.slice(-2)}`;
  return `${s.slice(0, 5)}••••••${s.slice(-4)}`;
}

function unquoteEnvValue(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function serializeEnvValue(val: string): string {
  const s = String(val ?? '').trim();
  if (!s) return '';
  if (/[\n\r#"' ]/.test(s)) {
    const escaped = s.replace(/\r?\n/g, '\\n').replace(/"/g, '\\"');
    return `"${escaped}"`;
  }
  return s;
}

function readRawEnvLines(): string[] {
  if (!fs.existsSync(ROOT_ENV_PATH)) return [];
  return fs.readFileSync(ROOT_ENV_PATH, 'utf8').split(/\r?\n/);
}

function writeRawEnvLines(lines: string[]): void {
  fs.writeFileSync(ROOT_ENV_PATH, lines.join('\n'), 'utf8');
}

export function readEnvFileMap(): Array<{ key: string; value: string; category: string }> {
  const lines = readRawEnvLines();
  const entries: Array<{ key: string; value: string; category: string }> = [];
  const seen = new Set<string>();
  let currentSection = '';

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('#')) {
      currentSection = trimmed.replace(/^#+\s*/, '').slice(0, 32);
      continue;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    if (!/^[A-Z0-9_]+$/i.test(key)) continue;
    const rawVal = line.slice(eqIdx + 1);
    const val = unquoteEnvValue(rawVal);
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({
      key,
      value: val,
      category: inferEnvCategory(key, currentSection),
    });
  }

  return entries;
}

export function listAllEnvVariables(): { filePath: string; items: ParsedEnvEntry[] } {
  const fileEntries = readEnvFileMap();
  const items: ParsedEnvEntry[] = fileEntries.map((entry) => {
    const effective = String(process.env[entry.key] ?? entry.value ?? '').trim();
    const isSecret = isSecretEnvKey(entry.key);
    const hasValue = Boolean(effective);
    return {
      key: entry.key,
      category: entry.category,
      isSecret,
      hasValue,
      previewValue: isSecret ? (hasValue ? maskValue(effective) : '') : effective,
    };
  });

  return { filePath: ROOT_ENV_PATH, items };
}

export function revealSingleEnvVariable(rawKey: string): string {
  const key = String(rawKey || '').trim().toUpperCase();
  const found = readEnvFileMap().find((e) => e.key.toUpperCase() === key);
  const val = process.env[key] ?? found?.value ?? '';
  return String(val).trim();
}

export function upsertEnvFileVariable(rawKey: string, rawValue: string): { key: string; savedToFile: boolean } {
  const key = String(rawKey || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_');
  if (!key) throw new Error('Valid ENV key name is required');

  const cleanValue = String(rawValue ?? '').trim();
  const serialized = serializeEnvValue(cleanValue);

  const lines = readRawEnvLines();
  let replaced = false;
  const nextLines = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return line;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) return line;
    const lineKey = line.slice(0, eqIdx).trim();
    if (lineKey === key) {
      replaced = true;
      return `${key}=${serialized}`;
    }
    return line;
  });

  if (!replaced) {
    nextLines.push(`${key}=${serialized}`);
  }

  writeRawEnvLines(nextLines);
  process.env[key] = cleanValue.replace(/\\n/g, '\n');

  // Keep mirrored paired keys synchronized automatically
  if (key === 'RAZORPAY_KEY_ID') {
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = cleanValue;
  } else if (key === 'GOOGLE_MAPS_API_KEY') {
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = cleanValue;
  } else if (key === 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY') {
    process.env.GOOGLE_MAPS_API_KEY = cleanValue;
  }

  syncEnvObjectFromProcessEnv();
  if (/FIREBASE/i.test(key)) resetFirebaseTokenCache();

  return { key, savedToFile: true };
}

export function deleteEnvFileVariable(rawKey: string, mode: 'clear' | 'remove' = 'clear'): { key: string; mode: string } {
  const key = String(rawKey || '').trim().toUpperCase();
  if (!key) throw new Error('ENV key name is required');

  const lines = readRawEnvLines();
  const nextLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      nextLines.push(line);
      continue;
    }
    const eqIdx = line.indexOf('=');
    const lineKey = eqIdx > 0 ? line.slice(0, eqIdx).trim() : '';
    if (lineKey === key) {
      if (mode === 'clear') {
        nextLines.push(`${key}=`);
      }
      continue;
    }
    nextLines.push(line);
  }

  writeRawEnvLines(nextLines);
  if (mode === 'clear') {
    process.env[key] = '';
  } else {
    delete process.env[key];
  }

  syncEnvObjectFromProcessEnv();
  if (/FIREBASE/i.test(key)) resetFirebaseTokenCache();

  return { key, mode };
}
