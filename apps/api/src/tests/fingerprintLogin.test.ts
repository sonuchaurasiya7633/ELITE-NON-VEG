import crypto from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { OrderModel, PasskeyChallengeModel, PasskeyModel, UserModel } from '../database/models/index.js';
import { seedDatabase } from '../database/seed.js';
import { createFingerprintDevice } from './fingerprintDevice.js';
import { blockOutboundRequests } from './outbound.js';

const app = createApp();
const api = '/api/v1';
const website = 'http://localhost:3000';
let mongod: MongoMemoryServer;

const post = async (path: string, body: object = {}, headers: Record<string, string> = {}) =>
  request(app).post(`${api}${path}`).set({ Origin: website, ...headers }).send(body);
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const cookieOf = (res: request.Response) => String(res.headers['set-cookie']?.[0] || '').split(';')[0];

async function signUp(details: object = {}, device = createFingerprintDevice()) {
  const options = await post('/auth/passkey/signup/options', { name: 'Asha Rao', phone: '9848123456', ...details });
  expect(options.status).toBe(200);
  const res = await post('/auth/passkey/signup/verify', device.create(options.body.data.challenge));
  return { device, options: options.body.data, res };
}
const loginChallenge = async () => (await post('/auth/passkey/login/options')).body.data.challenge as string;

const order = {
  customerName: 'Asha Rao',
  customerPhone: '9848123456',
  address: 'Flat 1, Test Road',
  pincode: '500033',
  items: [{ id: 'p1', name: 'Mutton Biryani Cuts', weight: '500 g', price: 459, qty: 1 }],
};

beforeAll(async () => {
  blockOutboundRequests();
  env.storefrontUrl = website;
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabase({ reset: true, silent: true });
}, 60000);

