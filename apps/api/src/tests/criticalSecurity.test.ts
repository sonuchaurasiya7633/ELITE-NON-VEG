import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { NotificationModel, OrderModel, PushDeviceModel, RiderModel, UserModel } from '../database/models/index.js';
import { seedDatabase } from '../database/seed.js';
import { TEST_WEBHOOK_SECRET, blockOutboundRequests } from './outbound.js';

const firebase = vi.hoisted(() => ({ identity: {} as Record<string, unknown> }));
vi.mock('../modules/platform/firebaseService.js', async (original) => ({
  ...(await original<object>()),
  verifyFirebaseIdToken: async () => firebase.identity,
}));

let mongod: MongoMemoryServer;
const app = createApp();
const api = '/api/v1';
const tokens: Record<string, string> = {};
const as = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });

const customer = { customerName: 'Test Buyer', customerPhone: '9848111222', address: 'Flat 1, Test Road', pincode: '500033' };
const mutton = { id: 'p1', name: 'Mutton Biryani Cuts', weight: '500g', cut: null, price: 459, qty: 1 };
const cod = async (extra: Record<string, unknown> = {}) =>
  request(app).post(`${api}/orders/storefront-sync`).set(as('customer')).send({ ...customer, paymentMethod: 'cod', items: [mutton], ...extra });

async function login(email: string, password: string) {
  const res = await request(app).post(`${api}/auth/admin/login`).send({ email, password });
  expect(res.status).toBe(200);
  return res.body.data.accessToken as string;
}

async function customerLogin(phone: string) {
  const otp = await request(app).post(`${api}/auth/otp/request`).send({ phone });
  const res = await request(app).post(`${api}/auth/otp/verify`).send({ identifier: phone, code: otp.body.data.devOtpHint });
  expect(res.status).toBe(200);
  return res.body.data.accessToken as string;
}

/** A COD order moved to the point where a rider can take it. */
async function readyOrder() {
  const res = await cod();
  const order = await OrderModel.findOneAndUpdate(
    { orderNumber: res.body.data.orderNumber },
    { status: 'READY_FOR_DISPATCH' }
  );
  return {
    id: String(order!._id),
    orderNumber: order!.orderNumber,
    otp: order!.deliveryOtp!,
    token: res.body.data.orderToken as string,
  };
}
const riderPost = async (who: string, path: string, body: object = {}) =>
  request(app).post(`${api}/riders/${path}`).set(as(who)).send(body);

beforeAll(async () => {
  blockOutboundRequests();
  env.otpDevEcho = true;
  env.firebaseProjectId = 'test-project';
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabase({ reset: true, silent: true });
  tokens.owner = await login('owner@elitenonveg.com', 'Owner@123');
  tokens.rider = await login('rider@elitenonveg.com', 'Rider@123');
  tokens.rider2 = await login('rider2@elitenonveg.com', 'Rider@123');
  tokens.customer = await customerLogin('9848777666');
}, 60000);

