import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';

let cachedAccessToken: { token: string; expiresAt: number } | null = null;
let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

export function resetFirebaseTokenCache(): void {
  cachedAccessToken = null;
}

function normalizePrivateKey(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n');
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(env.firebaseProjectId && env.firebaseClientEmail && env.firebasePrivateKey);
}

export function isFirebaseWebConfigured(): boolean {
  return Boolean(env.firebaseApiKey && env.firebaseProjectId && env.firebaseAppId);
}

export function getPublicFirebaseConfig() {
  return {
    enabled: isFirebaseWebConfigured(),
    pushEnabled: Boolean(isFirebaseWebConfigured() && env.firebaseVapidKey),
    apiKey: env.firebaseApiKey,
    authDomain: env.firebaseAuthDomain,
    projectId: env.firebaseProjectId,
    storageBucket: env.firebaseStorageBucket,
    messagingSenderId: env.firebaseMessagingSenderId,
    appId: env.firebaseAppId,
    measurementId: env.ga4MeasurementId,
    vapidKey: env.firebaseVapidKey,
  };
}

export async function getFirebaseAccessToken(): Promise<string> {
  if (!isFirebaseAdminConfigured()) {
    throw new Error('Firebase Admin credentials are not configured in .env');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessToken.expiresAt > nowSec + 120) {
    return cachedAccessToken.token;
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: env.firebaseClientEmail,
      scope: 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/cloud-platform',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const unsigned = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = base64UrlEncode(signer.sign(normalizePrivateKey(env.firebasePrivateKey)));
  const assertion = `${unsigned}.${signature}`;

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const json = (await resp.json()) as { access_token?: string; expires_in?: number; error?: string; error_description?: string };
  if (!resp.ok || !json.access_token) {
    throw new Error(`Firebase OAuth2 failed: ${json.error_description || json.error || resp.status}`);
  }

  cachedAccessToken = {
    token: json.access_token,
    expiresAt: nowSec + Number(json.expires_in || 3600),
  };
  return json.access_token;
}

export interface FcmSendPayload {
  tokens: string[];
  title: string;
  body: string;
  url?: string;
  imageUrl?: string;
  data?: Record<string, string>;
}

export async function sendFcmPushBatch(payload: FcmSendPayload): Promise<{
  sent: number;
  failed: number;
  invalidTokens: string[];
}> {
  const uniqueTokens = Array.from(new Set(payload.tokens.map((t) => String(t || '').trim()).filter(Boolean)));
  if (!uniqueTokens.length || !isFirebaseAdminConfigured()) {
    return { sent: 0, failed: 0, invalidTokens: [] };
  }

  const accessToken = await getFirebaseAccessToken();
  const endpoint = `https://fcm.googleapis.com/v1/projects/${env.firebaseProjectId}/messages:send`;
  const invalidTokens: string[] = [];
  let sent = 0;
  let failed = 0;

  const stringData: Record<string, string> = {
    url: payload.url || '/',
    ...(payload.data || {}),
  };

  for (let i = 0; i < uniqueTokens.length; i += 20) {
    const chunk = uniqueTokens.slice(i, i + 20);
    await Promise.all(
      chunk.map(async (token) => {
        try {
          const messageBody = {
            message: {
              token,
              notification: {
                title: payload.title,
                body: payload.body,
                ...(payload.imageUrl ? { image: payload.imageUrl } : {}),
              },
              webpush: {
                notification: {
                  icon: '/icon-192.png?v=4',
                  badge: '/icon-192.png?v=4',
                },
                fcm_options: {
                  link: payload.url || '/',
                },
              },
              data: stringData,
            },
          };

          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(messageBody),
          });

          if (resp.ok) {
            sent += 1;
            return;
          }

          failed += 1;
          const errText = await resp.text();
          if (errText.includes('UNREGISTERED') || errText.includes('Requested entity was not found') || errText.includes('not a valid FCM registration token')) {
            invalidTokens.push(token);
          }
        } catch {
          failed += 1;
        }
      })
    );
  }

  return { sent, failed, invalidTokens };
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const nowMs = Date.now();
  if (cachedGoogleCerts && cachedGoogleCerts.expiresAt > nowMs) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public certificates');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const certs = (await resp.json()) as Record<string, string>;
  cachedGoogleCerts = { certs, expiresAt: nowMs + ttlMs };
  return certs;
}

export interface VerifiedFirebaseIdentity {
  uid: string;
  email?: string;
  emailVerified: boolean;
  phoneNumber?: string;
  name?: string;
  picture?: string;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseIdentity> {
  if (!env.firebaseProjectId) {
    throw new Error('FIREBASE_PROJECT_ID is not configured');
  }
  const decodedComplete = jwt.decode(idToken, { complete: true }) as {
    header?: { kid?: string; alg?: string };
  } | null;

  const kid = decodedComplete?.header?.kid;
  if (!kid || decodedComplete?.header?.alg !== 'RS256') {
    throw new Error('Invalid Firebase ID token header');
  }

  const certs = await getFirebasePublicCerts();
  const cert = certs[kid];
  if (!cert) {
    throw new Error('Firebase signing certificate not found for token');
  }

  const verified = jwt.verify(idToken, cert, {
    algorithms: ['RS256'],
    audience: env.firebaseProjectId,
    issuer: `https://securetoken.google.com/${env.firebaseProjectId}`,
  }) as {
    sub?: string;
    user_id?: string;
    email?: string;
    email_verified?: boolean;
    phone_number?: string;
    name?: string;
    picture?: string;
  };

  const uid = verified.sub || verified.user_id;
  if (!uid) {
    throw new Error('Firebase token missing subject');
  }

  return {
    uid,
    email: verified.email ? verified.email.toLowerCase() : undefined,
    emailVerified: Boolean(verified.email_verified),
    phoneNumber: verified.phone_number,
    name: verified.name,
    picture: verified.picture,
  };
}
