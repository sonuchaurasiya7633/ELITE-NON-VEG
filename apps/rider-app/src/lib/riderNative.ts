import type { GpsState, RiderPosition, TripProgress } from './useRiderLocation';

type Listening = { remove: () => void } | Promise<{ remove: () => void }>;

/** The Android app around this website (mobile/rider-android, RiderLocationPlugin.java). It sends the position itself. */
export interface RiderNative {
  start: (options: { isOnline: boolean; isOnTrip: boolean }) => Promise<void>;
  stop: () => Promise<void>;
  alert: (message: { title: string; body: string }) => Promise<void>;
  openSettings: () => Promise<void>;
  addListener: {
    (event: 'state', listener: (data: { state: GpsState }) => void): Listening;
    (event: 'position', listener: (position: RiderPosition) => void): Listening;
    (event: 'trip', listener: (trip: TripProgress) => void): Listening;
  };
}

/** Null in a browser. */
export function riderNative(): RiderNative | null {
  if (typeof window === 'undefined') return null;
  const { Capacitor } = window as unknown as { Capacitor?: { Plugins?: { RiderLocation?: RiderNative } } };
  return Capacitor?.Plugins?.RiderLocation || null;
}
