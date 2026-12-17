import { env } from '../../config/env.js';
import { OrderModel, RiderModel } from '../../database/models/index.js';
import { emitRealtime } from '../../events/socket.js';
import { dispatchNotification } from '../platform/notificationDispatch.js';
import { decodePolyline, distanceMeters, progressOnRoute, readHyderabadPoint, type Point } from './geo.js';
import { geocode, planRoute } from './googleMaps.js';

type OrderDoc = InstanceType<typeof OrderModel>;
type RiderDoc = InstanceType<typeof RiderModel>;

/** A position older than this is shown as "last seen", not as live. */
const LIVE_SECONDS = 120;
/** A new route costs a Google request, so it is only asked for when it is really needed. */
const OFF_ROUTE_METERS = 200;
const ROUTE_MAX_AGE_MS = 8 * 60 * 1000;
const ROUTE_MIN_GAP_MS = 60 * 1000;
const NEARBY_METERS = 300;

export const storeHub = () => ({
  name: env.storeHubName,
  address: env.storeHubAddress,
  lat: Number(env.storeHubLat || 17.4126),
  lng: Number(env.storeHubLng || 78.4398),
});

const asPoint = (value?: { lat?: number | null; lng?: number | null } | null): Point | null =>
  typeof value?.lat === 'number' && typeof value?.lng === 'number' ? { lat: value.lat, lng: value.lng } : null;

const isLive = (at?: Date | null) => Boolean(at && Date.now() - at.getTime() < LIVE_SECONDS * 1000);

/** Finds the customer's place once: the pin from checkout, else the address looked up on Google. */
async function ensureDestination(order: OrderDoc): Promise<Point | null> {
  const known = asPoint(order.address);
  if (known || order.tracking?.geocodeTried) return known;
  const { line1, city, pincode } = order.address || {};
  const found = readHyderabadPoint(await geocode({ address: [line1, city || 'Hyderabad', pincode].filter(Boolean).join(', ') }));
  order.set('tracking.geocodeTried', true);
  if (found) {
    order.set('address.lat', found.lat);
    order.set('address.lng', found.lng);
    order.set('address.locationSource', 'ADDRESS');
  }
  return found;
}

/** Puts distance, arrival time and (when needed) a new route on the order. Returns true when the route is new. */
async function updateProgress(order: OrderDoc, position: Point): Promise<boolean> {
  const destination = await ensureDestination(order);
  if (!destination) return false;

  const now = Date.now();
  const { route, routeAt, routeMeters, routeSeconds } = order.tracking || {};
  const age = routeAt ? now - routeAt.getTime() : Infinity;
  const progress = route ? progressOnRoute(decodePolyline(route), position) : null;
  const isOff = Boolean(progress && progress.offRouteMeters > OFF_ROUTE_METERS);

  let remainingMeters: number;
  let remainingSeconds: number;
  let isNewRoute = false;
  if (age > ROUTE_MAX_AGE_MS || ((isOff || !route) && age > ROUTE_MIN_GAP_MS)) {
    const plan = await planRoute(position, destination);
    order.set('tracking.route', plan.polyline);
    order.set('tracking.routeAt', new Date(now));
    order.set('tracking.routeMeters', plan.distanceMeters);
    order.set('tracking.routeSeconds', plan.durationSeconds);
    remainingMeters = plan.distanceMeters;
    remainingSeconds = plan.durationSeconds;
    isNewRoute = true;
  } else if (progress && !isOff) {
    remainingMeters = progress.remainingMeters;
    remainingSeconds = ((routeSeconds || 0) * remainingMeters) / Math.max(1, routeMeters || 1);
  } else {
    // Between two route requests: scale the last plan with the straight-line distance
    remainingMeters = distanceMeters(position, destination) * 1.4;
    remainingSeconds = remainingMeters / (Math.max(1, routeMeters || 1) / Math.max(1, routeSeconds || 1));
  }
  order.set('tracking.distanceMeters', Math.round(remainingMeters));
  order.set('tracking.etaAt', new Date(now + Math.max(60, remainingSeconds) * 1000));
  return isNewRoute;
}

/** The order the rider is driving to now. With several packs on the bike only this customer sees the rider. */
export function currentStopId(rider: { currentOrderId?: unknown }, trips: Array<{ _id: unknown }>): string | null {
  const chosen = trips.find((trip) => String(trip._id) === String(rider.currentOrderId));
  return trips.length === 0 ? null : String((chosen || trips[0])._id);
}

/** The pack that left the hub first comes first. */
export const activeTrips = (riderId: unknown) =>
  OrderModel.find({ riderId, status: 'OUT_FOR_DELIVERY' }).sort({ 'tracking.startedAt': 1, updatedAt: 1 });

export interface RiderPing extends Point {
  accuracy?: number;
  heading?: number | null;
  speed?: number | null;
}

const summary = (order: OrderDoc) => ({
  orderNumber: order.orderNumber,
  distanceMeters: order.tracking?.distanceMeters ?? null,
  etaAt: order.tracking?.etaAt ?? null,
});