afterAll(async () => {
  vi.unstubAllGlobals();
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('1-2. order amounts', () => {
  it('charges the server price, whatever the browser sends', async () => {
    const changed = await cod({ items: [{ ...mutton, price: 1 }], total: 1 });
    expect(changed.status).toBe(409);
    expect(changed.body.data.quote).toMatchObject({ subtotal: 459, deliveryFee: 29, total: 488 });

    const res = await cod({ items: [{ ...mutton, price: 1 }], totalPaise: 100, deliveryOtp: '0000', status: 'DELIVERED' });
    expect(res.status).toBe(201);
    const saved = await OrderModel.findOne({ orderNumber: res.body.data.orderNumber }).lean();
    expect(saved).toMatchObject({ totalPaise: 48800, paymentStatus: 'COD_PENDING', paymentMethod: 'COD', status: 'NEW' });
    expect(saved!.deliveryOtp).toMatch(/^[1-9]\d{3}$/);
  });

  it('never accepts a wallet or "already paid" order', async () => {
    const before = await OrderModel.countDocuments();
    for (const paymentMethod of ['online', 'WALLET', 'upi', undefined]) {
      expect((await cod({ paymentMethod, total: 0, walletUsed: 450 })).status).toBe(400);
    }
    expect((await cod({ walletUsed: 450, total: 0 })).status).toBe(409);
    expect(await OrderModel.countDocuments()).toBe(before);
  });

  it('books a repeated checkout once and does not show it to another phone', async () => {
    const clientRequestId = crypto.randomUUID();
    const [a, b] = await Promise.all([cod({ clientRequestId }), cod({ clientRequestId })]);
    expect(a.body.data.orderNumber).toBeTruthy();
    expect(a.body.data.orderNumber).toBe(b.body.data.orderNumber);
    const other = await cod({ clientRequestId, customerPhone: '9848000999' });
    expect(JSON.stringify(other.body)).not.toContain(a.body.data.orderNumber);
  });

  it('creates the Razorpay order for the server total and verifies the signature', async () => {
    const create = async (extra = {}) =>
      request(app).post(`${api}/payments/razorpay/create-order`).set(as('customer')).send({ ...customer, items: [mutton], ...extra });
    expect((await create({ total: 1 })).status).toBe(409);

    const res = await create({ items: [{ ...mutton, price: 1 }] });
    expect(res.status).toBe(201);
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls.at(-1)![1]!.body)).amount).toBe(48800);
    const { orderNumber, razorpayOrderId, orderToken, deliveryOtp, quote } = res.body.data;
    expect(quote.total).toBe(488);
    expect(orderToken && deliveryOtp).toBeTruthy();

    const verify = async (signature: string) =>
      request(app).post(`${api}/payments/razorpay/verify`).send({
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: 'pay_1',
        razorpay_signature: signature,
      });
    const good = crypto.createHmac('sha256', env.razorpayKeySecret).update(`${razorpayOrderId}|pay_1`).digest('hex');
    expect((await verify('forged')).status).toBe(400);
    expect((await OrderModel.findOne({ orderNumber }))!.paymentStatus).not.toBe('PAID');
    expect((await verify(good)).status).toBe(200);
    expect((await OrderModel.findOne({ orderNumber }))!.paymentStatus).toBe('PAID');
    // Already paid: a forged call must not read the order back.
    const replay = await verify('forged');
    expect(replay.status).toBe(400);
    expect(replay.body.data).toBeUndefined();
  });

  it('accepts only signed webhooks', async () => {
    const created = await request(app).post(`${api}/payments/razorpay/create-order`).set(as('customer')).send({ ...customer, items: [mutton] });
    const { orderNumber, razorpayOrderId } = created.body.data;
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_2', order_id: razorpayOrderId, amount: 48800 } } },
    });
    const send = async (signature = '') =>
      request(app)
        .post(`${api}/payments/webhook/razorpay`)
        .set('Content-Type', 'application/json')
        .set('x-razorpay-signature', signature)
        .send(body);
    expect((await send()).status).toBe(400);
    env.razorpayWebhookSecret = '';
    expect((await send('x')).status).toBe(503);
    env.razorpayWebhookSecret = TEST_WEBHOOK_SECRET;
    expect((await OrderModel.findOne({ orderNumber }))!.paymentStatus).toBe('PENDING');
    const signed = crypto.createHmac('sha256', TEST_WEBHOOK_SECRET).update(body).digest('hex');
    expect((await send(signed)).status).toBe(200);
    expect((await OrderModel.findOne({ orderNumber }))!.paymentStatus).toBe('PAID');
  });
});

