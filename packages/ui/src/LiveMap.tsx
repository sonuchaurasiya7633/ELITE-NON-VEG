'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GInfoWindow, GMap, GMarker, GoogleMaps, GPolyline, LatLng } from './googleMapsTypes.js';
import { loadGoogleMaps, whenMapsRefused } from './loadGoogleMaps.js';

export interface LiveMapMarker extends LatLng {
  id: string;
  kind: 'hub' | 'rider' | 'riderOffline' | 'home';
  title: string;
  subtitle?: string;
  /** Driving direction in degrees, 0 is north. */
  heading?: number | null;
}

export interface LiveMapProps {
  apiKey: string;
  markers: LiveMapMarker[];
  /** Google's encoded polyline. */
  route?: string | null;
  className?: string;
  label: string;
}

const COLORS: Record<LiveMapMarker['kind'], string> = {
  hub: '#0F2B40',
  rider: '#059669',
  riderOffline: '#94A3B8',
  home: '#D32323',
};
/** Positions arrive every few seconds; in between the marker glides instead of jumping. */
const GLIDE_MS = 1800;

export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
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

interface ShownMarker {
  marker: GMarker;
  data: LiveMapMarker;
  position: LatLng;
  frame: number;
}

function iconFor(maps: GoogleMaps, { kind, heading }: LiveMapMarker) {
  const hasDirection = kind === 'rider' && typeof heading === 'number';
  return {
    path: hasDirection ? maps.SymbolPath.FORWARD_CLOSED_ARROW : maps.SymbolPath.CIRCLE,
    rotation: hasDirection ? heading : 0,
    scale: hasDirection ? 7 : 9,
    fillColor: COLORS[kind],
    fillOpacity: 1,
    strokeColor: '#FFFFFF',
    strokeWeight: 2.5,
  };
}

/** Built as elements, not as HTML text: names come from customers and riders. */
function infoContent({ title, subtitle }: LiveMapMarker): Node {
  const box = document.createElement('div');
  box.style.cssText = 'font:600 12px system-ui,sans-serif;color:#141518';
  box.textContent = title;
  if (subtitle) {
    const line = document.createElement('div');
    line.style.cssText = 'font-weight:400;color:#475569;margin-top:2px';
    line.textContent = subtitle;
    box.appendChild(line);
  }
  return box;
}

