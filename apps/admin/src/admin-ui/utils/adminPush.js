'use client';

import { initializeApp, getApps } from 'firebase/app';

let cachedCfg = null;

async function fetchConfig() {
  if (cachedCfg?.apiKey && cachedCfg?.projectId) return cachedCfg;
  try {
    const res = await fetch('/api/v1/notifications/firebase-config');
    const json = await res.json();
    if (json?.data?.apiKey && json?.data?.projectId) {
      cachedCfg = json.data;
      return cachedCfg;
    }
  } catch {
    // ignore
  }
  return null;
}

async function getAdminFirebaseApp() {
  const cfg = await fetchConfig();
  if (!cfg?.apiKey || !cfg?.projectId || !cfg?.appId) return null;
  const app = getApps().length > 0 ? getApps()[0] : initializeApp({
    apiKey: cfg.apiKey,
    authDomain: cfg.authDomain,
    projectId: cfg.projectId,
    ...(cfg.storageBucket ? { storageBucket: cfg.storageBucket } : {}),
    messagingSenderId: cfg.messagingSenderId,
    appId: cfg.appId,
  });
  return { app, cfg };
}

export async function attachAdminForegroundPush(onMsg) {
  if (typeof window === 'undefined') return;
  try {
    const resolved = await getAdminFirebaseApp();
    if (!resolved) return;
    const { isSupported, getMessaging, onMessage } = await import('firebase/messaging');
    if (!(await isSupported())) return;
    const messaging = getMessaging(resolved.app);
    onMessage(messaging, (payload) => {
      onMsg?.({
        title: payload.notification?.title || 'Admin Live Alert',
        body: payload.notification?.body || '',
        url: payload.fcmOptions?.link || payload.data?.url || '/',
      });
    });
  } catch {
    // ignore
  }
}

export async function registerAdminPushToken(authToken, requestPermission = true) {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return { granted: false, reason: 'Browser push not supported' };
  }
  let permission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { granted: false, reason: 'Push permission not granted' };
  }
  const resolved = await getAdminFirebaseApp();
  if (!resolved?.cfg?.vapidKey) {
    return { granted: true, reason: 'VAPID key unavailable' };
  }
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => navigator.serviceWorker.ready);
    await navigator.serviceWorker.ready;
    const { isSupported, getMessaging, getToken } = await import('firebase/messaging');
    if (!(await isSupported())) return { granted: true, reason: 'Messaging unsupported' };
    const messaging = getMessaging(resolved.app);
    const fcmToken = await getToken(messaging, {
      vapidKey: resolved.cfg.vapidKey,
      serviceWorkerRegistration: reg,
    });
    if (!fcmToken) return { granted: true, reason: 'Could not generate push token' };

    await fetch('/api/v1/notifications/register-token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        token: fcmToken,
        platform: 'WEB',
        appRole: 'ADMIN',
        topics: ['admin', 'orders', 'tickets'],
      }),
    });
    return { granted: true, token: fcmToken };
  } catch (err) {
    return { granted: true, reason: err instanceof Error ? err.message : 'Admin push failed' };
  }
}