describe('3-4. riders and the delivery OTP', () => {
  it('blocks customers and anonymous callers from every rider route', async () => {
    const { id } = await readyOrder();
    for (const path of [`accept/${id}`, `pickup/${id}`, `fail-delivery/${id}`, `confirm-delivery/${id}`, 'handover-cod']) {
      expect((await riderPost('customer', path)).status, path).toBe(403);
      expect((await request(app).post(`${api}/riders/${path}`).send({})).status, path).toBe(401);
    }
    expect((await riderPost('customer', 'location', { lat: 17, lng: 78 })).status).toBe(403);
    expect((await request(app).get(`${api}/riders/my-orders`).set(as('customer'))).status).toBe(403);
    expect((await OrderModel.findById(id))!.status).toBe('READY_FOR_DISPATCH');
  });

  it('runs a delivery only for the assigned rider with the right OTP, and never shows the OTP', async () => {
    const { id, otp } = await readyOrder();
    expect((await riderPost('rider', `confirm-delivery/${id}`, { deliveryOtp: otp })).status).toBe(403);

    const accepts = await Promise.all([riderPost('rider', `accept/${id}`), riderPost('rider2', `accept/${id}`)]);
    expect(accepts.map((r) => r.status).sort()).toEqual([200, 409]);
    const [mine, other] = accepts[0].status === 200 ? ['rider', 'rider2'] : ['rider2', 'rider'];

    expect((await riderPost(mine, `confirm-delivery/${id}`, { deliveryOtp: otp })).status).toBe(409);
    expect((await riderPost(other, `pickup/${id}`)).status).toBe(403);
    const pickup = await riderPost(mine, `pickup/${id}`);
    expect(pickup.status).toBe(200);

    const list = await request(app).get(`${api}/riders/my-orders`).set(as(mine));
    expect(list.body.data.orders.some((o: { _id: string }) => o._id === id)).toBe(true);
    const otherList = await request(app).get(`${api}/riders/my-orders`).set(as(other));
    expect(otherList.body.data.orders.some((o: { _id: string }) => o._id === id)).toBe(false);
    for (const res of [...accepts, pickup, list]) expect(JSON.stringify(res.body)).not.toContain('deliveryOtp');

    const wrong = otp === '1111' ? '2222' : '1111';
    const confirm = (who: string, body: object) => riderPost(who, `confirm-delivery/${id}`, body);
    expect((await confirm(mine, {})).status).toBe(400);
    expect((await confirm(mine, { deliveryOtp: wrong })).status).toBe(400);
    expect((await confirm(mine, { deliveryOtp: otp, codCollectedPaise: 0 })).status).toBe(400);
    expect((await confirm(other, { deliveryOtp: otp })).status).toBe(403);
    expect((await confirm(mine, { deliveryOtp: otp, codCollectedPaise: 48800 })).status).toBe(200);
    expect((await OrderModel.findById(id))!.status).toBe('DELIVERED');

    // Reporting a COD handover must not clear the rider's own balance.
    const email = mine === 'rider' ? 'rider@elitenonveg.com' : 'rider2@elitenonveg.com';
    const phone = (await UserModel.findOne({ email }))!.phone;
    const pending = async () => (await RiderModel.findOne({ phone }))!.stats!.pendingCodPaise;
    const due = await pending();
    expect(due).toBeGreaterThanOrEqual(48800);
    expect((await riderPost(mine, 'handover-cod')).status).toBe(200);
    expect(await pending()).toBe(due);
  });

  it('locks an order after five wrong OTPs', async () => {
    const { id, otp } = await readyOrder();
    await riderPost('rider', `accept/${id}`);
    await riderPost('rider', `pickup/${id}`);
    const wrong = otp === '1111' ? '2222' : '1111';
    for (let i = 0; i < 5; i += 1) {
      expect((await riderPost('rider', `confirm-delivery/${id}`, { deliveryOtp: wrong })).status).toBe(400);
    }
    expect((await riderPost('rider', `confirm-delivery/${id}`, { deliveryOtp: otp })).status).toBe(429);
  });

  it('shows order details on tracking only with the order token', async () => {
    const { orderNumber, otp, token } = await readyOrder();
    const track = async (t = '') => request(app).get(`${api}/orders/track/${orderNumber}`).set('x-order-token', t);
    for (const res of [await track(), await track('wrong')]) {
      expect(res.body.data.status).toBe('READY_FOR_DISPATCH');
      expect(Object.keys(res.body.data).sort()).toEqual(['createdAt', 'deliverySlotLabel', 'orderNumber', 'status']);
    }
    expect((await track(token)).body.data.deliveryOtp).toBe(otp);
  });

  it('keeps the OTP out of every notification', async () => {
    const { id, orderNumber, otp } = await readyOrder();
    await riderPost('rider', `accept/${id}`);
    await riderPost('rider', `pickup/${id}`);
    const sent = await NotificationModel.find({ orderNumber }).lean();
    expect(sent.length).toBeGreaterThan(0);
    for (const n of sent) expect(`${n.title} ${n.body}`.replaceAll(orderNumber, '')).not.toContain(otp);
  });
});

