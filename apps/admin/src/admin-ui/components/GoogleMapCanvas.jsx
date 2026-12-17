'use client';
import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, LocateFixed, MapPin, Search } from 'lucide-react';
import { loadGoogleMaps } from '@elite/ui';

export default function GoogleMapCanvas({
  apiKey = '',
  center = { lat: 17.4126, lng: 78.4398 },
  zoom = 12,
  markers = [], // [{ id, lat, lng, title, subtitle, kind: 'hub'|'rider'|'customer'|'zone', draggable?: boolean }]
  circles = [], // [{ lat, lng, radiusMeters, color }]
  heightClass = 'h-72',
  interactiveSearch = false,
  onLocationPick,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const circlesRef = useRef([]);
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkFailed, setSdkFailed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (!apiKey) {
      setSdkReady(false);
      return;
    }
    loadGoogleMaps(apiKey).then((maps) => {
      const ok = Boolean(maps);
      if (!mounted) return;
      setSdkReady(ok);
      setSdkFailed(!ok);
    });
    return () => {
      mounted = false;
    };
  }, [apiKey]);

  useEffect(() => {
    if (!sdkReady || !containerRef.current || !window.google?.maps) return;
    const gmaps = window.google.maps;

    if (!mapRef.current) {
      mapRef.current = new gmaps.Map(containerRef.current, {
        center,
        zoom,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });

      if (onLocationPick) {
        mapRef.current.addListener('click', (ev) => {
          if (ev.latLng) {
            onLocationPick({ lat: Number(ev.latLng.lat().toFixed(6)), lng: Number(ev.latLng.lng().toFixed(6)) });
          }
        });
      }
    } else {
      mapRef.current.setCenter(center);
    }

    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    markers.forEach((item) => {
      if (!Number.isFinite(Number(item.lat)) || !Number.isFinite(Number(item.lng))) return;
      const color =
        item.kind === 'hub'
          ? '#D32323'
          : item.kind === 'rider'
          ? '#059669'
          : item.kind === 'zone'
          ? '#0F2B40'
          : '#2563EB';
      const marker = new gmaps.Marker({
        position: { lat: Number(item.lat), lng: Number(item.lng) },
        map: mapRef.current,
        title: item.title || '',
        draggable: Boolean(item.draggable && onLocationPick),
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 2,
          scale: item.kind === 'hub' ? 10 : 8,
        },
      });

      if (item.title || item.subtitle) {
        const info = new gmaps.InfoWindow({
          content: `<div style="font-family:sans-serif;font-size:12px;padding:2px 4px;"><strong>${String(
            item.title || ''
          )}</strong>${item.subtitle ? `<div style="color:#475569;margin-top:2px;">${String(item.subtitle)}</div>` : ''}</div>`,
        });
        marker.addListener('click', () => info.open({ anchor: marker, map: mapRef.current }));
      }

      if (item.draggable && onLocationPick) {
        marker.addListener('dragend', (ev) => {
          if (ev.latLng) {
            onLocationPick({ lat: Number(ev.latLng.lat().toFixed(6)), lng: Number(ev.latLng.lng().toFixed(6)) });
          }
        });
      }

      markersRef.current.push(marker);
    });

    circlesRef.current.forEach((c) => c.setMap(null));
    circlesRef.current = [];
    circles.forEach((c) => {
      if (!Number.isFinite(Number(c.lat)) || !Number.isFinite(Number(c.lng))) return;
      const circle = new gmaps.Circle({
        strokeColor: c.color || '#D32323',
        strokeOpacity: 0.55,
        strokeWeight: 1.5,
        fillColor: c.color || '#D32323',
        fillOpacity: 0.1,
        map: mapRef.current,
        center: { lat: Number(c.lat), lng: Number(c.lng) },
        radius: Number(c.radiusMeters || 4000),
      });
      circlesRef.current.push(circle);
    });
  }, [sdkReady, center.lat, center.lng, zoom, JSON.stringify(markers), JSON.stringify(circles)]);

  const handleSearchAddress = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/v1/maps/geocode?q=${encodeURIComponent(searchQuery.trim())}`);
      const json = await res.json();
      if (json?.data?.lat && json?.data?.lng && onLocationPick) {
        onLocationPick({
          lat: Number(json.data.lat),
          lng: Number(json.data.lng),
          formattedAddress: json.data.formattedAddress,
          pincode: json.data.pincode,
        });
      }
    } catch {
      // ignore offline
    } finally {
      setSearching(false);
    }
  };

  const primaryLat = Number(center?.lat || 17.4126);
  const primaryLng = Number(center?.lng || 78.4398);
  const externalMapUrl = `https://www.google.com/maps/search/?api=1&query=${primaryLat},${primaryLng}`;
  const embedMapUrl = `https://maps.google.com/maps?q=${primaryLat},${primaryLng}&z=${zoom}&output=embed`;

  return (
    <div className="space-y-2.5">
      {interactiveSearch && (
        <div className="flex flex-wrap gap-2 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearchAddress();
                }
              }}
              placeholder="Search Hyderabad address, area, or PIN code..."
              className="w-full rounded-xl border border-slate-200 bg-[#F6F7F9] py-2 pl-8 pr-3 text-xs font-medium text-[#0F2B40] focus:border-[#D32323] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleSearchAddress}
            disabled={searching}
            className="rounded-xl bg-[#0F2B40] px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {searching ? 'Finding...' : 'Locate'}
          </button>
          {onLocationPick && typeof navigator !== 'undefined' && navigator?.geolocation && (
            <button
              type="button"
              onClick={() => {
                navigator.geolocation.getCurrentPosition((pos) => {
                  onLocationPick({
                    lat: Number(pos.coords.latitude.toFixed(6)),
                    lng: Number(pos.coords.longitude.toFixed(6)),
                  });
                });
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#0F2B40] hover:bg-slate-50"
            >
              <LocateFixed className="h-3.5 w-3.5 text-[#D32323]" /> GPS
            </button>
          )}
        </div>
      )}

      <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${heightClass}`}>
        {sdkReady && !sdkFailed ? (
          <div ref={containerRef} className="h-full w-full" />
        ) : (
          <iframe
            title="Google Maps Preview"
            src={embedMapUrl}
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        )}

        <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#0F2B40] shadow-sm ring-1 ring-slate-200">
            <MapPin className="h-3.5 w-3.5 text-[#D32323]" />
            <span>
              {primaryLat.toFixed(4)}, {primaryLng.toFixed(4)}
            </span>
            <span className="text-slate-400">·</span>
            <span className={sdkReady && !sdkFailed ? 'text-emerald-700' : 'text-slate-600'}>
              {sdkReady && !sdkFailed ? 'Google Maps JS SDK Live' : apiKey ? 'Google Embed Fallback' : 'Google Embed Preview'}
            </span>
          </div>
          <a
            href={externalMapUrl}
            target="_blank"
            rel="noreferrer"
            className="pointer-events-auto inline-flex items-center gap-1 rounded-xl bg-[#0F2B40] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm hover:bg-[#D32323] transition"
          >
            Open Maps <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
