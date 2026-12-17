'use client';

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { api } from '../services/api';

export interface PublicFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
  vapidKey?: string;
}

const envConfig: PublicFirebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
  measurementId: process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || '',
  vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || '',
};

let resolvedConfigCache: PublicFirebaseConfig | null =
  envConfig.apiKey && envConfig.projectId ? envConfig : null;
let analyticsInstance: import('firebase/analytics').Analytics | null = null;
let analyticsInitialized = false;
let foregroundListenerAttached = false;

export function isFirebaseConfigured(): boolean {
  const cfg = resolvedConfigCache || envConfig;
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}

export async function resolveFirebaseConfig(): Promise<PublicFirebaseConfig | null> {
  if (resolvedConfigCache?.apiKey && resolvedConfigCache?.projectId && resolvedConfigCache?.appId) {
    return resolvedConfigCache;
  }
  if (typeof window === 'undefined') return null;
  try {
    const res = await api.get<PublicFirebaseConfig & { enabled?: boolean }>('/notifications/firebase-config');
    if (res.data?.apiKey && res.data?.projectId && res.data?.appId) {
      resolvedConfigCache = {
        apiKey: res.data.apiKey,
        authDomain: res.data.authDomain,
        projectId: res.data.projectId,
        storageBucket: res.data.storageBucket,
        messagingSenderId: res.data.messagingSenderId,
        appId: res.data.appId,
        measurementId: res.data.measurementId,
        vapidKey: res.data.vapidKey,
      };
      return resolvedConfigCache;
    }
  } catch {
    // Graceful fallback when backend is offline
  }
  return null;
}

export function getFirebaseApp(): FirebaseApp | null {
  if (getApps().length > 0) return getApps()[0];
  const cfg = resolvedConfigCache || envConfig;
  if (!cfg.apiKey || !cfg.projectId || !cfg.appId) return null;
  return initializeApp({
    apiKey: cfg.apiKey,
    authDomain: cfg.authDomain,
    projectId: cfg.projectId,
    ...(cfg.storageBucket ? { storageBucket: cfg.storageBucket } : {}),
    messagingSenderId: cfg.messagingSenderId,
    appId: cfg.appId,
    ...(cfg.measurementId ? { measurementId: cfg.measurementId } : {}),
  });
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  return app ? getAuth(app) : null;
}

export async function initFirebaseClient(onForegroundMessage?: (payload: { title?: string; body?: string; url?: string }) => void): Promise<FirebaseApp | null> {
  if (typeof window === 'undefined') return null;
  const cfg = await resolveFirebaseConfig();
  if (!cfg) return null;

  const app = getFirebaseApp();
  if (!app) return null;

  if (!analyticsInitialized && cfg.measurementId) {
    analyticsInitialized = true;
    try {
      const { isSupported, getAnalytics } = await import('firebase/analytics');
      if (await isSupported()) {
        analyticsInstance = getAnalytics(app);
      }
    } catch {
      // Analytics blocked by adblocker/environment
    }
  }

  if (!foregroundListenerAttached) {
    try {
      const { isSupported, getMessaging, onMessage } = await import('firebase/messaging');
      if (await isSupported()) {
        foregroundListenerAttached = true;
        const messaging = getMessaging(app);
        onMessage(messaging, (payload) => {
          const title = payload.notification?.title || payload.data?.title || 'Elite Nonveg';
          const body = payload.notification?.body || payload.data?.body || '';
          const url = payload.fcmOptions?.link || payload.data?.url || '/';
          onForegroundMessage?.({ title, body, url });
        });
      }
    } catch {
      // Messaging unsupported in this browser context
    }
  }

  return app;
}

export async function trackFirebaseEvent(eventName: string, params: Record<string, unknown> = {}): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if (!analyticsInstance) {
      await initFirebaseClient();
    }
    if (!analyticsInstance) return;
    const { logEvent } = await import('firebase/analytics');
    logEvent(analyticsInstance, eventName, params);
  } catch {
    // Non-blocking analytics
  }
}

export async function registerPushSubscription(
  requestPermission = true,
  context: { phone?: string; orderNumbers?: string[] } = {}
): Promise<{
  granted: boolean;
  token?: string;
  reason?: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return { granted: false, reason: 'Push notifications are not supported on this browser' };
  }

  let permission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { granted: false, reason: 'Notification permission not granted' };
  }

  const cfg = await resolveFirebaseConfig();
  const app = await initFirebaseClient();
  if (!cfg?.vapidKey || !app) {
    return { granted: true, reason: 'Permission granted (VAPID key unavailable)' };
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
    const { isSupported, getMessaging, getToken } = await import('firebase/messaging');
    if (!(await isSupported())) {
      return { granted: true, reason: 'Browser messaging API unavailable' };
    }
    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: cfg.vapidKey,
      serviceWorkerRegistration: registration,
    });
    if (!token) {
      return { granted: true, reason: 'Could not generate push token' };
    }
    window.localStorage.setItem('elite_fcm_token', token);
    await api.post('/notifications/register-token', {
      token,
      platform: 'WEB',
      appRole: 'CUSTOMER',
      ...(context.phone ? { phone: context.phone } : {}),
      ...(context.orderNumbers?.length ? { orderNumbers: context.orderNumbers } : {}),
      topics: ['all', 'orders', 'offers'],
    });
    return { granted: true, token };
  } catch (err) {
    return {
      granted: true,
      reason: err instanceof Error ? err.message : 'Push token registration failed',
    };
  }
}