describe('5. login', () => {
  beforeEach(() => {
    env.otpDevEcho = true;
  });

  it('does not let staff in with an OTP, and 123456 no longer works', async () => {
    const email = 'owner@elitenonveg.com';
    const otp = await request(app).post(`${api}/auth/otp/request`).send({ email, channel: 'EMAIL' });
    const code = otp.body.data.devOtpHint as string;
    const verify = async (value: string) =>
      request(app).post(`${api}/auth/otp/verify`).send({ identifier: email, code: value });
    if (code !== '123456') expect((await verify('123456')).status).not.toBe(200);
    const res = await verify(code);
    expect(res.status).toBe(403);
    expect(res.body.data).toBeUndefined();
  });

  it('returns the OTP only when the local test flag is on, and limits requests', async () => {
    env.otpDevEcho = false;
    const ask = async () => request(app).post(`${api}/auth/otp/request`).send({ phone: '9848555444' });
    const first = await ask();
    expect(first.status).toBe(200);
    expect(first.body.data).not.toHaveProperty('devOtpHint');
    for (let i = 0; i < 4; i += 1) await ask();
    expect((await ask()).status).toBe(429);
  });

  it('does not link a Firebase login to staff, or by an unverified email', async () => {
    const firebaseLogin = async (path: string) =>
      request(app).post(`${api}/auth/${path}`).send({ idToken: 'x'.repeat(40) });
    for (const path of ['firebase', 'firebase/verify']) {
      firebase.identity = { uid: 'attacker-1', email: 'owner@elitenonveg.com', emailVerified: true };
      expect((await firebaseLogin(path)).status, path).toBe(403);

      const uid = `attacker-2-${path}`;
      firebase.identity = { uid, email: 'owner@elitenonveg.com', emailVerified: false };
      expect((await firebaseLogin(path)).status, path).toBe(200);
      const user = await UserModel.findOne({ firebaseUid: uid }).lean();
      expect(user!.roleCode).toBe('CUSTOMER');
      expect(user!.email).toBeUndefined();
    }
    expect((await UserModel.findOne({ email: 'owner@elitenonveg.com' }))!.firebaseUid).toBeUndefined();
  });

  it('needs a real password for new staff', async () => {
    const add = async (password?: string) =>
      request(app).post(`${api}/admin/staff`).set(as('owner')).send({ name: 'New', email: 'new@elitenonveg.com', password });
    expect((await add()).status).toBe(400);
    expect((await add('long-enough-1')).status).toBe(201);
  });
});

