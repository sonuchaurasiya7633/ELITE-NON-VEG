import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { importWebsiteCatalog } from '../database/importWebsiteCatalog.js';
import {
  CategoryModel,
  CouponModel,
  CuttingStyleModel,
  DeliveryZoneModel,
  OrderModel,
  ProductModel,
  SystemSettingModel,
  UserModel,
} from '../database/models/index.js';
import { seedDatabase } from '../database/seed.js';
import { WEBSITE_PRODUCTS, WEBSITE_ZONES } from '../database/websiteCatalogData.js';
import { signAccessToken } from '../middlewares/auth.js';
import { loadStorefrontCatalog, type StorefrontCatalog } from '../modules/catalog/storefrontCatalog.js';
import { priceStorefrontCart } from '../modules/commerce/storefrontPricing.js';
import { blockOutboundRequests } from './outbound.js';

const storefront = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../storefront');
const app = createApp();
const api = '/api/v1';
const buyer = { customerName: 'Test Buyer', customerPhone: '9848111222', address: 'Flat 1, Test Road', pincode: '500033' };

let mongod: MongoMemoryServer;
let catalog: StorefrontCatalog;
let owner: { Authorization: string };
let staff: { Authorization: string };
let shopper: { Authorization: string };

const quote = (items: unknown[], extra: Record<string, unknown> = {}) =>
  priceStorefrontCart(catalog, { items, pincode: '500033', ...extra });
const cod = async (body: Record<string, unknown>) =>
  request(app).post(`${api}/orders/storefront-sync`).set(shopper).send({ ...buyer, paymentMethod: 'COD', ...body });
const site = async () => (await request(app).get(`${api}/storefront/catalog`)).body.data as StorefrontCatalog;
const productOf = (from: StorefrontCatalog, id: string) => from.products.find((p) => p.id === id)!;

async function login(email: string, password: string) {
  const res = await request(app).post(`${api}/auth/admin/login`).send({ email, password });
  return { Authorization: `Bearer ${res.body.data.accessToken}` };
}

beforeAll(async () => {
  blockOutboundRequests();
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabase({ reset: true, silent: true });
  catalog = await loadStorefrontCatalog();
  owner = await login('owner@elitenonveg.com', 'Owner@123');
  staff = await login('ops@elitenonveg.com', 'Ops@123');
  const customer = await UserModel.findOne({ roleCode: 'CUSTOMER' });
  shopper = { Authorization: `Bearer ${signAccessToken({ sub: String(customer!._id), roleCode: 'CUSTOMER' })}` };
}, 60000);

