import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { NotificationModel, OrderModel, RiderModel, UserModel } from '../database/models/index.js';
import { seedDatabase } from '../database/seed.js';
import { subscribeSseClient } from '../events/socket.js';
import { signAccessToken } from '../middlewares/auth.js';
import { decodePolyline, distanceMeters, progressOnRoute, type Point } from '../modules/delivery/geo.js';

const app = createApp();
const api = '/api/v1';
const hub: Point = { lat: 17.4126, lng: 78.4398 };
const home: Point = { lat: 17.4326, lng: 78.4098 };
const between = (share: number): Point => ({ lat: hub.lat + (home.lat - hub.lat) * share, lng: hub.lng + (home.lng - hub.lng) * share });

function encodePolyline(points: Point[]): string {
  let out = '';
  const last = { lat: 0, lng: 0 };
  for (const point of points) {
    for (const key of ['lat', 'lng'] as const) {
      const now = Math.round(point[key] * 1e5);
      let value = (now - last[key]) << 1;
      if (now - last[key] < 0) value = ~value;
      last[key] = now;
      while (value >= 32) {
        out += String.fromCharCode((32 | (value & 31)) + 63);
        value >>= 5;
      }
      out += String.fromCharCode(value + 63);
    }
  }
  return out;
}

let mongod: MongoMemoryServer;
let google: ReturnType<typeof vi.fn>;
const who: Record<string, Record<string, string>> = {};
const token = (id: unknown, roleCode: string) => ({ Authorization: `Bearer ${signAccessToken({ sub: String(id), roleCode })}` });
const post = async (path: string, body: object, headers = {}) => request(app).post(`${api}${path}`).set(headers).send(body);
const routeCalls = () => google.mock.calls.filter(([url]) => String(url).includes('computeRoutes')).length;
const geocodeCalls = () => google.mock.calls.filter(([url]) => String(url).includes('/geocode/')).length;

async function orderFor(customer: string, location?: unknown) {
  const res = await post(
    '/orders/storefront-sync',
    {
      customerName: 'Asha Rao',
      customerPhone: '9848111222',
      address: 'Flat 5, Rose Towers',
      pincode: '500033',
      paymentMethod: 'COD',
      items: [{ id: 'p1', name: 'Mutton Biryani Cuts', weight: '500 g', qty: 1 }],
      location,
    },
    who[customer]
  );
  expect(res.status).toBe(201);
  const { orderNumber, orderToken } = res.body.data;
  const order = (await OrderModel.findOneAndUpdate({ orderNumber }, { status: 'READY_FOR_DISPATCH' }))!;
  return { id: String(order._id), orderNumber: orderNumber as string, orderToken: orderToken as string };
}
type TestOrder = Awaited<ReturnType<typeof orderFor>>;
const track = async (order: TestOrder, headers: Record<string, string> = { 'x-order-token': order.orderToken }) =>
  (await request(app).get(`${api}/orders/track/${order.orderNumber}`).set(headers)).body.data;
const ping = (at: Point, extra = {}, rider = 'rider') => post('/riders/location', { ...at, accuracy: 10, ...extra }, who[rider]);
async function drive(order: TestOrder, rider = 'rider') {
  expect((await post(`/riders/accept/${order.id}`, {}, who[rider])).status).toBe(200);
  expect((await post(`/riders/pickup/${order.id}`, {}, who[rider])).status).toBe(200);
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabase({ reset: true, silent: true });
  const user = async (filter: object) => (await UserModel.findOne(filter))!;
  for (const [name, email] of [['owner', 'owner'], ['rider', 'rider'], ['rider2', 'rider2']]) {
    const found = await user({ email: `${email}@elitenonveg.com` });
    who[name] = token(found._id, found.roleCode);
  }
  who.asha = token((await user({ phone: '9000000001' }))._id, 'CUSTOMER');
  who.sana = token((await user({ phone: '9000000002' }))._id, 'CUSTOMER');
}, 60000);

