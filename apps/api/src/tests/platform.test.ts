import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { seedDatabase } from '../database/seed.js';
import { blockOutboundRequests } from './outbound.js';

let mongod: MongoMemoryServer;
const app = createApp();
let ownerToken = '';
let opsToken = '';
let customerToken = '';

beforeAll(async () => {
  blockOutboundRequests();
  env.otpDevEcho = true;
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabase({ reset: true, silent: true });
}, 30000);

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('Elite Nonveg Full-Stack API Integration & Edge Cases', () => {
  it('GET /health and /api/docs return healthy OpenAPI responses', async () => {
    const h = await request(app).get('/health');
    expect(h.status).toBe(200);
    expect(h.body.success).toBe(true);

    const docs = await request(app).get('/api/docs');
    expect(docs.status).toBe(200);
    expect(docs.body.openapi).toBe('3.0.3');
  });

  it('Authenticates Owner, Operations staff, and Customer via OTP & enforces RBAC', async () => {
    const ownerRes = await request(app).post('/api/v1/auth/admin/login').send({
      email: 'owner@elitenonveg.com',
      password: 'Owner@123',
    });
    expect(ownerRes.status).toBe(200);
    ownerToken = ownerRes.body.data.accessToken;

    const opsRes = await request(app).post('/api/v1/auth/admin/login').send({
      email: 'ops@elitenonveg.com',
      password: 'Ops@123',
    });
    expect(opsRes.status).toBe(200);
    opsToken = opsRes.body.data.accessToken;

    // Customer OTP flow
    const otpReq = await request(app).post('/api/v1/auth/otp/request').send({ phone: '9848999888', channel: 'SMS' });
    expect(otpReq.status).toBe(200);
    const otpVer = await request(app).post('/api/v1/auth/otp/verify').send({ identifier: '9848999888', code: otpReq.body.data.devOtpHint, name: 'Test Buyer' });
    expect(otpVer.status).toBe(200);
    customerToken = otpVer.body.data.accessToken;

    // RBAC: Customer & Operations staff must be blocked from Owner-only settings
    const custBlocked = await request(app).get('/api/v1/settings').set('Authorization', `Bearer ${customerToken}`);
    expect(custBlocked.status).toBe(403);

    const opsBlocked = await request(app).get('/api/v1/admin/staff').set('Authorization', `Bearer ${opsToken}`);
    expect(opsBlocked.status).toBe(403);

    const ownerAllowed = await request(app).get('/api/v1/admin/staff').set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerAllowed.status).toBe(200);
  });

  it('Supports smart search with synonyms (vanjaram -> Seer Fish)', async () => {
    const res = await request(app).get('/api/v1/products?q=vanjaram');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0].slug).toContain('seer-fish-vanjaram');
  });

  it('Handles Cart, Cutting Charges, Coupon validation, Invalid Pincode, Atomic Checkout & Idempotency', async () => {
    const sessionHeader = 'test_session_001';
    const prodRes = await request(app).get('/api/v1/products/chicken-biryani-cuts');
    const product = prodRes.body.data.product;
    const variantSku = product.variants[0].sku;

    const addRes = await request(app)
      .post('/api/v1/cart/items')
      .set('X-Cart-Session', sessionHeader)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: product._id, variantSku, cuttingStyleId: 'Skinless', quantity: 3 });
    expect(addRes.status).toBe(200);
    expect(addRes.body.data.cuttingTotalPaise).toBe(3000); // 3 x ₹10

    const badCoupon = await request(app)
      .post('/api/v1/cart/coupon')
      .set('X-Cart-Session', sessionHeader)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ code: 'FAKECODE' });
    expect(badCoupon.status).toBe(400);

    const goodCoupon = await request(app)
      .post('/api/v1/cart/coupon')
      .set('X-Cart-Session', sessionHeader)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ code: 'ELITE50' });
    expect(goodCoupon.status).toBe(200);
    expect(goodCoupon.body.data.discountPaise).toBe(5000);

    const slotsRes = await request(app).get('/api/v1/delivery/slots');
    const slotId = slotsRes.body.data[0]._id;

    // Invalid pincode rejected
    const badPinRes = await request(app)
      .post('/api/v1/checkout/place-order')
      .set('X-Cart-Session', sessionHeader)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        customerName: 'Test Buyer',
        customerPhone: '9848999888',
        address: { recipientName: 'Test Buyer', phone: '9848999888', line1: 'Road 1', city: 'Unknown', pincode: '999999' },
        deliveryDate: new Date().toISOString().slice(0, 10),
        deliverySlotId: slotId,
        paymentMethod: 'COD',
      });
    expect(badPinRes.status).toBe(400);

    // Valid checkout with idempotency key
    const idemKey = 'idem_test_order_001';
    const orderPayload = {
      customerName: 'Test Buyer',
      customerPhone: '9848999888',
      address: { recipientName: 'Test Buyer', phone: '9848999888', line1: 'Plot 12, Madhapur', city: 'Hyderabad', pincode: '500081' },
      deliveryDate: new Date().toISOString().slice(0, 10),
      deliverySlotId: slotId,
      paymentMethod: 'COD',
      idempotencyKey: idemKey,
    };

    const placeRes = await request(app).post('/api/v1/checkout/place-order').set('X-Cart-Session', sessionHeader)
      .set('Authorization', `Bearer ${customerToken}`).send(orderPayload);
    expect(placeRes.status).toBe(201);
    const createdOrder = placeRes.body.data.order;
    expect(createdOrder.orderNumber).toMatch(/^EN/);

    // Duplicate idempotent request returns existing order without double-creating
    const dupRes = await request(app).post('/api/v1/checkout/place-order').set('X-Cart-Session', sessionHeader)
      .set('Authorization', `Bearer ${customerToken}`).send(orderPayload);
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.order.orderNumber).toBe(createdOrder.orderNumber);

    // State-machine transition validation: NEW -> DELIVERED directly must fail
    const badJump = await request(app)
      .patch(`/api/v1/orders/${createdOrder._id}/status`)
      .set('Authorization', `Bearer ${opsToken}`)
      .send({ status: 'DELIVERED' });
    expect(badJump.status).toBe(400);

    // Valid transition NEW -> ACCEPTED succeeds
    const validStep = await request(app)
      .patch(`/api/v1/orders/${createdOrder._id}/status`)
      .set('Authorization', `Bearer ${opsToken}`)
      .send({ status: 'ACCEPTED' });
    expect(validStep.status).toBe(200);
    expect(validStep.body.data.status).toBe('ACCEPTED');
  });

  it('Verifies Razorpay HMAC signatures and rejects forged signatures', async () => {
    const sessionHeader = 'test_session_rzp';
    const prodRes = await request(app).get('/api/v1/products/chicken-biryani-cuts');
    const product = prodRes.body.data.product;
    await request(app)
      .post('/api/v1/cart/items')
      .set('X-Cart-Session', sessionHeader)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: product._id, variantSku: product.variants[0].sku, quantity: 2 });

    const slotsRes = await request(app).get('/api/v1/delivery/slots');
    const orderRes = await request(app)
      .post('/api/v1/checkout/place-order')
      .set('X-Cart-Session', sessionHeader)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        customerName: 'Online Payer',
        customerPhone: '9848777666',
        address: { recipientName: 'Online Payer', phone: '9848777666', line1: 'Banjara Hills', city: 'Hyderabad', pincode: '500034' },
        deliveryDate: new Date().toISOString().slice(0, 10),
        deliverySlotId: slotsRes.body.data[0]._id,
        paymentMethod: 'RAZORPAY',
      });
    expect(orderRes.status).toBe(201);
    const providerOrderId = orderRes.body.data.paymentOrder.providerOrderId;
    const providerPaymentId = 'pay_test_123456';

    // Forged signature rejected
    const badSig = await request(app).post('/api/v1/payments/razorpay/verify').send({
      razorpay_order_id: providerOrderId,
      razorpay_payment_id: providerPaymentId,
      razorpay_signature: 'forged_sig',
    });
    expect(badSig.status).toBe(400);

    // Valid HMAC signature accepted
    const validSig = crypto.createHmac('sha256', env.razorpayKeySecret).update(`${providerOrderId}|${providerPaymentId}`).digest('hex');
    const okSig = await request(app).post('/api/v1/payments/razorpay/verify').send({
      razorpay_order_id: providerOrderId,
      razorpay_payment_id: providerPaymentId,
      razorpay_signature: validSig,
    });
    expect(okSig.status).toBe(200);
    expect(okSig.body.data.order.paymentStatus).toBe('PAID');
  });

  it('Handles Rider Join Us onboarding, CMS bootstrap, SEO sitemap, and Dashboard analytics', async () => {
    const appRes = await request(app).post('/api/v1/riders/apply').send({
      fullName: 'Suresh Rider',
      phone: '9848555444',
      city: 'Hyderabad',
      pincode: '500081',
      address: 'Madhapur Main Rd',
      vehicleType: 'BIKE',
      hasOwnBike: true,
      vehicleNumber: 'TS07AB9999',
      drivingLicenceNumber: 'TS0720220099999',
    });
    expect(appRes.status).toBe(201);

    const cmsRes = await request(app).get('/api/v1/cms/bootstrap');
    expect(cmsRes.status).toBe(200);
    expect(cmsRes.body.data.categories.length).toBeGreaterThanOrEqual(10);

    const sitemapRes = await request(app).get('/api/v1/seo/sitemap.xml');
    expect(sitemapRes.status).toBe(200);
    expect(sitemapRes.text).toContain('<urlset');

    const dashRes = await request(app).get('/api/v1/analytics/dashboard').set('Authorization', `Bearer ${ownerToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.kpis.totalOrders).toBeGreaterThan(0);
  });
});
