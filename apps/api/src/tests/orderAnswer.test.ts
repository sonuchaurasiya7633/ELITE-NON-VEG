import crypto from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { OrderModel, SessionModel, UserModel } from '../database/models/index.js';
import { seedDatabase } from '../database/seed.js';
import { signAccessToken } from '../middlewares/auth.js';
import { blockOutboundRequests } from './outbound.js';

const app = createApp();
const api = '/api/v1';
let mongod: MongoMemoryServer;
let owner: Record<string, string>;
let shopper: Record<string, string>;
let ownerCookie: string;

const post = async (path: string, body: object, headers: Record<string, string> = {}) =>
  request(app).post(`${api}${path}`).set(headers).send(body);
const buyer = { customerName: 'Test Buyer', customerPhone: '9848111222', address: 'Flat 1, Test Road', pincode: '500033' };
const items = [{ id: 'p1', name: 'Mutton Biryani Cuts', weight: '500 g', qty: 1 }];
async function newOrder() {
  const res = await post('/orders/storefront-sync', { ...buyer, items, paymentMethod: 'COD' }, shopper);
  expect(res.status).toBe(201);
  return (await OrderModel.findOne({ orderNumber: res.body.data.orderNumber }))!;
}
const answer = (id: unknown, body: object, who = owner) => post(`/orders/${id}/answer`, body, who);

beforeAll(async () => {
  blockOutboundRequests();
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabase({ reset: true, silent: true });
  const login = await post('/auth/admin/login', { email: 'owner@elitenonveg.com', password: 'Owner@123' });
  owner = { Authorization: `Bearer ${login.body.data.accessToken}` };
  ownerCookie = String(login.headers['set-cookie'][0]).split(';')[0];
  const customer = (await UserModel.findOne({ roleCode: 'CUSTOMER' }))!;
  shopper = { Authorization: `Bearer ${signAccessToken({ sub: String(customer._id), roleCode: 'CUSTOMER' })}` };
}, 60000);

afterAll(async () => {
  vi.unstubAllGlobals();
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('answering a new website order', () => {
  it('gives staff five minutes, and starts the preparation time when they accept', async () => {
    const order = await newOrder();
    expect(order.acceptBy!.getTime() - Date.now()).toBeGreaterThan(290000);
    expect(order.acceptBy!.getTime() - Date.now()).toBeLessThanOrEqual(300000);

    const [a, b] = await Promise.all([1, 2].map(() => answer(order._id, { action: 'accept', prepMinutes: 25 })));
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const saved = (await OrderModel.findById(order._id))!;
    expect(saved).toMatchObject({ status: 'ACCEPTED', prepMinutes: 25, answeredByName: 'Super Admin Owner' });
    expect(saved.readyBy!.getTime() - Date.now()).toBeGreaterThan(24 * 60000);
    expect((await answer(order._id, { action: 'reject', reason: 'Shop is closed' })).status).toBe(409);
  });

  it('rejects with a reason', async () => {
    const order = await newOrder();
    expect((await answer(order._id, { action: 'reject' })).status).toBe(400);
    expect((await answer(order._id, { action: 'accept', prepMinutes: 1000 })).status).toBe(400);
    expect((await OrderModel.findById(order._id))!.answeredAt).toBeUndefined();

    expect((await answer(order._id, { action: 'reject', reason: 'Shop is closed' })).status).toBe(200);
    const saved = (await OrderModel.findById(order._id))!;
    expect(saved.status).toBe('CANCELLED');
    expect(saved.statusHistory.at(-1)!.note).toBe('Shop is closed');
  });

  it('counts an order as answered when its status is changed on the order board', async () => {
    const order = await newOrder();
    await request(app).patch(`${api}/orders/${order._id}/status`).set(owner).send({ status: 'ACCEPTED' });
    expect((await OrderModel.findById(order._id))!.answeredAt).toBeTruthy();
  });

  it('waits for the payment before it rings for an online order', async () => {
    const created = await post('/payments/razorpay/create-order', { ...buyer, items }, shopper);
    const { orderNumber, razorpayOrderId } = created.body.data;
    const load = async () => (await OrderModel.findOne({ orderNumber }))!;
    expect((await load()).acceptBy).toBeUndefined();
    expect((await answer((await load())._id, { action: 'accept' })).status).toBe(409);
    const signature = crypto.createHmac('sha256', env.razorpayKeySecret).update(`${razorpayOrderId}|pay_1`).digest('hex');
    await post('/payments/razorpay/verify', {
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: 'pay_1',
      razorpay_signature: signature,
    });
    expect((await load()).acceptBy).toBeTruthy();
  });

  it('is for staff only', async () => {
    const order = await newOrder();
    expect((await answer(order._id, { action: 'accept' }, shopper)).status).toBe(403);
    expect((await answer(order._id, { action: 'accept' }, {})).status).toBe(401);
  });
});

describe('staff login', () => {
  it('can be renewed until it is signed out, and only with the cookie', async () => {
    expect((await post('/auth/admin/session', {})).body.data).toBeNull();
    const renewed = await post('/auth/admin/session', {}, { Cookie: ownerCookie });
    const who = { Authorization: `Bearer ${renewed.body.data.accessToken}` };
    expect((await request(app).get(`${api}/orders`).set(who)).status).toBe(200);

    const rider = await post('/auth/admin/login', { email: 'rider@elitenonveg.com', password: 'Rider@123' });
    const riderCookie = String(rider.headers['set-cookie'][0]).split(';')[0];
    expect((await post('/auth/admin/session', {}, { Cookie: riderCookie })).body.data).toBeNull();

    await post('/auth/admin/logout', {}, { Cookie: ownerCookie });
    expect((await post('/auth/admin/session', {}, { Cookie: ownerCookie })).body.data).toBeNull();
    expect(await SessionModel.countDocuments({ revokedAt: { $ne: null } })).toBe(1);
  });
});
