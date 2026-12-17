'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { LiveMap, formatDistance, minutesUntil } from '@elite/ui';
import { useStoreGoogleMapConfig } from './GoogleMapWidget';

/** Without a newer position than this the rider is shown as "last seen". */
const LIVE_MS = 2 * 60 * 1000;

function lastSeenText(ageMs) {
  const minutes = Math.round(ageMs / 60000);
  return minutes < 60 ? `${minutes} min ago` : 'over an hour ago';
}

/** The rider on the map, with distance and arrival time. `tracking` comes from /orders/track and live updates. */
export default function LiveDelivery({ tracking, orderId }) {
  const { apiKey } = useStoreGoogleMapConfig();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  const { stage, rider, hub, destination, location, route, etaAt, distanceMeters } = tracking;
  const ageMs = location ? now - new Date(location.at).getTime() : Infinity;
  const isLive = ageMs < LIVE_MS;

  const markers = useMemo(() => {
    const list = [];
    if (destination) list.push({ id: 'home', kind: 'home', ...destination, title: 'Your address' });
    if (location) {
      list.push({
        id: 'rider',
        kind: isLive ? 'rider' : 'riderOffline',
        lat: location.lat,
        lng: location.lng,
        heading: location.heading,
        title: rider.fullName,
        subtitle: rider.vehicleNumber,
      });
    } else if (hub) list.push({ id: 'hub', kind: 'hub', lat: hub.lat, lng: hub.lng, title: hub.name });
    return list;
  }, [destination, location, isLive, rider.fullName, rider.vehicleNumber, hub]);

  let headline = `${rider.fullName} is on the way`;
  let detail = 'Waiting for the rider’s first location...';
  if (stage === 'PICKING_UP') {
    headline = `${rider.fullName} will bring your order`;
    detail = 'Your pack is being picked up at our hub. You can follow the rider here as soon as they start.';
  } else if (stage === 'OTHER_STOP_FIRST') {
    headline = 'Your order is on the way';
    detail = `${rider.fullName} is finishing another delivery first. The live map starts when you are next.`;
  } else if (location && isLive && etaAt) {
    headline = distanceMeters !== null && distanceMeters < 300 ? `${rider.fullName} is almost there` : `Arriving in about ${minutesUntil(etaAt, now)} min`;
    detail = distanceMeters !== null ? `${formatDistance(distanceMeters)} away` : 'Live location';
  } else if (location && isLive) {
    detail = 'Live location';
  } else if (location) {
    detail = `The rider’s phone has no signal. Last seen ${lastSeenText(ageMs)}.`;
  }

  return (
    <section className="rounded-2xl border border-stone-200 overflow-hidden bg-white" aria-label={`Live delivery of order ${orderId}`}>
      <div className="p-4 flex items-center justify-between gap-3">
        <div className="min-w-0" aria-live="polite">
          <h3 className="text-base font-black text-[#0d263a]">{headline}</h3>
          <p className={`text-xs font-semibold mt-0.5 ${location && !isLive ? 'text-amber-700' : 'text-stone-600'}`}>{detail}</p>
        </div>
        {stage === 'ON_THE_WAY' && isLive && (
          <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-extrabold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" /> LIVE
          </span>
        )}
      </div>
      {stage === 'ON_THE_WAY' && (
        <LiveMap apiKey={apiKey} markers={markers} route={route} className="h-72 !rounded-none !border-x-0" label="Rider on the map" />
      )}
      <div className="p-4 flex items-center justify-between gap-3 text-xs">
        <div>
          <div className="font-black text-sm text-[#0d263a]">{rider.fullName}</div>
          <div className="text-stone-600">{rider.vehicleNumber}</div>
        </div>
        <a href={`tel:${rider.phone}`} className="h-11 px-5 rounded-full bg-[#D32323] text-white font-extrabold text-sm inline-flex items-center gap-2">
          <i className="fa-solid fa-phone" aria-hidden="true" /> Call rider
        </a>
      </div>
    </section>
  );
}