afterAll(async () => {
  vi.unstubAllGlobals();
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('fingerprint login', () => {
  it('creates an account, signs in again with the same fingerprint, and signs out', async () => {
    const { device, options, res } = await signUp({ thisDevice: true });
    expect(options.authenticatorSelection).toMatchObject({
      userVerification: 'required',
      residentKey: 'required',
      authenticatorAttachment: 'platform',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ name: 'Asha Rao', phone: '9848123456' });
    expect(String(res.headers['set-cookie'])).toMatch(/eliteCustomerSession=.+HttpOnly; SameSite=Lax/);

    const login = await post('/auth/passkey/login/verify', device.get(await loginChallenge()));
    expect(login.status).toBe(200);
    expect(login.body.data.user.id).toBe(res.body.data.user.id);
    expect((await PasskeyModel.findOne({ userId: login.body.data.user.id }))!.counter).toBe(1);

    const Cookie = cookieOf(login);
    const restored = await post('/auth/session', {}, { Cookie });
    expect(restored.body.data.user.id).toBe(res.body.data.user.id);
    expect((await request(app).get(`${api}/orders/my`).set(bearer(restored.body.data.accessToken))).status).toBe(200);

    expect((await post('/auth/session/end', {}, { Cookie })).status).toBe(200);
    expect((await post('/auth/session', {}, { Cookie })).body.data).toBeNull();
    expect((await post('/auth/session')).body.data).toBeNull();
  });

  it('asks for a name and a valid mobile number', async () => {
    for (const bad of [{ name: 'A' }, { phone: '12345' }, { phone: { $ne: null } }]) {
      const res = await post('/auth/passkey/signup/options', { name: 'Asha Rao', phone: '9848123456', ...bad });
      expect(res.status).toBe(400);
    }
  });

  it('rejects forged, repeated, late and unverified answers', async () => {
    const { device } = await signUp();
    const verify = async (body: object, headers = {}) => (await post('/auth/passkey/login/verify', body, headers)).status;

    const otherKey = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
    expect(await verify(device.get(await loginChallenge(), { signWith: otherKey }))).toBe(401);
    expect(await verify(device.get(await loginChallenge(), { fingerprint: false }))).toBe(401);
    expect(await verify(device.get('made-up-challenge'))).toBe(400);
    expect(await verify(createFingerprintDevice().get(await loginChallenge()))).toBe(404);

    const once = device.get(await loginChallenge());
    expect(await verify(once)).toBe(200);
    expect(await verify(once)).toBe(400);

    const late = await loginChallenge();
    await PasskeyChallengeModel.updateOne({ challenge: late }, { expiresAt: new Date(Date.now() - 1000) });
    expect(await verify(device.get(late))).toBe(400);

    // A sign-up challenge cannot be used to sign in.
    const options = await post('/auth/passkey/signup/options', { name: 'Asha Rao', phone: '9848123456' });
    expect(await verify(device.get(options.body.data.challenge))).toBe(400);

    const before = await UserModel.countDocuments();
    const noFinger = createFingerprintDevice().create(options.body.data.challenge, { fingerprint: false });
    expect((await post('/auth/passkey/signup/verify', noFinger)).status).toBe(401);
    expect(await UserModel.countDocuments()).toBe(before);
  });

  it('works only on the Elite Nonveg website', async () => {
    for (const Origin of ['https://evil.example', 'https://admin.elitenonveg.com', 'http://elitenonveg.com', '']) {
      expect((await post('/auth/passkey/login/options', {}, { Origin })).status, Origin).toBe(403);
    }
    for (const Origin of ['https://elitenonveg.com', 'https://www.elitenonveg.com']) {
      const res = await post('/auth/passkey/login/options', {}, { Origin });
      expect(res.body.data.rpId).toBe('elitenonveg.com');
    }
    // A look-alike page cannot pass on an answer it collected.
    const { device } = await signUp();
    const phishing = createFingerprintDevice({ origin: 'https://evil.example' });
    expect((await post('/auth/passkey/login/verify', phishing.get(await loginChallenge()))).status).toBe(404);
    const onLive = device.get((await post('/auth/passkey/login/options', {}, { Origin: 'https://elitenonveg.com' })).body.data.challenge);
    expect((await post('/auth/passkey/login/verify', onLive, { Origin: 'https://elitenonveg.com' })).status).toBe(401);
  });

  it('works through a VS Code tunnel, which rewrites the Origin header to localhost', async () => {
    const host = 'abc123-3000.inc1.devtunnels.ms';
    const page = { website: `https://${host}` };
    const device = createFingerprintDevice({ origin: page.website, rpID: host });
    const { options, res } = await signUp(page, device);
    expect(options.rp.id).toBe(host);
    expect(res.status).toBe(201);
    const login = await post('/auth/passkey/login/options', page);
    expect((await post('/auth/passkey/login/verify', device.get(login.body.data.challenge))).status).toBe(200);

    for (const website of ['https://evil.example', 'https://devtunnels.ms.evil.example', `http://${host}`]) {
      expect((await post('/auth/passkey/login/options', { website })).status, website).toBe(403);
    }
    env.isProd = true;
    expect((await post('/auth/passkey/login/options', page)).status).toBe(403);
    env.isProd = false;
  });

  it('keeps a blocked customer out, also with an open session', async () => {
    const { device, res } = await signUp();
    await UserModel.updateOne({ _id: res.body.data.user.id }, { isBlocked: true });
    expect((await post('/auth/passkey/login/verify', device.get(await loginChallenge()))).status).toBe(403);
    expect((await post('/auth/session', {}, { Cookie: cookieOf(res) })).body.data).toBeNull();
    expect((await post('/orders/storefront-sync', { ...order, paymentMethod: 'COD' }, bearer(res.body.data.accessToken))).status).toBe(401);
  });

  it("never opens another customer's account or orders through their mobile number", async () => {
    const ravi = (await UserModel.findOne({ phone: '9000000001' }))!;
    expect(await OrderModel.countDocuments({ customerPhone: ravi.phone })).toBeGreaterThan(0);

    const { res } = await signUp({ name: 'Somebody Else', phone: ravi.phone });
    expect(res.status).toBe(201);
    expect(res.body.data.user.id).not.toBe(String(ravi._id));
    const mine = await request(app).get(`${api}/orders/my`).set(bearer(res.body.data.accessToken));
    expect(mine.body.data).toEqual([]);

    const saved = await request(app)
      .patch(`${api}/auth/profile`)
      .set(bearer(res.body.data.accessToken))
      .send({ name: 'New Name', contactPhone: '9848000111', phone: ravi.phone, roleCode: 'OWNER' });
    expect(saved.body.data).toMatchObject({ name: 'New Name', contactPhone: '9848000111', roleCode: 'CUSTOMER' });
    expect(saved.body.data.phone).toBeUndefined();
  });
});

describe('orders need a login', () => {
  it('refuses every website order without one', async () => {
    const before = await OrderModel.countDocuments();
    for (const headers of [{}, bearer('made-up')] as Record<string, string>[]) {
      expect((await post('/orders/storefront-sync', { ...order, paymentMethod: 'COD' }, headers)).status).toBe(401);
      expect((await post('/payments/razorpay/create-order', order, headers)).status).toBe(401);
      expect((await post('/checkout/place-order', order, headers)).status).toBe(401);
    }
    expect(await OrderModel.countDocuments()).toBe(before);
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it('books cash and online orders for a signed-in customer, and shows them only to that customer', async () => {
    const asha = bearer((await signUp()).res.body.data.accessToken);
    const other = bearer((await signUp()).res.body.data.accessToken);

    const cash = await post('/orders/storefront-sync', { ...order, paymentMethod: 'COD', total: 488 }, asha);
    expect(cash.status).toBe(201);
    const online = await post('/payments/razorpay/create-order', { ...order, total: 488 }, asha);
    expect(online.status).toBe(201);
    expect(online.body.data.amountPaise).toBe(48800);

    const { orderNumber } = online.body.data;
    expect((await post('/payments/razorpay/create-order', { orderNumber }, other)).status).toBe(404);

    const list = async (who: Record<string, string>) => (await request(app).get(`${api}/orders/my`).set(who)).body.data;
    const mine = await list(asha);
    expect(mine.map((o: { orderNumber: string }) => o.orderNumber).sort()).toEqual([cash.body.data.orderNumber, orderNumber].sort());
    expect(mine.find((o: { orderNumber: string }) => o.orderNumber === cash.body.data.orderNumber).orderToken).toBe(cash.body.data.orderToken);
    expect(await list(other)).toEqual([]);
  });

  it('shows the mobile number and order count of a fingerprint customer to the admin', async () => {
    const { res } = await signUp({ name: 'Crm Check', phone: '9848555666' });
    await post('/orders/storefront-sync', { ...order, paymentMethod: 'COD' }, bearer(res.body.data.accessToken));
    const login = await request(app).post(`${api}/auth/admin/login`).send({ email: 'owner@elitenonveg.com', password: 'Owner@123' });
    const crm = await request(app).get(`${api}/customers?q=9848555666`).set(bearer(login.body.data.accessToken));
    expect(crm.body.data).toHaveLength(1);
    expect(crm.body.data[0]).toMatchObject({ name: 'Crm Check', phone: '9848555666', orderCount: 1 });
  });
});
