'use client';

import { useEffect, useRef, useState } from 'react';
import { riderNative } from './riderNative';
import { riderApi } from './riderSession';

export type GpsState = 'off' | 'searching' | 'live' | 'denied' | 'unsupported' | 'noSignal' | 'notSent';

export interface RiderPosition {
  lat: number;
  lng: number;
  heading: number | null;
  accuracy: number;
}

export interface TripProgress {
  orderNumber: string;
  distanceMeters: number | null;
  etaAt: string | null;
  /** Only sent when the route is new. */
  route?: string | null;
}

/** On a delivery the customer watches the map; while waiting for orders the hub only needs a rough idea. */
const ON_TRIP = { gapMs: 4000, moveMeters: 10, heartbeatMs: 15000 };
const WAITING = { gapMs: 30000, moveMeters: 100, heartbeatMs: 60000 };

const metersBetween = (a: RiderPosition, b: RiderPosition) =>
  Math.hypot((a.lat - b.lat) * 110540, (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180));
const numberOrNull = (value: number | null) => (value === null || Number.isNaN(value) ? null : value);

/**
 * Sends the position of the phone to the server while the rider is Online or has a delivery. A browser does it here and
 * keeps the screen on during a delivery. Inside the Android app a service does it, also with the screen locked.
 */
export function useRiderLocation({
  isSignedIn,
  isReady,
  isOnline,
  isOnTrip,
  onProgress,
}: {
  isSignedIn: boolean;
  /** False while the login and the orders are still loading: a running service is left alone until they are known. */
  isReady: boolean;
  isOnline: boolean;
  isOnTrip: boolean;
  onProgress: (trip: TripProgress) => void;
}) {
  const enabled = isSignedIn && (isOnline || isOnTrip);
  const [state, setState] = useState<GpsState>('off');
  const [position, setPosition] = useState<RiderPosition | null>(null);
  const onProgressRef = useRef(onProgress);
  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    const native = riderNative();
    if (!native) return undefined;
    const listening = [
      native.addListener('state', (data) => setState(data.state)),
      native.addListener('position', setPosition),
      native.addListener('trip', (trip) => onProgressRef.current(trip)),
    ];
    return () => listening.forEach((one) => void Promise.resolve(one).then((l) => l.remove()));
  }, []);

  useEffect(() => {
    const native = riderNative();
    if (!native || !isReady) return;
    if (enabled) {
      void native.start({ isOnline, isOnTrip });
    } else {
      void native.stop();
      setState('off');
    }
  }, [enabled, isReady, isOnline, isOnTrip]);

  useEffect(() => {
    if (riderNative()) return undefined;
    if (!enabled) {
      setState('off');
      return undefined;
    }
    if (!navigator.geolocation) {
      setState('unsupported');
      return undefined;
    }
    setState('searching');
    const pace = isOnTrip ? ON_TRIP : WAITING;
    let latest: RiderPosition | null = null;
    let sent: RiderPosition | null = null;
    let sentAt = 0;
    let seenAt = 0;
    let isSending = false;
    let isOver = false;

    const send = async () => {
      if (!latest || isSending || isOver) return;
      const current = latest;
      const waited = Date.now() - sentAt;
      const moved = sent ? metersBetween(sent, current) : Infinity;
      if (waited < pace.gapMs || (moved < pace.moveMeters && waited < pace.heartbeatMs)) return;
      isSending = true;
      try {
        const res = await riderApi.post<{ trip: TripProgress | null }>('/riders/location', { ...current, speed: undefined });
        sent = current;
        sentAt = Date.now();
        if (isOver) return;
        setState('live');
        if (res.data?.trip) onProgressRef.current(res.data.trip);
      } catch {
        // No internet: the newest position goes out with the next try
        sentAt = Date.now() - pace.gapMs + 4000;
        if (!isOver) setState('notSent');
      } finally {
        isSending = false;
      }
    };
    const onPosition = ({ coords }: GeolocationPosition) => {
      if (isOver) return;
      seenAt = Date.now();
      latest = {
        lat: coords.latitude,
        lng: coords.longitude,
        accuracy: coords.accuracy,
        heading: numberOrNull(coords.heading),
      };
      setPosition(latest);
      void send();
    };
    const onError = (err: GeolocationPositionError) => {
      if (isOver) return;
      // Anything but a refusal (tunnel, basement) passes by itself: the watch keeps running.
      if (err.code === err.PERMISSION_DENIED) setState('denied');
      else if (Date.now() - seenAt > 30000) setState('noSignal');
    };
    const options: PositionOptions = { enableHighAccuracy: isOnTrip, maximumAge: 3000, timeout: 20000 };
    const watch = navigator.geolocation.watchPosition(onPosition, onError, options);
    // A phone that stands still may stop reporting, so ask again.
    const timer = window.setInterval(() => {
      if (Date.now() - seenAt > 10000) navigator.geolocation.getCurrentPosition(onPosition, onError, options);
      else void send();
    }, 5000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') navigator.geolocation.getCurrentPosition(onPosition, onError, options);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      isOver = true;
      navigator.geolocation.clearWatch(watch);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, isOnTrip]);

  // A locked screen stops the GPS of a web app, so the screen stays on during a delivery.
  useEffect(() => {
    if (riderNative() || !enabled || !isOnTrip || !('wakeLock' in navigator)) return undefined;
    let lock: WakeLockSentinel | null = null;
    let isOver = false;
    const keepOn = async () => {
      if (document.visibilityState !== 'visible') return;
      const next = await navigator.wakeLock.request('screen').catch(() => null);
      if (isOver) void next?.release();
      else lock = next;
    };
    void keepOn();
    document.addEventListener('visibilitychange', keepOn);
    return () => {
      isOver = true;
      document.removeEventListener('visibilitychange', keepOn);
      void lock?.release();
    };
  }, [enabled, isOnTrip]);

  return { state, position };
}