beforeEach(async () => {
  google = vi.fn(async (url: string, init?: RequestInit) => {
    if (String(url).includes('computeRoutes')) {
      const { origin, destination } = JSON.parse(String(init!.body));
      const point = (p: typeof origin): Point => ({ lat: p.location.latLng.latitude, lng: p.location.latLng.longitude });
      const [from, to] = [point(origin), point(destination)];
      const line = encodePolyline([from, { lat: (from.lat + to.lat) / 2, lng: (from.lng + to.lng) / 2 }, to]);
      return new Response(JSON.stringify({ routes: [{ duration: '600s', distanceMeters: 4000, polyline: { encodedPolyline: line } }] }));
    }
    if (String(url).includes('/geocode/')) {
      return new Response(JSON.stringify({ status: 'OK', results: [{ formatted_address: 'Road 36', geometry: { location: home }, address_components: [] }] }));
    }
    throw new Error('blocked in tests');
  });
  vi.stubGlobal('fetch', google);
  Object.assign(env, { googleMapsServerKey: 'server-key', googleMapsApiKey: 'browser-key' });
  await OrderModel.deleteMany({ status: { $in: ['OUT_FOR_DELIVERY', 'RIDER_ASSIGNED', 'READY_FOR_DISPATCH'] } });
  await RiderModel.updateMany({}, { $unset: { lastLocation: 1, currentOrderId: 1 } });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('route math', () => {
  it('reads a Google polyline and measures what is left of it', () => {
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ]);
    const full = distanceMeters(hub, home);
    const half = progressOnRoute([hub, home], between(0.5));
    expect(half.offRouteMeters).toBeLessThan(5);
    expect(half.remainingMeters / full).toBeCloseTo(0.5, 2);
    expect(progressOnRoute([hub, home], { lat: home.lat, lng: hub.lng }).offRouteMeters).toBeGreaterThan(1000);
  });
});