/** Saves where the rider is and tells the admin map and the customer whose order is next. */
export async function recordRiderLocation(rider: RiderDoc, ping: RiderPing) {
  const at = new Date();
  const lastLocation = {
    lat: ping.lat,
    lng: ping.lng,
    heading: ping.heading ?? undefined,
    speed: ping.speed ?? undefined,
    accuracy: ping.accuracy,
    updatedAt: at,
  };
  await RiderModel.updateOne({ _id: rider._id }, { lastLocation });

  const trips = await activeTrips(rider._id);
  const currentId = currentStopId(rider, trips);
  const order = trips.find((trip) => String(trip._id) === currentId);
  const location = { lat: ping.lat, lng: ping.lng, heading: ping.heading ?? null, at };
  let trip = null;

  if (order) {
    const isNewRoute = await updateProgress(order, ping);
    const destination = asPoint(order.address);
    const isNearby = Boolean(destination && distanceMeters(ping, destination) < NEARBY_METERS);
    const shouldNotify = isNearby && !order.tracking?.nearbyNotifiedAt;
    if (shouldNotify) order.set('tracking.nearbyNotifiedAt', at);
    // Only the tracking fields: the order itself may have been delivered or changed in the meantime.
    const saved = await OrderModel.updateOne(
      { _id: order._id, status: 'OUT_FOR_DELIVERY', ...(shouldNotify ? { 'tracking.nearbyNotifiedAt': null } : {}) },
      {
        $set: {
          tracking: order.toObject().tracking,
          ...(destination ? { 'address.lat': destination.lat, 'address.lng': destination.lng, 'address.locationSource': order.address?.locationSource } : {}),
        },
      }
    );
    trip = { ...summary(order), isLive: true, ...(isNewRoute ? { route: order.tracking?.route || null } : {}) };
    if (saved.matchedCount > 0) {
      emitRealtime('rider:location', { location, ...trip }, `order:${order.orderNumber}`);
      if (shouldNotify) {
        await dispatchNotification({
          targetRole: 'CUSTOMER',
          userId: order.userId ? String(order.userId) : undefined,
          phone: order.customerPhone,
          orderNumber: order.orderNumber,
          eventType: 'ORDER_RIDER_NEARBY',
          title: `Rider is almost there • #${order.orderNumber}`,
          body: `${rider.fullName} is near your address. Please keep the delivery OTP ready.`,
          url: '/orders',
        });
      }
    }
  }
  emitRealtime('rider:location', { riderId: String(rider._id), fullName: rider.fullName, location, trip }, 'admin');
  return { location, trip };
}

/** Starts live tracking when the pack leaves the hub. */
export async function startTracking(order: OrderDoc, rider: RiderDoc | null) {
  order.set('tracking', { startedAt: new Date(), geocodeTried: order.tracking?.geocodeTried });
  const position = rider && isLive(rider.lastLocation?.updatedAt) ? asPoint(rider.lastLocation) : null;
  await updateProgress(order, position || storeHub());
}

/** The rider taps "Navigate": this is the next stop. */
export async function chooseCurrentStop(rider: RiderDoc, order: OrderDoc) {
  await RiderModel.updateOne({ _id: rider._id }, { currentOrderId: order._id });
  // Customers waiting for another pack see at once that their order is not the next one.
  for (const trip of await activeTrips(rider._id)) {
    emitRealtime('tracking:changed', { orderNumber: trip.orderNumber }, `order:${trip.orderNumber}`);
  }
}

/** What the customer of this order may see. The rider's position is private until this order is the next stop. */
export async function customerTracking(order: {
  _id: unknown;
  status: string;
  riderId?: unknown;
  address?: { lat?: number | null; lng?: number | null; locationSource?: string | null } | null;
  tracking?: { route?: string | null; etaAt?: Date | null; distanceMeters?: number | null } | null;
}) {
  if (!['RIDER_ASSIGNED', 'OUT_FOR_DELIVERY'].includes(order.status) || !order.riderId) return null;
  const rider = await RiderModel.findById(order.riderId).select('fullName phone vehicleNumber lastLocation currentOrderId').lean();
  if (!rider) return null;

  const base = {
    rider: { fullName: rider.fullName, phone: rider.phone, vehicleNumber: rider.vehicleNumber },
    hub: storeHub(),
    destination: asPoint(order.address),
    isDestinationExact: order.address?.locationSource === 'PIN',
  };
  const waiting = { ...base, location: null, isLive: false, route: null, etaAt: null, distanceMeters: null };
  if (order.status !== 'OUT_FOR_DELIVERY') return { ...waiting, stage: 'PICKING_UP' as const };
  const trips = await activeTrips(order.riderId).select('_id').lean();
  if (currentStopId(rider, trips) !== String(order._id)) return { ...waiting, stage: 'OTHER_STOP_FIRST' as const };

  const point = asPoint(rider.lastLocation);
  const at = rider.lastLocation?.updatedAt;
  return {
    ...base,
    stage: 'ON_THE_WAY' as const,
    location: point && at ? { ...point, heading: rider.lastLocation?.heading ?? null, at } : null,
    isLive: isLive(at),
    route: order.tracking?.route || null,
    etaAt: order.tracking?.etaAt || null,
    distanceMeters: order.tracking?.distanceMeters ?? null,
  };
}

/** All riders and running deliveries for the admin map. */
export async function fleetOverview() {
  const [riders, deliveries] = await Promise.all([
    RiderModel.find({ isActive: { $ne: false } })
      .select('fullName phone vehicleNumber isAvailable lastLocation currentOrderId')
      .lean(),
    OrderModel.find({ status: { $in: ['RIDER_ASSIGNED', 'OUT_FOR_DELIVERY'] } })
      .select('orderNumber customerName status address riderId riderName tracking')
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean(),
  ]);
  return {
    storeHub: storeHub(),
    riders: riders.map((rider) => ({ ...rider, isLive: isLive(rider.lastLocation?.updatedAt) })),
    activeDeliveries: deliveries,
  };
}
