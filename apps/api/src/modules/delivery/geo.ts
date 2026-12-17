export interface Point {
  lat: number;
  lng: number;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export function distanceMeters(a: Point, b: Point): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/** Hyderabad and around. Anything else is a wrong pin or a wrong GPS reading. */
export function readHyderabadPoint(value: unknown): Point | null {
  const { lat, lng } = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  return lat > 16.9 && lat < 17.9 && lng > 77.9 && lng < 79.1 ? { lat, lng } : null;
}

/** Google's encoded polyline -> points. */
export function decodePolyline(encoded: string): Point[] {
  const points: Point[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let result = 0;
    let shift = 0;
    let byte = 0;
    do {
      byte = encoded.charCodeAt(index) - 63;
      index += 1;
      result |= (byte & 31) << shift;
      shift += 5;
    } while (byte >= 32 && index < encoded.length);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += next();
    lng += next();
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

/** How far a position is from a route, and how much of the route is still ahead of it. */
export function progressOnRoute(route: Point[], position: Point): { offRouteMeters: number; remainingMeters: number } {
  // Small area, so a flat projection in meters is exact enough.
  const metersPerLng = 111320 * Math.cos(toRadians(position.lat));
  const flat = route.map((p) => ({ x: (p.lng - position.lng) * metersPerLng, y: (p.lat - position.lat) * 110540 }));
  let best = { offRouteMeters: Infinity, segment: 0, share: 0 };
  for (let i = 0; i + 1 < flat.length; i += 1) {
    const dx = flat[i + 1].x - flat[i].x;
    const dy = flat[i + 1].y - flat[i].y;
    const length2 = dx * dx + dy * dy;
    const share = length2 === 0 ? 0 : Math.min(1, Math.max(0, -(flat[i].x * dx + flat[i].y * dy) / length2));
    const off = Math.hypot(flat[i].x + share * dx, flat[i].y + share * dy);
    if (off < best.offRouteMeters) best = { offRouteMeters: off, segment: i, share };
  }
  let remainingMeters = 0;
  for (let i = best.segment; i + 1 < flat.length; i += 1) {
    const length = Math.hypot(flat[i + 1].x - flat[i].x, flat[i + 1].y - flat[i].y);
    remainingMeters += i === best.segment ? length * (1 - best.share) : length;
  }
  return { offRouteMeters: best.offRouteMeters, remainingMeters };
}