describe('live delivery', () => {
  it('follows one delivery from the hub to the door', async () => {
    const order = await orderFor('asha', home);
    expect((await track(order)).tracking).toBeNull();

    await post(`/riders/accept/${order.id}`, {}, who.rider);
    await ping(hub);
    const assigned = await track(order);
    expect(assigned.tracking).toMatchObject({ stage: 'PICKING_UP', location: null, route: null, isDestinationExact: true });
    expect(assigned.tracking.rider.phone).toBeTruthy();

    await post(`/riders/pickup/${order.id}`, {}, who.rider);
    expect(routeCalls()).toBe(1);
    expect(geocodeCalls()).toBe(0); // The customer marked the place

    const frames: string[] = [];
    const stop = subscribeSseClient('t', { write: (f: string) => frames.push(f) } as never, [`order:${order.orderNumber}`]);
    const halfway = await ping(between(0.5), { heading: 300, speed: 8 });
    expect(halfway.body.data.trip.distanceMeters).toBeGreaterThan(1800);
    expect(halfway.body.data.trip.distanceMeters).toBeLessThan(2300);
    expect(routeCalls()).toBe(1); // On the route: no new Google request
    const live = JSON.parse(frames[0].split('data: ')[1]);
    expect(live).toMatchObject({ event: 'rider:location', payload: { orderNumber: order.orderNumber, location: { heading: 300 } } });

    const onTheWay = (await track(order)).tracking;
    expect(onTheWay).toMatchObject({ stage: 'ON_THE_WAY', isLive: true, destination: home });
    expect(onTheWay.location.lat).toBeCloseTo(between(0.5).lat, 5);
    const minutes = (new Date(onTheWay.etaAt).getTime() - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(4);
    expect(minutes).toBeLessThan(6);

    const nearby = () => NotificationModel.countDocuments({ eventType: 'ORDER_RIDER_NEARBY', orderNumber: order.orderNumber });
    expect(await nearby()).toBe(0);
    await ping(between(0.97));
    await ping(between(0.98));
    expect(await nearby()).toBe(1);

    const { deliveryOtp } = (await OrderModel.findById(order.id))!;
    await post(`/riders/confirm-delivery/${order.id}`, { deliveryOtp }, who.rider);
    const before = frames.length;
    await ping(between(0.2));
    expect(frames.filter((f) => f.includes('rider:location')).length).toBe(frames.slice(0, before).filter((f) => f.includes('rider:location')).length);
    expect((await track(order)).tracking).toBeNull();
    stop();
  });

  it('asks for a new route when the rider leaves it, but not again and again', async () => {
    const order = await orderFor('asha', home);
    await drive(order);
    const detour = { lat: home.lat, lng: hub.lng };
    await ping(detour);
    expect(routeCalls()).toBe(1); // The first route is only seconds old
    await OrderModel.updateOne({ _id: order.id }, { 'tracking.routeAt': new Date(Date.now() - 90000) });
    const moved = await ping(detour);
    expect(routeCalls()).toBe(2);
    expect(decodePolyline(moved.body.data.trip.route)[0].lat).toBeCloseTo(detour.lat, 4);
    await ping(detour);
    expect(routeCalls()).toBe(2);
  });

  it('shows the rider only to the customer who is next', async () => {
    const first = await orderFor('asha', home);
    const second = await orderFor('sana', home);
    await drive(first);
    await drive(second);
    await ping(between(0.3));
    expect((await track(first)).tracking).toMatchObject({ stage: 'ON_THE_WAY', isLive: true });
    expect((await track(second)).tracking).toMatchObject({ stage: 'OTHER_STOP_FIRST', location: null, route: null, etaAt: null });

    expect((await post(`/riders/navigate/${second.id}`, {}, who.rider2)).status).toBe(403);
    expect((await post(`/riders/navigate/${second.id}`, {}, who.rider)).status).toBe(200);
    await ping(between(0.4));
    expect((await track(first)).tracking).toMatchObject({ stage: 'OTHER_STOP_FIRST', location: null });
    expect((await track(second)).tracking.stage).toBe('ON_THE_WAY');

    // No token, or the login of somebody else: nothing about the rider
    expect((await track(second, {})).tracking).toBeUndefined();
    expect((await track(second, who.asha)).tracking).toBeUndefined();
  });

  it('looks up the address once when the customer did not mark the place', async () => {
    const order = await orderFor('asha', { lat: 12.97, lng: 77.59 }); // Bengaluru: not a Hyderabad pin
    expect((await OrderModel.findById(order.id))!.address?.lat).toBeUndefined();
    await drive(order);
    await ping(between(0.1));
    expect(geocodeCalls()).toBe(1);
    const { tracking } = await track(order);
    expect(tracking).toMatchObject({ destination: home, isDestinationExact: false });
  });

  it('still shows the rider and an estimate when Google does not answer', async () => {
    google.mockImplementation(async () => new Response('{"error":{"status":"PERMISSION_DENIED"}}', { status: 403 }));
    const order = await orderFor('asha', home);
    await drive(order);
    await ping(between(0.5));
    const { tracking } = await track(order);
    expect(tracking).toMatchObject({ stage: 'ON_THE_WAY', isLive: true, route: null });
    expect(tracking.distanceMeters).toBeGreaterThan(2000);
    expect(new Date(tracking.etaAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('marks an old position as not live', async () => {
    const order = await orderFor('asha', home);
    await drive(order);
    await ping(between(0.5));
    await RiderModel.updateMany({ lastLocation: { $exists: true } }, { 'lastLocation.updatedAt': new Date(Date.now() - 5 * 60000) });
    expect((await track(order)).tracking).toMatchObject({ isLive: false });
  });

  it('ignores impossible positions and callers who are not riders', async () => {
    const order = await orderFor('asha', home);
    await drive(order);
    await ping(between(0.5));
    for (const bad of [{ lat: 0, lng: 0 }, { ...between(0.9), accuracy: 900 }]) expect((await ping(bad as Point, 'accuracy' in bad ? { accuracy: 900 } : {})).body.data.location).toBeNull();
    expect((await track(order)).tracking.location.lat).toBeCloseTo(between(0.5).lat, 5);
    expect((await post('/riders/location', { lat: 'x', lng: 78 }, who.rider)).status).toBe(400);
    expect((await ping(hub, {}, 'asha')).status).toBe(403);
    expect((await ping(hub, {}, 'owner')).status).toBe(400);
  });

  it('shows the whole fleet to staff only', async () => {
    const order = await orderFor('asha', home);
    await drive(order);
    await ping(between(0.5));
    const fleet = await request(app).get(`${api}/maps/fleet`).set(who.owner);
    expect(fleet.body.data.riders.filter((r: { isLive: boolean }) => r.isLive)).toHaveLength(1);
    expect(fleet.body.data.activeDeliveries[0]).toMatchObject({ orderNumber: order.orderNumber, address: { lat: home.lat } });
    expect((await request(app).get(`${api}/maps/fleet`).set(who.asha)).status).toBe(403);
    expect((await request(app).get(`${api}/maps/fleet`)).status).toBe(401);
  });
});

describe('rider login and map searches', () => {
  it('renews the rider login without touching a staff login', async () => {
    const login = await post('/auth/admin/login', { email: 'rider@elitenonveg.com', password: 'Rider@123' });
    const Cookie = String(login.headers['set-cookie'][0]).split(';')[0];
    expect(Cookie).toMatch(/^eliteRiderSession=/);
    const renewed = await post('/auth/rider/session', {}, { Cookie });
    expect((await request(app).get(`${api}/riders/my-orders`).set({ Authorization: `Bearer ${renewed.body.data.accessToken}` })).status).toBe(200);
    expect((await post('/auth/admin/session', {}, { Cookie })).body.data).toBeNull();
    await post('/auth/rider/logout', {}, { Cookie });
    expect((await post('/auth/rider/session', {}, { Cookie })).body.data).toBeNull();
  });

  it('never gives out the server key and limits searches', async () => {
    const config = await request(app).get(`${api}/maps/config`);
    expect(config.body.data.apiKey).toBe('browser-key');
    expect(JSON.stringify(config.body)).not.toContain('server-key');
    const statuses = [];
    for (let i = 0; i < 41; i += 1) statuses.push((await request(app).get(`${api}/maps/geocode?q=road`).set('X-Forwarded-For', '49.9.9.9')).status);
    expect(statuses.filter((s) => s === 429)).toHaveLength(1);
  });
});