/** A map with riders that move smoothly and the route they drive. Shared by the website, the admin panel and the rider app. */
export const LiveMap: React.FC<LiveMapProps> = ({ apiKey, markers, route, className = 'h-72', label }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<GMap | null>(null);
  const shownRef = useRef(new Map<string, ShownMarker>());
  const lineRef = useRef<GPolyline | null>(null);
  const infoRef = useRef<GInfoWindow | null>(null);
  const movedByProgramRef = useRef(false);
  const [maps, setMaps] = useState<GoogleMaps | null>(null);
  const [failed, setFailed] = useState(false);
  const [isFollowing, setIsFollowing] = useState(true);
  const path = useMemo(() => (route ? decodePolyline(route) : []), [route]);

  useEffect(() => {
    if (!apiKey) {
      // Wait briefly for config fetch; if still empty, switch to OpenStreetMap fallback
      const t = window.setTimeout(() => setFailed(true), 1500);
      return () => window.clearTimeout(t);
    }
    let alive = true;
    setFailed(false);
    loadGoogleMaps(apiKey).then((loaded) => {
      if (!alive) return;
      setMaps(() => loaded);
      setFailed(!loaded);
    });
    const stop = whenMapsRefused(() => {
      if (alive) setFailed(true);
    });
    return () => {
      alive = false;
      stop();
    };
  }, [apiKey]);

  const fit = useCallback(() => {
    const map = mapRef.current;
    if (!maps || !map) return;
    const points: LatLng[] = [...markers, ...path];
    if (points.length === 0) return;
    movedByProgramRef.current = true;
    if (points.length === 1) {
      map.setCenter({ lat: points[0].lat, lng: points[0].lng });
      map.setZoom(15);
    } else {
      const bounds = new maps.LatLngBounds();
      points.forEach(({ lat, lng }) => bounds.extend({ lat, lng }));
      map.fitBounds(bounds, 48);
    }
    window.setTimeout(() => {
      movedByProgramRef.current = false;
    }, 600);
  }, [maps, markers, path]);

  useEffect(() => {
    if (!maps || failed || !boxRef.current || mapRef.current) return undefined;
    const first = markers[0] || { lat: 17.4126, lng: 78.4398 };
    const map = new maps.Map(boxRef.current, {
      center: { lat: first.lat, lng: first.lng },
      zoom: 14,
      disableDefaultUI: true,
      zoomControl: true,
      fullscreenControl: true,
      gestureHandling: 'cooperative',
      clickableIcons: false,
    });
    mapRef.current = map;
    infoRef.current = new maps.InfoWindow();
    // Once the person moves the map it stays where they put it.
    const drag = map.addListener('dragstart', () => setIsFollowing(false));
    const zoom = map.addListener('zoom_changed', () => {
      if (!movedByProgramRef.current) setIsFollowing(false);
    });
    const shown = shownRef.current;
    return () => {
      drag.remove();
      zoom.remove();
      shown.forEach(({ marker, frame }) => {
        cancelAnimationFrame(frame);
        marker.setMap(null);
      });
      shown.clear();
      lineRef.current?.setMap(null);
      lineRef.current = null;
      mapRef.current = null;
    };
    // The map is made once; markers are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maps, failed]);

  useEffect(() => {
    const map = mapRef.current;
    if (!maps || !map) return;
    const shown = shownRef.current;
    const ids = new Set(markers.map((m) => m.id));
    shown.forEach((entry, id) => {
      if (ids.has(id)) return;
      cancelAnimationFrame(entry.frame);
      entry.marker.setMap(null);
      shown.delete(id);
    });
    markers.forEach((data) => {
      const target = { lat: data.lat, lng: data.lng };
      const entry = shown.get(data.id);
      if (!entry) {
        const marker = new maps.Marker({
          map,
          position: target,
          title: data.title,
          icon: iconFor(maps, data),
          zIndex: data.kind === 'rider' ? 10 : 1,
        });
        const created: ShownMarker = { marker, data, position: target, frame: 0 };
        marker.addListener('click', () => {
          infoRef.current?.setContent(infoContent(created.data));
          infoRef.current?.open({ map, anchor: marker });
        });
        shown.set(data.id, created);
        return;
      }
      if (entry.data.heading !== data.heading || entry.data.kind !== data.kind) entry.marker.setIcon(iconFor(maps, data));
      entry.data = data;
      const from = entry.position;
      if (from.lat === target.lat && from.lng === target.lng) return;
      cancelAnimationFrame(entry.frame);
      const startedAt = performance.now();
      const step = (now: number) => {
        const share = Math.min(1, (now - startedAt) / GLIDE_MS);
        entry.position = { lat: from.lat + (target.lat - from.lat) * share, lng: from.lng + (target.lng - from.lng) * share };
        entry.marker.setPosition(entry.position);
        if (share < 1) entry.frame = requestAnimationFrame(step);
      };
      entry.frame = requestAnimationFrame(step);
    });
  }, [maps, failed, markers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!maps || !map) return;
    if (!lineRef.current) {
      lineRef.current = new maps.Polyline({ map, path, strokeColor: '#2563EB', strokeOpacity: 0.85, strokeWeight: 5 });
    } else lineRef.current.setPath(path);
  }, [maps, failed, path]);

  useEffect(() => {
    if (isFollowing) fit();
  }, [isFollowing, fit]);

  const focus = markers.find((m) => m.kind === 'rider') || markers.find((m) => m.kind === 'home') || markers[0] || { lat: 17.4126, lng: 78.4398, title: 'Hyderabad' };
  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${className}`} role="region" aria-label={label}>
      {failed ? (
        <LeafletFallbackMap markers={markers} path={path} focus={focus} />
      ) : (
        <React.Fragment key="map">
          <div ref={boxRef} className="h-full w-full" />
          {!isFollowing && (
            <button
              type="button"
              onClick={() => setIsFollowing(true)}
              className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-[#0F2B40] px-4 py-2 text-xs font-bold text-white shadow-lg"
            >
              Re-centre
            </button>
          )}
        </React.Fragment>
      )}
    </div>
  );
};

// ==================== INTERACTIVE OPENSTREETMAP / LEAFLET FALLBACK ====================
interface LeafletLib {
  map: (el: HTMLElement, opts?: Record<string, unknown>) => any;
  tileLayer: (url: string, opts?: Record<string, unknown>) => any;
  circleMarker: (latlng: [number, number], opts?: Record<string, unknown>) => any;
  polyline: (latlngs: Array<[number, number]>, opts?: Record<string, unknown>) => any;
  latLngBounds: (latlngs: Array<[number, number]>) => any;
}

let leafletPromise: Promise<LeafletLib | null> | null = null;

function loadLeaflet(): Promise<LeafletLib | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const win = window as Window & { L?: LeafletLib };
  if (win.L) return Promise.resolve(win.L);
  leafletPromise ??= new Promise((resolve) => {
    if (!document.querySelector('link[data-elite-leaflet]')) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      css.setAttribute('data-elite-leaflet', '1');
      document.head.appendChild(css);
    }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => resolve((window as Window & { L?: LeafletLib }).L || null);
    script.onerror = () => {
      leafletPromise = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return leafletPromise;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const LeafletFallbackMap: React.FC<{ markers: LiveMapMarker[]; path: LatLng[]; focus: LatLng }> = ({ markers, path, focus }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const layerGroupRef = useRef<any[]>([]);
  const [leafletErr, setLeafletErr] = useState(false);

  useEffect(() => {
    let alive = true;
    loadLeaflet().then((L) => {
      if (!alive || !containerRef.current) return;
      if (!L) {
        setLeafletErr(true);
        return;
      }
      if (!mapRef.current) {
        const m = L.map(containerRef.current, { zoomControl: true }).setView([focus.lat, focus.lng], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(m);
        mapRef.current = m;
      }
      const m = mapRef.current;
      layerGroupRef.current.forEach((l) => l.remove());
      layerGroupRef.current = [];

      markers.forEach((item) => {
        const cm = L.circleMarker([item.lat, item.lng], {
          radius: item.kind === 'rider' ? 9 : 8,
          fillColor: COLORS[item.kind],
          color: '#FFFFFF',
          weight: 2.5,
          fillOpacity: 1,
        }).addTo(m);
        const html = `<div style="font:600 12px system-ui,sans-serif;color:#0F2B40">${escapeHtml(item.title)}${
          item.subtitle ? `<div style="font-weight:400;color:#475569;margin-top:2px">${escapeHtml(item.subtitle)}</div>` : ''
        }</div>`;
        cm.bindPopup(html);
        layerGroupRef.current.push(cm);
      });

      if (path.length > 1) {
        const pl = L.polyline(
          path.map((p) => [p.lat, p.lng]),
          { color: '#2563EB', weight: 4, opacity: 0.85 }
        ).addTo(m);
        layerGroupRef.current.push(pl);
      }

      const pts: Array<[number, number]> = [...markers.map((x) => [x.lat, x.lng] as [number, number]), ...path.map((p) => [p.lat, p.lng] as [number, number])];
      if (pts.length > 1) {
        m.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 15 });
      } else if (pts.length === 1) {
        m.setView(pts[0], 14);
      }
    });
    return () => {
      alive = false;
    };
  }, [markers, path, focus.lat, focus.lng]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  if (leafletErr) {
    return (
      <iframe
        title="Live Map"
        src={`https://maps.google.com/maps?q=${focus.lat},${focus.lng}&z=13&output=embed`}
        className="h-full w-full border-0"
        loading="lazy"
      />
    );
  }

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full z-0" />
      <a
        href={`https://www.google.com/maps/search/?api=1&query=${focus.lat},${focus.lng}`}
        target="_blank"
        rel="noreferrer"
        className="absolute bottom-3 right-3 z-[400] rounded-full bg-[#0F2B40] px-3 py-1.5 text-[11px] font-bold text-white shadow-md hover:bg-[#173D5A] transition"
      >
        Open in Google Maps
      </a>
    </div>
  );
};

/** 850 -> "850 m", 2340 -> "2.3 km" */
export const formatDistance = (meters: number) =>
  meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${(meters / 1000).toFixed(1)} km`;

/** Whole minutes until a time, at least 1. */
export const minutesUntil = (time: string | Date, now = Date.now()) =>
  Math.max(1, Math.ceil((new Date(time).getTime() - now) / 60000));
