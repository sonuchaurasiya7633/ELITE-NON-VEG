'use client';

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';

export function playRiderDispatchChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const tones = [740, 987.77, 1174.66];
    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.11);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.11 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.11);
      osc.stop(ctx.currentTime + idx * 0.11 + 0.3);
    });
  } catch {
    // Ignore autoplay restriction until user gesture
  }
}

interface PublicFirebaseConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  vapidKey?: string;
}

let cachedCfg: PublicFirebaseConfig | null = null;

async function getFirebaseConfig(): Promise<PublicFirebaseConfig | null> {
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

async function ensureRiderApp(): Promise<{ app: FirebaseApp; cfg: PublicFirebaseConfig } | null> {
  const cfg = await getFirebaseConfig();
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

export async function attachRiderForegroundPush(onMessageReceived: (payload: { title: string; body: string }) => void) {
  if (typeof window === 'undefined') return;
  try {
    const resolved = await ensureRiderApp();
    if (!resolved) return;
    const { isSupported, getMessaging, onMessage } = await import('firebase/messaging');
    if (!(await isSupported())) return;
    const messaging = getMessaging(resolved.app);
    onMessage(messaging, (payload) => {
      const title = payload.notification?.title || 'New Delivery Alert';
      const body = payload.notification?.body || '';
      onMessageReceived({ title, body });
    });
  } catch {
    // ignore unsupported contexts
  }
}

export async function registerRiderPushToken(
  authToken: string,
  requestPermission = true,
  riderId?: string,
  phone?: string
): Promise<{ granted: boolean; token?: string; reason?: string }> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return { granted: false, reason: 'Push notifications unsupported on this browser' };
  }
  let permission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { granted: false, reason: 'Push permission not granted' };
  }
  const resolved = await ensureRiderApp();
  if (!resolved?.cfg?.vapidKey) {
    return { granted: true, reason: 'VAPID key unavailable' };
  }
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
    const { isSupported, getMessaging, getToken } = await import('firebase/messaging');
    if (!(await isSupported())) {
      return { granted: true, reason: 'Browser messaging unsupported' };
    }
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
        appRole: 'RIDER',
        ...(riderId ? { riderId } : {}),
        ...(phone ? { phone } : {}),
        topics: ['riders', 'dispatch'],
      }),
    });
    return { granted: true, token: fcmToken };
  } catch (err) {
    return { granted: true, reason: err instanceof Error ? err.message : 'Push subscription failed' };
  }
}
