'use client';
import { useEffect, useRef, useState } from 'react';
import { customerFetch } from './customerAuth';

const CLOSED = ['DELIVERED', 'CANCELLED', 'REFUNDED', 'DELIVERY_FAILED'];

/**
 * Status and live position of one order. Positions arrive over the live connection (see StoreContext);
 * asking the server every 20 seconds covers the time when that connection is down.
 */
export function useOrderTracking(order, onUpdate) {
  const [tracking, setTracking] = useState(null);
  const stageRef = useRef(null);
  stageRef.current = tracking?.stage;
  const { id, accessToken } = order || {};

  useEffect(() => {
    setTracking(null);
    if (!id) return undefined;
    let isOver = false;
    let timer = 0;

    const load = async () => {
      window.clearTimeout(timer);
      let status = '';
      try {
        const path = `/orders/track/${encodeURIComponent(id)}`;
        const response = accessToken
          ? await fetch(`/api/v1${path}`, { headers: { 'x-order-token': accessToken } })
          : await customerFetch(path);
        const json = response.ok ? await response.json() : null;
        if (isOver) return;
        if (json?.data) {
          status = json.data.status;
          setTracking(json.data.tracking || null);
          onUpdate(id, json.data);
        }
      } catch {
        // Offline: the last known position stays on the map and is marked as old
      }
      if (!isOver && !CLOSED.includes(status)) timer = window.setTimeout(load, 20000);
    };
    const onLive = ({ detail }) => {
      if (detail.orderNumber !== id) return;
      // Not shown yet: the order has just become the next stop, so ask for everything
      if (detail.type !== 'rider:location' || stageRef.current !== 'ON_THE_WAY') {
        load();
        return;
      }
      const { location, etaAt, distanceMeters, route } = detail.payload;
      setTracking((prev) => prev && { ...prev, location, etaAt, distanceMeters, ...(route !== undefined ? { route } : {}) });
    };
    const onVisible = () => document.visibilityState === 'visible' && load();

    load();
    window.addEventListener('elite:order-live', onLive);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      isOver = true;
      window.clearTimeout(timer);
      window.removeEventListener('elite:order-live', onLive);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [id, accessToken, onUpdate]);

  return tracking;
}
