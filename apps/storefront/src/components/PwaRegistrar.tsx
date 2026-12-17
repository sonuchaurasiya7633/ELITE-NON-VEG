'use client';

import { useEffect } from 'react';
import { initFirebaseClient, registerPushSubscription } from '../lib/firebase';

export function PwaRegistrar() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    }
    initFirebaseClient().then(() => {
      if ('Notification' in window && Notification.permission === 'granted') {
        registerPushSubscription(false).catch(() => {});
      }
    });
  }, []);
  return null;
}
