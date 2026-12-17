import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { DeliveryZoneModel, OrderModel, RiderModel } from '../database/models/index.js';
import { seedDatabase } from '../database/seed.js';
import { isGroceryCategory } from '../modules/catalog/departments.js';
import type { StorefrontProduct } from '../modules/catalog/storefrontCatalog.js';
import { blockOutboundRequests } from './outbound.js';

let mongod: MongoMemoryServer;
const app = createApp();
let owner = '';
let ops = '';
let products: StorefrontProduct[] = [];
let meat: StorefrontProduct;
let pickle: StorefrontProduct;
let fish: StorefrontProduct;

const api = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, token = owner) =>
  request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
const staffToken = async (email: string, password: string) =>
  (await request(app).post('/api/v1/auth/admin/login').send({ email, password })).body.data.accessToken as string;

const line = (p: StorefrontProduct, qty = 1) => ({ id: p.productId, weight: p.packs[0].label, qty });
let counter = 0;
const deskOrder = (patch: object = {}) => ({
  channel: 'PHONE',
  items: [line(meat, 2), line(pickle)],
  pincode: '500081',
  customerName: 'Asha Rao',
  customerPhone: '9848111222',
  address: 'Flat 4, Madhapur',
  payment: 'COD',
  clientRequestId: `test-request-${String((counter += 1)).padStart(6, '0')}`,
  ...patch,
});
async function placeDeskOrder(patch: object = {}, token = owner) {
  const body = deskOrder(patch);
  const quote = await api('post', '/orders/manual/quote').send(body);
  return api('post', '/orders/manual', token).send({ ...body, total: quote.body.data?.total });
}

