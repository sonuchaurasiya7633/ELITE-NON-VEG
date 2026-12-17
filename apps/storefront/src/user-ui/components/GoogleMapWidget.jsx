'use client';
import React, { useEffect, useRef, useState } from 'react';
import { loadGoogleMaps } from '@elite/ui';

export function useStoreGoogleMapConfig() {
  const [config, setConfig] = useState({
    enabled: false,
    apiKey: '',
    storeHub: {
      name: 'Elite Nonveg Central Hub — Banjara Hills',
      address: 'Road No. 12, Banjara Hills, Hyderabad 500034',
      lat: 17.4126,
      lng: 78.4398,
    },
  });

  useEffect(() => {
    let alive = true;
    fetch('/api/v1/maps/config')
      .then((r) => r.json())
      .then((json) => {
        if (alive && json?.data) {
          setConfig(json.data);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return config;
}

export default function GoogleMapWidget({
  center,
  zoom = 13,
  heightClass = 'h-60',
  markers = [],
  circles = [],
  searchable = false,
  onPickLocation,
}) {
  const config = useStoreGoogleMapConfig();
  const mapDivRef = useRef(null);
  const mapObjRef = useRef(null);
  const markerObjsRef = useRef([]);
  const circleObjsRef = useRef([]);
  const [sdkOk, setSdkOk] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);

  const effCenter = center || {
    lat: Number(config?.storeHub?.lat || 17.4126),
    lng: Number(config?.storeHub?.lng || 78.4398),
  };

  useEffect(() => {
    let alive = true;
    if (!config.apiKey) {
      setSdkOk(false);
      return;
    }
    loadGoogleMaps(config.apiKey).then((maps) => {
      if (alive) setSdkOk(Boolean(maps));
    });
    return () => {
      alive = false;
    };
  }, [config.apiKey]);

  const emitPicked = async (lat, lng) => {
    if (!onPickLocation) return;
    try {
      const resp = await fetch(`/api/v1/maps/reverse?lat=${lat}&lng=${lng}`);
      const json = await resp.json();
      onPickLocation({
        lat,
        lng,
        formattedAddress: json?.data?.formattedAddress || '',
        pincode: json?.data?.pincode || '',
        locality: json?.data?.locality || '',
      });
    } catch {
      onPickLocation({ lat, lng });
    }
  };

  useEffect(() => {
    if (!sdkOk || !mapDivRef.current || !window.google?.maps) return;
    const gm = window.google.maps;

    if (!mapObjRef.current) {
      mapObjRef.current = new gm.Map(mapDivRef.current, {
        center: effCenter,
        zoom,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });
      if (onPickLocation) {
        mapObjRef.current.addListener('click', (ev) => {
          if (ev.latLng) {
            emitPicked(Number(ev.latLng.lat().toFixed(6)), Number(ev.latLng.lng().toFixed(6)));
          }
        });
      }
    } else {
      mapObjRef.current.setCenter(effCenter);
    }

    markerObjsRef.current.forEach((m) => m.setMap(null));
    markerObjsRef.current = [];
    markers.forEach((m) => {
      if (!Number.isFinite(Number(m.lat)) || !Number.isFinite(Number(m.lng))) return;
      const color = m.kind === 'hub' ? '#0d263a' : m.kind === 'rider' ? '#059669' : '#D32323';
      const mk = new gm.Marker({
        position: { lat: Number(m.lat), lng: Number(m.lng) },
        map: mapObjRef.current,
        title: m.title || '',
        draggable: Boolean(m.draggable && onPickLocation),
        icon: {
          path: gm.SymbolPath.CIRCLE,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 2,
          scale: m.kind === 'rider' ? 9 : 8,
        },
      });
      if (m.title || m.subtitle) {
        const iw = new gm.InfoWindow({
          content: `<div style="font-size:12px;font-family:sans-serif;"><strong>${m.title || ''}</strong>${
            m.subtitle ? `<div style="color:#475569;">${m.subtitle}</div>` : ''
          }</div>`,
        });
        mk.addListener('click', () => iw.open({ anchor: mk, map: mapObjRef.current }));
      }
      if (m.draggable && onPickLocation) {
        mk.addListener('dragend', (ev) => {
          if (ev.latLng) {
            emitPicked(Number(ev.latLng.lat().toFixed(6)), Number(ev.latLng.lng().toFixed(6)));
          }
        });
      }
      markerObjsRef.current.push(mk);
    });

    circleObjsRef.current.forEach((c) => c.setMap(null));
    circleObjsRef.current = [];
    circles.forEach((c) => {
      if (!Number.isFinite(Number(c.lat)) || !Number.isFinite(Number(c.lng))) return;
      const cir = new gm.Circle({
        strokeColor: c.color || '#D32323',
        strokeOpacity: 0.5,
        strokeWeight: 1.5,
        fillColor: c.color || '#D32323',
        fillOpacity: 0.1,
        map: mapObjRef.current,
        center: { lat: Number(c.lat), lng: Number(c.lng) },
        radius: Number(c.radiusMeters || 4500),
      });
      circleObjsRef.current.push(cir);
    });
  }, [sdkOk, effCenter.lat, effCenter.lng, zoom, JSON.stringify(markers), JSON.stringify(circles)]);

  const handleSearch = async () => {
    if (!searchText.trim()) return;
    setSearching(true);
    try {
      const resp = await fetch(`/api/v1/maps/geocode?q=${encodeURIComponent(searchText.trim())}`);
      const json = await resp.json();
      if (json?.data?.lat && json?.data?.lng && onPickLocation) {
        onPickLocation(json.data);
      }
    } catch {
      // ignore
    } finally {
      setSearching(false);
    }
  };

  const embedUrl = `https://maps.google.com/maps?q=${effCenter.lat},${effCenter.lng}&z=${zoom}&output=embed`;
  const openUrl = `https://www.google.com/maps/search/?api=1&query=${effCenter.lat},${effCenter.lng}`;

  return (
    <div className="space-y-2.5">
      {searchable && (
        <div className="flex gap-2">
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Search Hyderabad landmark or street on Google Maps..."
            className="flex-1 px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs text-[#0d263a] focus:bg-white outline-none"
          />
          <button
            type="button"
            onClick={handleSearch}
            disabled={searching}
            className="px-4 py-2 rounded-xl bg-[#0d263a] text-white text-xs font-bold hover:bg-[#D32323] transition"
          >
            {searching ? '...' : 'Find'}
          </button>
        </div>
      )}

      <div className={`relative w-full overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 ${heightClass}`}>
        {sdkOk ? (
          <div ref={mapDivRef} className="h-full w-full" />
        ) : (
          <iframe
            title="Hyderabad Delivery Google Map"
            src={embedUrl}
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        )}

        <a
          href={openUrl}
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-2.5 right-2.5 px-3 py-1 rounded-full bg-white/95 border border-stone-200 shadow-sm text-[11px] font-extrabold text-[#0d263a] hover:text-[#D32323]"
        >
          Open in Google Maps ↗
        </a>
      </div>
    </div>
  );
}
