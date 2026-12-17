import { env } from '../../config/env.js';
import { distanceMeters, type Point } from './geo.js';

const TIMEOUT_MS = 8000;

/** The browser key only works here while it has no website restriction, so a live server needs its own. */
const serverKey = () => env.googleMapsServerKey || env.googleMapsApiKey;

export interface RoutePlan {
  /** Encoded polyline. Missing when Google could not be asked and the numbers are only an estimate. */
  polyline?: string;
  distanceMeters: number;
  durationSeconds: number;
}

/** Streets are longer than the straight line, and city traffic is about 20 km/h. */
function estimateRoute(from: Point, to: Point): RoutePlan {
  const meters = distanceMeters(from, to) * 1.4;
  return { distanceMeters: Math.round(meters), durationSeconds: Math.round(meters / (20 / 3.6)) };
}

/** Driving route with current traffic (Google Routes API). Falls back to an estimate, never throws. */
export async function planRoute(from: Point, to: Point): Promise<RoutePlan> {
  if (!serverKey()) return estimateRoute(from, to);
  const place = ({ lat, lng }: Point) => ({ location: { latLng: { latitude: lat, longitude: lng } } });
  try {
    const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': serverKey(),
        'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline',
      },
      body: JSON.stringify({
        origin: place(from),
        destination: place(to),
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
      }),
    });
    const json = (await response.json().catch(() => ({}))) as {
      routes?: Array<{ duration?: string; distanceMeters?: number; polyline?: { encodedPolyline?: string } }>;
      error?: { status?: string };
    };
    const route = json.routes?.[0];
    if (!route?.polyline?.encodedPolyline) {
      console.warn(`[MAPS] no route: ${response.status} ${json.error?.status || ''}`);
      return estimateRoute(from, to);
    }
    return {
      polyline: route.polyline.encodedPolyline,
      distanceMeters: route.distanceMeters || 0,
      durationSeconds: parseInt(route.duration || '0', 10),
    };
  } catch (err) {
    console.warn('[MAPS] route request failed:', (err as Error).name);
    return estimateRoute(from, to);
  }
}

export interface GeocodedPlace {
  formattedAddress?: string;
  lat?: number;
  lng?: number;
  pincode: string;
  locality: string;
}

/** Address -> place, or coordinates -> place. Null when Google has no answer or no key is set. */
export async function geocode(query: { address: string } | Point): Promise<GeocodedPlace | null> {
  if (!serverKey()) return null;
  const params = new URLSearchParams({ key: serverKey() });
  if ('address' in query) {
    params.set('address', query.address);
    params.set('components', 'country:IN|administrative_area:Telangana');
  } else params.set('latlng', `${query.lat},${query.lng}`);
  try {
    const response = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${params}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json = (await response.json()) as {
      status?: string;
      results?: Array<{
        formatted_address?: string;
        geometry?: { location?: Point };
        address_components?: Array<{ long_name: string; types: string[] }>;
      }>;
    };
    const first = json.results?.[0];
    if (json.status !== 'OK' || !first) {
      if (json.status !== 'ZERO_RESULTS') console.warn('[MAPS] geocoding:', json.status);
      return null;
    }
    const part = (...types: string[]) =>
      first.address_components?.find((c) => types.some((type) => c.types.includes(type)))?.long_name || '';
    return {
      formattedAddress: first.formatted_address,
      lat: first.geometry?.location?.lat,
      lng: first.geometry?.location?.lng,
      pincode: part('postal_code'),
      locality: part('sublocality_level_1', 'locality'),
    };
  } catch (err) {
    console.warn('[MAPS] geocoding failed:', (err as Error).name);
    return null;
  }
}