beforeAll(async () => {
  blockOutboundRequests();
  env.openaiApiKey = '';
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabase({ reset: true, silent: true });
  owner = await staffToken('owner@elitenonveg.com', 'Owner@123');
  ops = await staffToken('ops@elitenonveg.com', 'Ops@123');
  products = (await request(app).get('/api/v1/storefront/catalog')).body.data.products;
  meat = products.find((p) => p.categorySlug === 'chicken' && p.inStock && p.fulfilmentType === 'same_day_meat')!;
  pickle = products.find((p) => p.categorySlug === 'pickles' && p.inStock && p.fulfilmentType === 'same_day_meat')!;
  fish = products.find((p) => p.fulfilmentType === 'seafood_prebook')!;
}, 60000);

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('Orders typed in by staff', () => {
  it('tells meat and grocery apart by category, not by words in the name', () => {
    expect(isGroceryCategory({ name: 'Pickles', slug: 'pickles' })).toBe(true);
    expect(isGroceryCategory({ name: 'Cooking Oil', slug: 'cooking-oil' })).toBe(true);
    expect(isGroceryCategory({ name: 'Boiled & Cooked Food', slug: 'cooked-food' })).toBe(false);
    expect(isGroceryCategory({ name: 'Chicken', slug: 'chicken' })).toBe(false);
  });

  it('saves a phone order with meat and grocery at website prices', async () => {
    const res = await placeDeskOrder();
    expect(res.status).toBe(201);
    const order = res.body.data;
    const items = (meat.packs[0].price * 2 + pickle.packs[0].price) * 100;
    expect(order).toMatchObject({ channel: 'PHONE', status: 'ACCEPTED', paymentStatus: 'COD_PENDING', subtotalPaise: items });
    expect(order.readyBy).toBeTruthy();

    const listed = (await api('get', '/orders')).body.data.find((o: { _id: string }) => o._id === order._id);
    expect(listed.department).toBe('MIXED');
    expect(listed.items.map((i: { department: string }) => i.department).sort()).toEqual(['GROCERY', 'MEAT']);
  });

  it('does not save the same order twice, nor with an old total', async () => {
    const body = deskOrder({ clientRequestId: 'same-request-000001' });
    const { total } = (await api('post', '/orders/manual/quote').send(body)).body.data;
    const first = await api('post', '/orders/manual').send({ ...body, total });
    const second = await api('post', '/orders/manual').send({ ...body, total });
    expect([first.status, second.status]).toEqual([201, 200]);
    expect(second.body.data.orderNumber).toBe(first.body.data.orderNumber);
    expect((await api('post', '/orders/manual').send({ ...deskOrder(), total: 1 })).status).toBe(409);
  });

  it('sells at the counter without address, delivery fee or rider', async () => {
    const res = await placeDeskOrder({ channel: 'POS', items: [line(pickle)], pincode: '', address: '', payment: 'CASH' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID', deliveryFeePaise: 0, deliverySlotLabel: 'Counter sale' });
    expect((await placeDeskOrder({ channel: 'POS', payment: 'COD' })).status).toBe(400);
  });

  it('keeps the rules of the website: delivery area, address and fish for the next morning', async () => {
    const quote = await api('post', '/orders/manual/quote').send(deskOrder({ pincode: '560001' }));
    expect(quote.status).toBe(400);
    expect((await placeDeskOrder({ address: '' })).status).toBe(400);
    const res = await placeDeskOrder({ items: [line(fish, 4)], payment: 'UPI' });
    expect(res.body.data.isFishPrebook).toBe(true);
    expect(['ACCEPTED', 'ON_HOLD']).toContain(res.body.data.status);
    const bookings = (await api('get', '/orders/fish-prebookings')).body.data;
    expect(bookings.some((b: { orderNumber: string }) => b.orderNumber === res.body.data.orderNumber)).toBe(true);
  });

  it('knows a customer by phone number, and hides this from visitors', async () => {
    const res = await api('get', '/orders/manual/customer/9848111222');
    expect(res.body.data).toMatchObject({ name: 'Asha Rao', address: 'Flat 4, Madhapur', pincode: '500081' });
    expect((await request(app).get('/api/v1/orders/manual/customer/9848111222')).status).toBe(401);
    const finance = await staffToken('finance@elitenonveg.com', 'Finance@123').catch(() => '');
    if (finance) expect((await placeDeskOrder({}, finance)).status).toBe(403);
  });

  it('moves from accepted to ready in one step, and takes an order back from a rider', async () => {
    const { _id } = (await placeDeskOrder()).body.data;
    const rider = await RiderModel.findOne({ isActive: true }).lean();
    const move = (body: object) => api('patch', `/orders/${_id}/status`, ops).send(body);
    expect((await move({ status: 'READY_FOR_DISPATCH' })).status).toBe(200);
    expect((await move({ status: 'RIDER_ASSIGNED', riderId: rider!._id })).body.data.riderName).toBe(rider!.fullName);
    const back = await move({ status: 'READY_FOR_DISPATCH' });
    expect(back.status).toBe(200);
    expect((await OrderModel.findById(_id).lean())!.riderId).toBeUndefined();
  });
});

describe('Delivery areas and PIN codes', () => {
  const zones = async () => (await api('get', '/delivery/zones')).body.data as Array<{ _id: string; name: string; pincodes: string[]; pausedPincodes: string[] }>;

  it('adds, pauses, moves and removes a PIN code, and the website follows', async () => {
    const [a, b] = await zones();
    const place = (body: object) => api('post', '/delivery/pincodes').send(body);
    const isServed = async () => (await request(app).get('/api/v1/delivery/check-pincode/500999')).body.data.serviceable;

    await place({ pincodes: ['500999'], zoneId: a._id });
    expect(await isServed()).toBe(true);
    await place({ pincodes: ['500999'], zoneId: a._id, isPaused: true });
    expect(await isServed()).toBe(false);
    await place({ pincodes: ['500999'], zoneId: b._id });
    const after = await zones();
    expect(after.filter((z) => [...z.pincodes, ...z.pausedPincodes].includes('500999')).map((z) => z._id)).toEqual([b._id]);
    await place({ pincodes: ['500999'], zoneId: null });
    expect(await isServed()).toBe(false);
  });

  it('refuses wrong PIN codes, a PIN code that is taken, and staff without permission', async () => {
    const [a] = await zones();
    expect((await api('post', '/delivery/pincodes').send({ pincodes: ['5000'], zoneId: a._id })).status).toBe(400);
    expect((await api('post', '/delivery/zones').send({ name: 'Copy', pincodes: [a.pincodes[0]] })).status).toBe(409);
    expect((await api('patch', `/delivery/zones/${a._id}`).send({ deliveryFeePaise: -5 })).status).toBe(400);
    expect((await request(app).post('/api/v1/delivery/pincodes').send({ pincodes: ['500999'], zoneId: a._id })).status).toBe(401);
  });

  it('creates and deletes an area', async () => {
    const res = await api('post', '/delivery/zones').send({ name: 'Test area', pincodes: ['501999'], deliveryFeePaise: 4900 });
    expect(res.status).toBe(201);
    expect((await api('delete', `/delivery/zones/${res.body.data._id}`)).status).toBe(200);
    expect(await DeliveryZoneModel.countDocuments({ name: 'Test area' })).toBe(0);
  });
});

describe('Riders', () => {
  it('adds, changes and removes a rider', async () => {
    const add = (patch = {}) => api('post', '/riders').send({ fullName: 'Ravi Teja', phone: '+91 98765 43210', vehicleNumber: 'ts09ab1234', ...patch });
    const rider = (await add()).body.data;
    expect(rider).toMatchObject({ phone: '9876543210', vehicleNumber: 'TS09AB1234', isActive: true });
    expect((await add()).status).toBe(409);
    expect((await api('patch', `/riders/${rider._id}`).send({ fullName: 'Ravi T' })).body.data.fullName).toBe('Ravi T');
    expect((await api('patch', `/riders/${rider._id}`).send({ isActive: false })).status).toBe(200);
    expect((await add()).body.data._id).toBe(rider._id);
  });

  it('does not remove a rider who still has cash or an order', async () => {
    const rider = await RiderModel.findOne({ 'stats.pendingCodPaise': { $gt: 0 } }).lean();
    expect((await api('patch', `/riders/${rider!._id}`).send({ isActive: false })).status).toBe(409);
  });
});

describe('Sales report', () => {
  const at = (day: string, time = '12:00') => new Date(`${day}T${time}:00+05:30`);
  const report = async (query: string) => (await api('get', `/analytics/business?${query}`)).body.data;

  beforeAll(async () => {
    const order = (n: number, createdAt: Date, patch: object = {}) => ({
      orderNumber: `R${n}`,
      customerName: 'Test',
      customerPhone: '9000000099',
      paymentMethod: 'COD',
      status: 'DELIVERED',
      items: [
        { productId: meat.productId, productName: meat.name, variantSku: 'a', weightGrams: 500, weightLabel: '500g', unitPricePaise: 30000, quantity: 1, lineTotalPaise: 30000 },
        { productId: pickle.productId, productName: pickle.name, variantSku: 'b', weightGrams: 500, weightLabel: '500g', unitPricePaise: 10000, quantity: 1, lineTotalPaise: 10000 },
      ],
      address: { pincode: '500081' },
      deliveryZoneName: 'Madhapur',
      deliveryDate: '2025-03-01',
      deliverySlotLabel: 'x',
      subtotalPaise: 40000,
      discountPaise: 4000,
      deliveryFeePaise: 2900,
      totalPaise: 38900,
      createdAt,
      ...patch,
    });
    await OrderModel.create([
      order(1, at('2025-02-20')),
      order(2, at('2025-03-03', '00:10')), // Still the day before in UTC
      order(3, at('2025-03-03', '23:50')),
      order(4, at('2025-03-09'), { customerPhone: '9000000098', channel: 'POS', paymentMethod: 'CASH' }),
      order(5, at('2025-03-04'), { status: 'CANCELLED' }),
      order(6, at('2025-03-04'), { status: 'PAYMENT_PENDING', paymentMethod: 'RAZORPAY' }),
      order(7, at('2025-03-04'), { isDemoData: true }),
    ]);
  });

  it('counts Indian days and only real sales', async () => {
    const data = await report('from=2025-03-03&to=2025-03-09');
    expect(data.kpis).toMatchObject({ orders: 3, salesPaise: 38900 * 3, customers: 2, newCustomers: 1, cancelled: 1, notPaid: 1, averagePaise: 38900 });
    expect(data.sampleOrders).toBe(1);
    expect(data.group).toBe('day');
    expect(data.series).toHaveLength(7);
    expect(data.series[0]).toMatchObject({ start: '2025-03-03', orders: 2 });
    expect(data.hours[0].orders).toBe(1);
    expect(data.weekdays[6].orders).toBe(1); // 9 March 2025 is a Sunday
  });

  it('splits the items into meat and grocery after the coupon, so the parts add up', async () => {
    const data = await report('from=2025-03-03&to=2025-03-09');
    const items = data.kpis.salesPaise - data.kpis.deliveryFeePaise;
    const byName = Object.fromEntries(data.departments.map((d: { name: string; salesPaise: number }) => [d.name, d.salesPaise]));
    expect(byName).toEqual({ 'Meat & fish': items * 0.75, Grocery: items * 0.25 });
    expect(data.categories.reduce((sum: number, c: { salesPaise: number }) => sum + c.salesPaise, 0)).toBe(items);
    expect(data.areas).toHaveLength(1); // The counter sale has no delivery area
  });

  it('compares with the days before and groups by week and month', async () => {
    const data = await report('from=2025-02-24&to=2025-03-09&group=week');
    expect(data.previous).toMatchObject({ orders: 1, salesPaise: 38900 });
    expect(data.series.map((s: { start: string; orders: number }) => [s.start, s.orders])).toEqual([['2025-02-24', 0], ['2025-03-03', 3]]);
    const months = await report('from=2025-02-01&to=2025-03-31&group=month');
    expect(months.series.map((s: { orders: number }) => s.orders)).toEqual([1, 3]);
  });

  it('refuses wrong dates and staff without permission', async () => {
    for (const query of ['from=2025-03-09&to=2025-03-01', 'from=hello', 'from=2015-01-01&to=2025-01-01']) {
      expect((await api('get', `/analytics/business?${query}`)).status).toBe(400);
    }
    expect((await api('get', '/analytics/business', ops)).status).toBe(403);
  });
});