afterAll(async () => {
  vi.unstubAllGlobals();
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('website catalog', () => {
  it('has the website products and the admin products, with the prices the owner chose', () => {
    expect(catalog.products.length).toBe(114 + WEBSITE_PRODUCTS.length - 2);
    const price = (id: string) => productOf(catalog, id).price;
    expect(price('p1')).toBe(459);
    expect(price('p13')).toBe(139);
    expect(price('chicken-biryani-cuts')).toBe(149);
    expect(price('katla-fish-curry-cut')).toBe(189);
    expect(price('coastal-vanjaram-fish-pickle')).toBe(458);
    expect(productOf(catalog, 'p3').inStock).toBe(false);
    expect(productOf(catalog, 'p13').packs.map((p) => [p.label, p.price])).toEqual([
      ['250 g', 76], ['500 g', 139], ['1 kg', 267], ['2 kg (Family)', 521],
    ]);
    const cuts = Object.fromEntries(productOf(catalog, 'p1').cuts.map((c) => [c.label, c.surcharge]));
    expect(cuts).toEqual({ 'Curry Cut': 0, 'Biryani Cut': 10, 'One-Third Cuts': 20, Boneless: 50 });
    expect(new Set(catalog.products.map((p) => p.id)).size).toBe(catalog.products.length);
  });

  it('delivers to every website PIN code once, with the admin fee where the admin has that PIN', () => {
    const pins = catalog.zones.flatMap((z) => z.pincodes);
    expect(new Set(pins).size).toBe(pins.length);
    expect([...pins].sort()).toEqual(WEBSITE_ZONES.flatMap((z) => z.pincodes).sort());
    const zone = (pin: string) => catalog.zones.find((z) => z.pincodes.includes(pin))!;
    expect(zone('500072')).toMatchObject({ deliveryFee: 39, minOrder: 199, freeAbove: 599 });
    expect(zone('500016')).toMatchObject({ deliveryFee: 29, minOrder: 199, freeAbove: 499 });
  });

  it('does not leak cost prices, notes or exact stock', async () => {
    const res = await request(app).get(`${api}/storefront/catalog`);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/cost|internalNotes|supplier|reservedQty|usedCount/i);
  });

  it('can sell everything it lists at the price it lists', () => {
    for (const product of catalog.products) {
      for (const pack of product.packs) {
        for (const cut of [null, ...product.cuts]) {
          const item = { id: product.id, name: product.name, weight: pack.label, cut: cut?.label, qty: 3 };
          if (pack.available === 0 && product.fulfilmentType !== 'seafood_prebook') continue;
          expect(quote([item, { id: 'p1', qty: 1 }]).lines[0], `${product.name} ${pack.label} ${cut?.label}`).toMatchObject({
            productId: product.productId,
            unitPricePaise: (pack.price + (cut?.surcharge || 0)) * 100,
          });
        }
      }
    }
  });

  it('knows every product on the homepage', () => {
    const html = fs.readFileSync(path.join(storefront, 'public/legacy-home-body.html'), 'utf8');
    const ids = [...html.matchAll(/data-product-id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(30);
    for (const id of ids) expect(productOf(catalog, id), id).toBeTruthy();
  });

  it('still understands the names in carts saved before the change', () => {
    const name = (wanted: string) => quote([{ id: 'item-1', name: wanted, qty: 3 }]).lines[0].name;
    expect(name('Mutton Biryani Cuts (500 g)')).toBe('Mutton Biryani Cuts');
    expect(name('Fresh Prawns')).toBe('White Tiger Prawns (Cleaned)');
    expect(quote([{ id: 'p1', weight: '500g', cut: 'Standard cut', qty: 1 }]).subtotalPaise).toBe(45900);
  });
});

describe('priceStorefrontCart', () => {
  it('ignores the price the browser sends', () => {
    for (const price of [1, 0, -5, 450, '459', undefined]) {
      expect(quote([{ id: 'p1', name: 'Mutton Biryani Cuts', weight: '500g', price, cutSurcharge: -400, qty: 1 }]).subtotalPaise).toBe(45900);
    }
  });

  it('rejects unknown items, packs, cuts, quantities, areas and missing stock', () => {
    const item = { id: 'p1', name: 'Mutton Biryani Cuts', weight: '500g', qty: 1 };
    expect(() => quote([])).toThrow(/empty/);
    expect(() => quote([{ name: 'Gold Bar', price: 1, qty: 1 }])).toThrow(/no longer available/);
    expect(() => quote([{ ...item, weight: '50 kg' }])).toThrow(/Pack size/);
    expect(() => quote([{ ...item, cut: 'Free Cut' }])).toThrow(/Cutting style/);
    for (const qty of [0, -1, 1.5, 'abc', 1e6]) expect(() => quote([{ ...item, qty }])).toThrow(/quantity/);
    expect(() => quote([item], { pincode: '110001' })).toThrow(/PIN code/);
    expect(() => quote([{ id: 'p12', name: 'Eggs', qty: 1 }])).toThrow(/Minimum order/);
    // The same pack in two lines (two cuts) shares one stock.
    expect(() => quote([{ ...item, qty: 20 }, { ...item, cut: 'Boneless', qty: 6 }])).toThrow(/Only 25 packs/);
    // Seafood without stock is accepted and held by the seafood policy.
    expect(quote([{ id: 'p3', qty: 1 }]).subtotalPaise).toBe(79000);
  });

  it('applies percentage, fixed and free-delivery coupons, and drops one below its minimum', () => {
    const breast = (qty: number, coupon: string) => quote([{ id: 'p2', qty }], { coupon });
    expect(breast(1, 'SEAFOOD15')).toMatchObject({ couponCode: null, discountPaise: 0, deliveryFeePaise: 2900, totalPaise: 25800 });
    expect(breast(1, 'new20')).toMatchObject({ couponCode: 'NEW20', discountPaise: 4600 });
    expect(breast(10, 'NEW20').discountPaise).toBe(20000);
    expect(breast(2, 'ELITE50')).toMatchObject({ discountPaise: 5000, deliveryFeePaise: 2900, totalPaise: 43700 });
    expect(breast(2, 'FREEDEL').totalPaise).toBe(45800);
  });
});

describe('a change in the admin panel', () => {
  const save = async (who: object, id: string, change: (variants: any[]) => void) => {
    const { productId } = productOf(await site(), id);
    const { product } = (await request(app).get(`${api}/products/${productId}`)).body.data;
    change(product.variants);
    return request(app).put(`${api}/products/${productId}`).set(who).send({ variants: product.variants });
  };

  it('changes the website price and the charged total', async () => {
    const items = [{ id: 'p1', name: 'Mutton Biryani Cuts', weight: '500 g', price: 459, qty: 1 }];
    expect((await cod({ items, total: 488 })).status).toBe(201);

    expect((await save(owner, 'p1', (v) => { v[0].sellingPricePaise = 49900; })).status).toBe(200);
    expect(productOf(await site(), 'p1').price).toBe(499);

    // A browser that still shows the old total is told the new price and nothing is ordered.
    const stale = await cod({ items, total: 488 });
    expect(stale.status).toBe(409);
    expect(stale.body.data.quote).toMatchObject({ subtotal: 499, deliveryFee: 0, total: 499 });

    const fresh = await cod({ items, total: 499 });
    expect(fresh.status).toBe(201);
    const saved = await OrderModel.findOne({ orderNumber: fresh.body.data.orderNumber }).lean();
    expect(saved).toMatchObject({ subtotalPaise: 49900, totalPaise: 49900 });
    expect(String(saved!.items[0].productId)).toBe(productOf(await site(), 'p1').productId);

    const online = await request(app).post(`${api}/payments/razorpay/create-order`).set(shopper).send({ ...buyer, items, total: 499 });
    expect(online.body.data.amountPaise).toBe(49900);
  });

  it('asks for approval when staff change the price of any pack by more than 20%', async () => {
    const before = productOf(await site(), 'p7').packs;
    const res = await save(staff, 'p7', (v) => { v.find((x) => x.weightGrams === 1000).sellingPricePaise = 10000; });
    expect(res.status).toBe(202);
    // Renaming the SKU in the same save does not get around the approval.
    const renamed = await save(staff, 'p7', (v) => {
      Object.assign(v.find((x) => x.weightGrams === 1000), { sku: 'RENAMED', sellingPricePaise: 10000 });
    });
    expect(renamed.status).toBe(202);
    expect(productOf(await site(), 'p7').packs).toEqual(before);
  });

  it('hides a sold-out pack, a paused coupon, a closed zone and a deleted product', async () => {
    await save(owner, 'p8', (v) => v.forEach((x) => { x.stockQty = 0; }));
    expect(productOf(await site(), 'p8').inStock).toBe(false);
    expect((await cod({ items: [{ id: 'p8', qty: 1 }] })).body.message).toMatch(/out of stock/);

    const coupon = await CouponModel.findOne({ code: 'ELITE20' });
    await request(app).patch(`${api}/marketing/coupons/${coupon!._id}`).set(owner).send({ isActive: false });
    expect((await site()).coupons.map((c) => c.code)).not.toContain('ELITE20');

    const zone = (await site()).zones.find((z) => z.pincodes.includes('500002'))!;
    await request(app).patch(`${api}/delivery/zones/${zone.id}`).set(owner).send({ isActive: false });
    expect((await cod({ items: [{ id: 'p1', qty: 1 }], pincode: '500002' })).body.message).toMatch(/PIN code/);

    await request(app).delete(`${api}/products/${productOf(await site(), 'p9').productId}`).set(owner);
    expect(productOf(await site(), 'p9')).toBeUndefined();
    expect((await cod({ items: [{ id: 'p9', name: 'Mud Crabs (Whole Cleaned)', qty: 1 }] })).body.message).toMatch(/no longer available/);
  });

  it('stops a coupon at its usage limit', async () => {
    await CouponModel.create({ code: 'ONCE', title: 'Once', discountType: 'FIXED', discountValue: 10, usageLimit: 1 });
    const order = { items: [{ id: 'p2', qty: 1 }], coupon: 'ONCE' };
    expect((await cod(order)).body.data.quote).toMatchObject({ couponCode: 'ONCE', discount: 10 });
    expect((await cod(order)).body.data.quote).toMatchObject({ couponCode: null, discount: 0 });
  });
});

describe('importWebsiteCatalog', () => {
  const models = [CategoryModel, CuttingStyleModel, ProductModel, CouponModel, DeliveryZoneModel, SystemSettingModel];
  const snapshot = async () =>
    JSON.stringify(await Promise.all(models.map((model) => (model as typeof ProductModel).find().sort({ _id: 1 }).lean())));

  it('previews without writing, adds once, and changes no price except Black Pomfret', async () => {
    // The admin catalog as it is before the import.
    const ids = WEBSITE_PRODUCTS.map((p) => p.legacyId).filter((id) => id !== 'p2' && id !== 'p13');
    await ProductModel.deleteMany({ 'storefront.legacyId': { $in: ids } });
    await ProductModel.updateMany({}, { $unset: { storefront: 1 } });
    await SystemSettingModel.deleteMany({ key: 'website_catalog_imported_at' });
    await ProductModel.updateOne({ name: 'Chicken Boneless Breast' }, { $set: { 'variants.0.sellingPricePaise': 24500 } });
    await ProductModel.updateOne(
      { name: 'Black Pomfret (Halwa) Steaks' },
      { $set: { 'variants.0.sellingPricePaise': 47900, 'variants.0.mrpPaise': 54900, 'variants.1.sellingPricePaise': 91968 } }
    );

    const before = await snapshot();
    const preview = await importWebsiteCatalog();
    expect(preview.report.length).toBeGreaterThan(24);
    expect(await snapshot()).toBe(before);

    const applied = await importWebsiteCatalog({ apply: true });
    expect(applied.report).toEqual(preview.report);
    expect(productOf(await site(), 'p2').price).toBe(245);

    expect(preview.report).toContain('~ PRICE     Black Pomfret (Halwa) Steaks: 500 g ₹479 -> ₹680, 1 kg ₹919.68 -> ₹1306');
    const pomfrets = (await site()).products.filter((p) => p.name.startsWith('Black Pomfret'));
    expect(pomfrets.map((p) => p.packs.find((pack) => pack.label === '500 g')!.price)).toEqual([680, 680, 680]);

    const after = await snapshot();
    expect((await importWebsiteCatalog({ apply: true })).alreadyImported).toBe(true);
    expect(await snapshot()).toBe(after);
  });
});