describe('6-7. live updates and media', () => {
  /** Opens the stream on a real port and returns its status plus everything received while `action` runs. */
  async function listen(query: string, action: () => Promise<unknown>) {
    const server = http.createServer(app).listen(0);
    const { port } = server.address() as AddressInfo;
    return new Promise<{ status: number; text: string }>((resolve, reject) => {
      const req = http.get(`http://127.0.0.1:${port}${api}/notifications/stream?${query}`, async (res) => {
        let text = '';
        res.on('data', (chunk) => (text += chunk));
        res.on('error', () => {});
        if (res.statusCode === 200) {
          await action();
          await new Promise((r) => setTimeout(r, 150));
        }
        req.destroy();
        server.close();
        server.closeAllConnections();
        resolve({ status: res.statusCode!, text });
      });
      req.on('error', (err: NodeJS.ErrnoException) => err.code !== 'ECONNRESET' && reject(err));
    });
  }

  it('keeps the admin and rider streams for staff and riders', async () => {
    for (const role of ['admin', 'rider']) {
      expect((await listen(`role=${role}`, cod)).status).toBe(401);
      expect((await listen(`role=${role}&token=${tokens.customer}`, cod)).status).toBe(401);
    }
    const owner = await listen(`role=admin&token=${tokens.owner}`, () => cod());
    expect(owner.status).toBe(200);
    expect(owner.text).toContain('order:created');
  });

  it('gives a guest only the orders they hold a token for', async () => {
    const { id, orderNumber, token } = await readyOrder();
    const update = async () => {
      const res = await request(app).patch(`${api}/orders/${id}/status`).set(as('owner')).send({ status: 'RIDER_ASSIGNED' });
      expect(res.status).toBe(200);
    };
    const guessed = await listen(`orders=${orderNumber}&phone=${customer.customerPhone}`, update);
    expect(guessed.text).not.toContain(orderNumber);
    await OrderModel.updateOne({ _id: id }, { status: 'READY_FOR_DISPATCH' });
    expect((await listen(`orders=${orderNumber}.${token}`, update)).text).toContain(orderNumber);
  });

  it('protects the feed, read markers and push registration', async () => {
    const { orderNumber, token } = await readyOrder();
    const feed = async (query: string) => request(app).get(`${api}/notifications/feed?${query}`);
    const numbers = async (query: string) =>
      (await feed(query)).body.data.notifications.map((n: { orderNumber?: string }) => n.orderNumber);
    expect(await numbers(`phone=${customer.customerPhone}&orders=${orderNumber}`)).not.toContain(orderNumber);
    expect(await numbers(`orders=${orderNumber}.${token}`)).toContain(orderNumber);
    expect((await feed('role=admin')).status).toBe(401);
    expect((await feed('role=rider')).status).toBe(401);

    const target = await NotificationModel.findOne({ orderNumber, targetRole: 'CUSTOMER' });
    const read = async (body: object) => request(app).patch(`${api}/notifications/${target!._id}/read`).send(body);
    expect((await read({})).status).toBe(401);
    expect((await NotificationModel.findById(target!._id))!.readAt).toBeFalsy();
    expect((await read({ orders: [`${orderNumber}.${token}`] })).status).toBe(200);
    expect((await NotificationModel.findById(target!._id))!.readAt).toBeTruthy();

    const register = async (appRole: string, headers: Record<string, string> = {}) =>
      request(app)
        .post(`${api}/notifications/register-token`)
        .set(headers)
        .send({ token: `device-${appRole}`.padEnd(40, 'x'), appRole, phone: '9848000101', orderNumbers: [orderNumber] });
    for (const role of ['ADMIN', 'RIDER']) {
      expect((await register(role)).status).toBe(401);
      expect((await register(role, as('customer'))).status).toBe(401);
    }
    expect((await register('CUSTOMER')).status).toBe(201);
    const device = await PushDeviceModel.findOne({ token: /^device-CUSTOMER/ }).lean();
    expect(device!.phone).toBeFalsy();
    expect(device!.orderNumbers || []).toEqual([]);
  });

  it('allows media changes only to staff with permission', async () => {
    const id = '65f000000000000000000000';
    for (const who of ['customer', 'rider']) {
      expect((await request(app).post(`${api}/media/upload`).set(as(who)).send({})).status).toBe(403);
      expect((await request(app).put(`${api}/media/${id}`).set(as(who)).send({})).status).toBe(403);
      expect((await request(app).delete(`${api}/media/${id}`).set(as(who))).status).toBe(403);
    }
    expect((await request(app).post(`${api}/media/upload`).set(as('owner')).send({})).status).not.toBe(403);
  });
});
