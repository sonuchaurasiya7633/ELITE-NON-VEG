'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Navigation } from 'lucide-react';
import { LiveMap, formatDistance, minutesUntil, type LiveMapMarker } from '@elite/ui';
import type { RiderPosition } from '../lib/useRiderLocation';

export interface TripOrder {
  _id: string;
  orderNumber: string;
  customerName: string;
  status: string;
  address?: { line1?: string; city?: string; pincode?: string; lat?: number; lng?: number; locationSource?: string };
  tracking?: { route?: string | null; distanceMeters?: number | null; etaAt?: string | null };
}

interface MapConfig {
  apiKey: string;
  storeHub: { name: string; address: string; lat: number; lng: number };
}

/** Opens turn-by-turn navigation in the Google Maps app of the phone. */
function navigationUrl(destination: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=two-wheeler&dir_action=navigate`;
}

/** Map of the current stop: the hub before pickup, the customer after it. */
export default function RiderTripMap({
  order,
  position,
  onNavigate,
}: {
  order: TripOrder;
  position: RiderPosition | null;
  onNavigate: (order: TripOrder) => void;
}) {
  const [config, setConfig] = useState<MapConfig | null>(null);
  useEffect(() => {
    fetch('/api/v1/maps/config')
      .then((r) => r.json())
      .then((json) => setConfig(json.data))
      .catch(() => {});
  }, []);

  const isPickup = order.status !== 'OUT_FOR_DELIVERY';
  const { lat, lng, line1, city, pincode, locationSource } = order.address || {};
  const hub = config?.storeHub;
  const addressText = [line1, city || 'Hyderabad', pincode].filter(Boolean).join(', ');
  const destination = isPickup
    ? hub && `${hub.lat},${hub.lng}`
    : lat && lng
      ? `${lat},${lng}`
      : addressText;

  const markers = useMemo(() => {
    const list: LiveMapMarker[] = [];
    if (isPickup && hub) list.push({ id: 'hub', kind: 'hub', lat: hub.lat, lng: hub.lng, title: hub.name, subtitle: 'Pick up here' });
    if (!isPickup && lat && lng) list.push({ id: 'home', kind: 'home', lat, lng, title: order.customerName, subtitle: addressText });
    if (position) list.push({ id: 'me', kind: 'rider', lat: position.lat, lng: position.lng, heading: position.heading, title: 'You' });
    return list;
  }, [isPickup, hub, lat, lng, position, order.customerName, addressText]);

  const { route, distanceMeters, etaAt } = order.tracking || {};
  return (
    <section className="overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold">
            {isPickup ? 'Pick up at the hub' : `Deliver to ${order.customerName}`}
          </div>
          <div className="text-xs font-semibold text-[#64748B]">
            #{order.orderNumber}
            {!isPickup && typeof distanceMeters === 'number' && ` • ${formatDistance(distanceMeters)}`}
            {!isPickup && etaAt && ` • ${minutesUntil(etaAt)} min`}
          </div>
        </div>
        {destination && (
          <a
            href={navigationUrl(destination)}
            target="_blank"
            rel="noreferrer"
            onClick={() => onNavigate(order)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-bold text-white"
          >
            <Navigation className="h-4 w-4" /> Navigate
          </a>
        )}
      </div>
      {markers.length > 0 && (
        <LiveMap
          apiKey={config?.apiKey || ''}
          markers={markers}
          route={isPickup ? null : route}
          className="h-64 !rounded-none !border-x-0 !border-b-0"
          label="Map of this delivery"
        />
      )}
      {!isPickup && locationSource !== 'PIN' && (
        <p className="bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900">
          The customer did not mark the exact place. Check the address or call before you arrive.
        </p>
      )}
    </section>
  );
}
