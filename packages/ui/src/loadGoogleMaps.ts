import type { GoogleMaps } from './googleMapsTypes.js';

type MapsWindow = Window & { google?: { maps?: GoogleMaps }; gm_authFailure?: () => void; __eliteMapsReady?: () => void };

let loading: Promise<GoogleMaps | null> | null = null;
let refused = false;
const onRefused = new Set<() => void>();

/** Calls back when Google refuses the key (wrong website, no billing). That is only known after the map was drawn. */
export function whenMapsRefused(callback: () => void): () => void {
  if (refused) callback();
  onRefused.add(callback);
  return () => onRefused.delete(callback);
}

/** Loads the Google Maps script once per page, however many maps the page shows. Null when it cannot be used. */
export function loadGoogleMaps(apiKey: string): Promise<GoogleMaps | null> {
  if (typeof window === 'undefined' || !apiKey || refused) return Promise.resolve(null);
  const win = window as MapsWindow;
  if (win.google?.maps?.Map) return Promise.resolve(win.google.maps);
  loading ??= new Promise<GoogleMaps | null>((resolve) => {
    win.gm_authFailure = () => {
      refused = true;
      onRefused.forEach((callback) => callback());
      resolve(null);
    };
    win.__eliteMapsReady = () => resolve(win.google?.maps?.Map ? win.google.maps : null);
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&region=IN&callback=__eliteMapsReady`;
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      script.remove();
      loading = null; // Offline: the next map tries again
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return loading;
}
