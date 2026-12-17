'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bike, Phone } from 'lucide-react';
import { LiveMap, formatDistance, minutesUntil } from '@elite/ui';
import { useAdmin } from '../context/AdminContext';
import { useNow } from '../utils/useNow';

const LIVE_MS = 2 * 60 * 1000;

function ageText(ms) {
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)} min ago`;
  return minutes < 1440 ? `${Math.round(minutes / 60)} h ago` : `${Math.round(minutes / 1440)} days ago`;
}

/** Where every rider is and which delivery they are driving. Moves by itself. */
export default function LiveFleetMap() {
  const { fetchFleet, fetchPublicMapConfig, openOrderInspector, orders } = useAdmin();
  const [apiKey, setApiKey] = useState('');
  const [fleet, setFleet] = useState(null);
  const [error, setError] = useState('');
  const now = useNow();

  const load = useCallback(
    () =>
      fetchFleet()
        .then((data) => {
          setFleet(data);
          setError('');
        })
        .catch((err) => setError(err.message)),
    [fetchFleet]
  );

  useEffect(() => {
    fetchPublicMapConfig().then((config) => setApiKey(config?.apiKey || ''));
  }, [fetchPublicMapConfig]);

  // `orders` changes when a delivery starts or ends; the timer covers a broken live connection.
  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30000);
    return () => window.clearInterval(timer);
  }, [load, orders]);

  useEffect(() => {
    const onMove = ({ detail: { riderId, location, trip } }) =>
      setFleet(
        (prev) =>
          prev && {
            ...prev,
            riders: prev.riders.map((r) => (r._id === riderId ? { ...r, lastLocation: { ...location, updatedAt: location.at } } : r)),
            activeDeliveries: prev.activeDeliveries.map((o) =>
              o.orderNumber === trip?.orderNumber ? { ...o, tracking: { ...o.tracking, ...trip } } : o
            ),
          }
      );
    window.addEventListener('elite:rider-location', onMove);
    return () => window.removeEventListener('elite:rider-location', onMove);
  }, []);

  const riders = useMemo(
    () =>
      (fleet?.riders || [])
        .map((rider) => {
          const seenAt = rider.lastLocation?.updatedAt ? new Date(rider.lastLocation.updatedAt).getTime() : 0;
          return { ...rider, seenAt, isLive: now - seenAt < LIVE_MS };
        })
        .sort((a, b) => b.seenAt - a.seenAt),
    [fleet, now]
  );
  const deliveries = fleet?.activeDeliveries || [];

  // The map only needs new markers when something on it changed, not every second.
  const markerKey = JSON.stringify([
    riders.filter((r) => r.seenAt).map((r) => [r._id, r.lastLocation.lat, r.lastLocation.lng, r.lastLocation.heading, r.isLive]),
    deliveries.map((o) => [o.orderNumber, o.address?.lat, o.address?.lng]),
    fleet?.storeHub,
  ]);
  const markers = useMemo(() => {
    if (!fleet) return [];
    return [
      { id: 'hub', kind: 'hub', lat: fleet.storeHub.lat, lng: fleet.storeHub.lng, title: fleet.storeHub.name, subtitle: fleet.storeHub.address },
      ...riders
        // A position from yesterday only confuses; the list below still says when the rider was last seen.
        .filter((r) => r.seenAt && Date.now() - r.seenAt < 12 * 3600 * 1000)
        .map((r) => ({
          id: r._id,
          kind: r.isLive ? 'rider' : 'riderOffline',
          lat: r.lastLocation.lat,
          lng: r.lastLocation.lng,
          heading: r.lastLocation.heading,
          title: r.fullName,
          subtitle: r.vehicleNumber,
        })),
      ...deliveries
        .filter((o) => o.address?.lat && o.address?.lng)
        .map((o) => ({
          id: o.orderNumber,
          kind: 'home',
          lat: o.address.lat,
          lng: o.address.lng,
          title: `${o.orderNumber} • ${o.customerName}`,
          subtitle: o.address.line1,
        })),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerKey]);

  const stopsOf = (riderId) => deliveries.filter((o) => String(o.riderId) === riderId);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#0F2B40]">Live riders and deliveries</h2>
          <p className="text-xs text-slate-500">Green: live. Grey: last known place. Red: customer.</p>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
          {riders.filter((r) => r.isLive).length} live • {deliveries.length} deliveries
        </span>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
      <LiveMap apiKey={apiKey} markers={markers} className="h-96" label="Riders and deliveries" />
      <ul className="divide-y divide-slate-100">
        {riders.map((rider) => (
          <li key={rider._id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
            <div className="flex items-center gap-2.5">
              <Bike className={`h-4 w-4 ${rider.isLive ? 'text-emerald-600' : 'text-slate-400'}`} />
              <div>
                <div className="font-bold text-[#0F2B40]">
                  {rider.fullName} <span className="font-medium text-slate-500">{rider.vehicleNumber}</span>
                </div>
                <div className={rider.isLive ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                  {rider.isLive ? 'Live now' : rider.seenAt ? `Last seen ${ageText(now - rider.seenAt)}` : 'No location yet'}
                  {rider.isAvailable === false && ' • Offline'}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {stopsOf(rider._id).map((o) => (
                <button
                  key={o._id}
                  type="button"
                  onClick={() => openOrderInspector(o.orderNumber)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {o.orderNumber}
                  {o.status !== 'OUT_FOR_DELIVERY'
                    ? ' • picking up'
                    : rider.isLive && o.tracking?.etaAt
                      ? ` • ${minutesUntil(o.tracking.etaAt, now)} min • ${formatDistance(o.tracking.distanceMeters)}`
                      : ' • on the way'}
                </button>
              ))}
              <a href={`tel:${rider.phone}`} aria-label={`Call ${rider.fullName}`} className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50">
                <Phone className="h-3.5 w-3.5" />
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
