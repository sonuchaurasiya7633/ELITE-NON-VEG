import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import {
  BlogPostModel,
  CategoryModel,
  CmsPageModel,
  OrderModel,
  ProductModel,
  ReviewModel,
  UserModel,
} from '../database/models/index.js';
import { seedDatabase } from '../database/seed.js';
import { blockOutboundRequests } from './outbound.js';

let mongod: MongoMemoryServer;
const app = createApp();
let owner = '';
let ops = '';
let customer = '';

const api = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, token = owner) =>
  request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
const seoPage = async (path: string) => (await request(app).get('/api/v1/seo/page').query({ path })).body.data;

async function staffToken(email: string, password: string) {
  const res = await request(app).post('/api/v1/auth/admin/login').send({ email, password });
  return res.body.data.accessToken as string;
}

beforeAll(async () => {
  blockOutboundRequests();
  env.otpDevEcho = true;
  env.openaiApiKey = '';
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabase({ reset: true, silent: true });
  owner = await staffToken('owner@elitenonveg.com', 'Owner@123');
  ops = await staffToken('ops@elitenonveg.com', 'Ops@123');
  const otp = await request(app).post('/api/v1/auth/otp/request').send({ phone: '9848111222', channel: 'SMS' });
  const login = await request(app)
    .post('/api/v1/auth/otp/verify')
    .send({ identifier: '9848111222', code: otp.body.data.devOtpHint, name: 'Asha Rao' });
  customer = login.body.data.accessToken;
}, 60000);

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('Product photos', () => {
  it('saves several photos and the one for the bottom of the product page together', async () => {
    const category = await CategoryModel.findOne({ slug: 'chicken' }).lean();
    const body = {
      name: 'Photo Test Chicken',
      sku: 'PHOTO-1',
      categoryId: String(category!._id),
      primaryImage: { url: '/uploads/a.jpg' },
      gallery: [{ url: '/uploads/b.jpg' }, { url: '/uploads/c.jpg' }],
      detailPhoto: '/uploads/c.jpg',
      variants: [{ sku: 'PHOTO-1', label: '500g', weightGrams: 500, mrpPaise: 20000, sellingPricePaise: 18000, stockQty: 5 }],
    };
    const created = await api('post', '/products').send(body);
    expect(created.status).toBe(201);
    const onWebsite = async () =>
      (await request(app).get('/api/v1/storefront/catalog')).body.data.products.find((p: { name: string }) => p.name === 'Photo Test Chicken');
    expect(await onWebsite()).toMatchObject({ img: '/uploads/a.jpg', gallery: ['/uploads/b.jpg', '/uploads/c.jpg'], detailPhoto: '/uploads/c.jpg' });
    await api('put', `/products/${created.body.data._id}`).send({ detailPhoto: '' });
    expect((await onWebsite()).detailPhoto).toBe('');
  });
});

describe('Website CMS', () => {
  it('keeps the CMS for staff with the right permission', async () => {
    expect((await api('get', '/cms/sections', customer)).status).toBe(403);
    expect((await api('put', '/cms/site-info', ops).send({ name: 'Other shop' })).status).toBe(403);
    expect((await request(app).get('/api/v1/cms/subscribers')).status).toBe(401);
  });

  it('shows business details on the website as soon as they are saved, and refuses dangerous links', async () => {
    const bad = await api('put', '/cms/site-info').send({ name: 'Elite', instagram: 'javascript:alert(1)' });
    expect(bad.status).toBe(400);
    const saved = await api('put', '/cms/site-info').send({ name: 'Elite Fresh', phone: '+91 90000 11111', announcementOn: true, announcementText: 'Open today' });
    expect(saved.status).toBe(200);
    const { site } = (await request(app).get('/api/v1/cms/bootstrap')).body.data;
    expect(site).toMatchObject({ name: 'Elite Fresh', phone: '+91 90000 11111', announcementText: 'Open today' });
  });

  it('edits the cards of a built-in section, undoes it, and refuses to delete the section', async () => {
    const find = async () => (await api('get', '/cms/sections')).body.data.find((s: { key: string }) => s.key === 'trust_ribbon');
    const before = await find();
    expect(before.config.items).toHaveLength(4);

    const items = [{ title: 'Only one card', subtitle: 'Edited' }];
    const put = await api('put', `/cms/sections/${before._id}`).send({ title: 'New title', config: { itemsLive: true, items } });
    expect(put.status).toBe(200);
    const live = (await request(app).get('/api/v1/cms/bootstrap')).body.data.sectionsByKey.trust_ribbon;
    expect(live.title).toBe('New title');
    expect(live.config.items).toEqual(items);

    expect((await api('post', `/cms/sections/${before._id}/undo`)).status).toBe(200);
    expect((await find()).title).toBe(before.title);
    expect((await find()).config.items).toHaveLength(4);

    expect((await api('delete', `/cms/sections/${before._id}`)).status).toBe(400);
    const script = await api('put', `/cms/sections/${before._id}`).send({ ctaUrl: 'javascript:alert(1)' });
    expect(script.status).toBe(400);
  });

  it('adds a page with its own address, moves it with a redirect, and deletes it', async () => {
    expect((await api('post', '/cms/pages').send({ title: 'Cart copy', routePath: '/cart' })).status).toBe(409);
    expect((await api('post', '/cms/pages').send({ title: 'About again', routePath: '/about' })).status).toBe(409);

    const created = await api('post', '/cms/pages').send({ title: 'Diwali Offers', routePath: '/diwali', content: 'Special packs for Diwali week.' });
    expect(created.status).toBe(201);
    expect(await seoPage('/diwali')).toMatchObject({ status: 'ok', heading: 'Diwali Offers', paragraphs: ['Special packs for Diwali week.'] });

    const id = created.body.data._id;
    expect((await api('put', `/cms/pages/${id}`).send({ routePath: '/diwali-2026' })).status).toBe(200);
    expect(await seoPage('/diwali')).toMatchObject({ status: 'redirect', redirectTo: '/diwali-2026', permanent: true });

    expect((await api('put', `/cms/pages/${id}`).send({ isPublished: false })).status).toBe(200);
    expect((await seoPage('/diwali-2026')).status).toBe('not_found');
    expect((await api('delete', `/cms/pages/${id}`)).status).toBe(200);

    const about = await CmsPageModel.findOne({ slug: 'about' }).lean();
    expect((await api('delete', `/cms/pages/${about!._id}`)).status).toBe(400);
  });

  it('saves subcategories, and does not delete a category that is in use', async () => {
    const chicken = await CategoryModel.findOne({ slug: 'chicken' }).lean();
    const sub = await api('post', '/categories').send({ name: 'Grill Cuts', parentId: String(chicken!._id) });
    expect(sub.status).toBe(201);
    const product = await ProductModel.findOne({ categoryId: chicken!._id, status: 'ACTIVE' }).lean();
    await api('put', `/products/${product!._id}`).send({ subcategoryId: sub.body.data._id });

    const page = await seoPage('/shop/grill-cuts');
    expect(page.status).toBe('ok');
    expect(page.links.map((l: { label: string }) => l.label)).toContain(product!.name);

    expect((await api('delete', `/categories/${sub.body.data._id}`)).status).toBe(409);
    expect((await api('delete', `/categories/${chicken!._id}`)).status).toBe(409);
    const nested = await api('post', '/categories').send({ name: 'Too deep', parentId: sub.body.data._id });
    expect(nested.status).toBe(400);
  });
});

describe('Blog', () => {
  it('shows drafts to staff only and keeps the photo and older versions', async () => {
    const created = await api('post', '/blogs').send({ title: 'Best fish for frying', content: 'First text', featuredImage: { url: '/uploads/a.jpg' }, status: 'DRAFT' });
    expect(created.status).toBe(201);
    expect(created.body.data.featuredImage).toBe('/uploads/a.jpg');
    const titles = async (req: request.Test) => (await req).body.data.map((p: { title: string }) => p.title);
    expect(await titles(request(app).get('/api/v1/blogs?includeAll=true'))).not.toContain('Best fish for frying');
    expect(await titles(api('get', '/blogs?includeAll=true', customer))).not.toContain('Best fish for frying');
    expect(await titles(api('get', '/blogs?includeAll=true'))).toContain('Best fish for frying');
    expect((await request(app).get('/api/v1/blogs/best-fish-for-frying')).status).toBe(404);

    const id = created.body.data._id;
    await api('patch', `/blogs/${id}`).send({ status: 'PUBLISHED', content: 'Second text', slug: 'fish-for-frying' });
    expect((await request(app).get('/api/v1/blogs/fish-for-frying')).body.data.content).toBe('Second text');
    expect(await seoPage('/blog/best-fish-for-frying')).toMatchObject({ status: 'redirect', redirectTo: '/blog/fish-for-frying' });
    expect((await BlogPostModel.findById(id).lean())!.revisions[0].content).toBe('First text');
  });

  it('publishes a scheduled article only when its time has come', async () => {
    const later = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const post = await api('post', '/blogs').send({ title: 'Later article', content: 'Text' });
    const id = post.body.data._id;
    expect((await api('patch', `/blogs/${id}`).send({ status: 'SCHEDULED' })).status).toBe(400);
    expect((await api('patch', `/blogs/${id}`).send({ status: 'SCHEDULED', scheduledAt: later })).status).toBe(200);
    expect((await seoPage('/blog/later-article')).status).toBe('not_found');
    await BlogPostModel.updateOne({ _id: id }, { scheduledAt: new Date(Date.now() - 1000) });
    expect((await seoPage('/blog/later-article')).status).toBe('ok');
  });
});

describe('SEO and AEO engine', () => {
  it('describes a product with live prices and structured data', async () => {
    const product = await ProductModel.findOne({ status: 'ACTIVE' }).sort({ createdAt: 1 });
    product!.variants[0].sellingPricePaise = 77700;
    product!.variants[0].discountPricePaise = undefined;
    product!.variants[0].mrpPaise = 90000;
    await product!.save();

    const page = await seoPage(`/product/${product!.slug}`);
    expect(page.status).toBe('ok');
    expect(page.canonical).toBe(`${env.storefrontUrl}/product/${product!.slug}`);
    expect(page.answer).toContain('₹777');
    const graph = page.jsonLd['@graph'];
    const schema = graph.find((g: { '@type': string }) => g['@type'] === 'Product');
    expect(schema.offers.priceCurrency).toBe('INR');
    expect(graph.map((g: { '@type': string }) => g['@type'])).toEqual(expect.arrayContaining(['BreadcrumbList', 'FAQPage']));
    // The seeded reviews are samples, so they must not become a rating in Google.
    expect(schema.aggregateRating).toBeUndefined();

    await ReviewModel.create({ productId: product!._id, customerName: 'Ravi', rating: 4, comment: 'Good cut', status: 'APPROVED' });
    const rated = (await seoPage(`/product/${product!.slug}`)).jsonLd['@graph'].find((g: { '@type': string }) => g['@type'] === 'Product');
    expect(rated.aggregateRating).toMatchObject({ ratingValue: 4, reviewCount: 1 });
  });

  it('uses the typed texts, and hides a page from Google when asked', async () => {
    const category = await CategoryModel.findOne({ slug: 'mutton' }).lean();
    const save = (body: object) => api('put', `/seo/items/category/${category!._id}`).send(body);
    expect((await api('put', `/seo/items/category/${category!._id}`, ops).send({})).status).toBe(403);
    await save({ title: 'Goat Mutton Shop', keyword: 'goat mutton', faqs: [{ question: 'Is it halal?', answer: 'Yes, all of it.' }] });
    expect(await seoPage('/shop/mutton')).toMatchObject({ title: 'Goat Mutton Shop', noindex: false, faqs: [{ question: 'Is it halal?' }] });

    await save({ title: 'Goat Mutton Shop', noindex: true });
    expect((await seoPage('/shop/mutton')).noindex).toBe(true);
    const sitemap = (await request(app).get('/api/v1/seo/sitemap.xml')).text;
    expect(sitemap).not.toContain('/shop/mutton<');
    expect(sitemap).toContain('/shop/chicken<');
    expect(sitemap).not.toContain('/checkout');
    await save({});
  });

  it('answers unknown addresses with "not found" and keeps all pages of the website', async () => {
    for (const path of ['/nothing-here', '/product/no-such-product', '/shop/no-such-category', '/blog/no-such-article']) {
      expect((await seoPage(path)).status, path).toBe('not_found');
    }
    // Also when the database has no page records
    await CmsPageModel.deleteMany({ slug: { $in: ['cart', 'faq', 'home', 'privacy'] } });
    for (const path of ['/', '/cart', '/faq', '/privacy', '/track', '/guides', '/signup', '/sitemap', '/shop', '/shop/seafood', '/shop/combos', '/wallet']) {
      expect((await seoPage(path)).status, path).toBe('ok');
    }
    expect((await seoPage('/cart')).noindex).toBe(true);
    await api('post', '/cms/sync-defaults').send({});
  });

  it('gives a shop page the name of its own category', async () => {
    expect((await seoPage('/shop/seafood')).heading).toBe('Seafood');
    const items = (await api('get', '/seo/items')).body.data;
    expect(items.find((i: { path: string }) => i.path === '/shop/seafood').name).toBe('Seafood');
  });

  it('saves redirects but not ones that go in a circle', async () => {
    expect((await api('post', '/seo/redirects').send({ fromPath: '/old', toPath: '/shop' })).status).toBe(201);
    expect((await seoPage('/Old/')).redirectTo).toBe('/shop');
    expect((await api('post', '/seo/redirects').send({ fromPath: '/a', toPath: '/b' })).status).toBe(201);
    expect((await api('post', '/seo/redirects').send({ fromPath: '/b', toPath: '/a' })).status).toBe(400);
    expect((await api('post', '/seo/redirects').send({ fromPath: '/', toPath: '/shop' })).status).toBe(400);
    expect((await api('post', '/seo/redirects').send({ fromPath: '/c', toPath: 'javascript:alert(1)' })).status).toBe(400);
  });

  it('controls search engines and AI bots from the settings', async () => {
    const { settings } = (await api('get', '/seo/settings')).body.data;
    expect((await request(app).get('/api/v1/seo/llms.txt')).text).toContain('## Products');
    const saved = await api('put', '/seo/settings').send({
      ...settings,
      googleVerification: '<meta name="google-site-verification" content="abc_123" />',
      allowAiBots: false,
    });
    expect(saved.body.data.googleVerification).toBe('abc_123');
    expect((await request(app).get('/api/v1/seo/robots.txt')).text).toContain('User-agent: GPTBot');
    await api('put', '/seo/settings').send({ ...settings, allowIndexing: false });
    expect((await request(app).get('/api/v1/seo/robots.txt')).text).toBe('User-agent: *\nDisallow: /\n');
    expect((await seoPage('/')).noindex).toBe(true);
    await api('put', '/seo/settings').send(settings);
  });

  it('raises the score by filling in what is missing, without touching typed texts', async () => {
    const product = await ProductModel.findOne({ status: 'ACTIVE', slug: { $ne: '' } });
    product!.set('seo.primaryKeyword', 'my own words');
    await product!.save();
    const before = (await api('get', '/seo/overview')).body.data.score;
    const fill = await api('post', '/seo/fill-missing');
    expect(fill.body.data.changed).toBeGreaterThan(0);
    expect((await api('get', '/seo/overview')).body.data.score).toBeGreaterThan(before);
    expect((await ProductModel.findById(product!._id).lean())!.seo!.primaryKeyword).toBe('my own words');
  });

  it('turns an idea into a draft that is not public', async () => {
    const ideas = (await api('get', '/seo/ideas')).body.data;
    expect(ideas.length).toBeGreaterThan(3);
    const draft = await api('post', '/seo/ideas/draft').send(ideas[0]);
    expect(draft.status).toBe(201);
    expect(draft.body.data).toMatchObject({ status: 'DRAFT', isAiGenerated: false });
    expect((await seoPage(`/blog/${draft.body.data.slug}`)).status).toBe('not_found');
    const tooEarly = await api('patch', `/blogs/${draft.body.data._id}`).send({ status: 'PUBLISHED' });
    expect(tooEarly.status).toBe(400);
    const left = (await api('get', '/seo/ideas')).body.data.map((i: { id: string }) => i.id);
    expect(left).not.toContain(ideas[0].id);
  });
});

describe('CRM', () => {
  it('turns a website form into a lead and a follow-up, and closes it', async () => {
    const bad = await request(app).post('/api/v1/customers/enquiries').send({ kind: 'CONTACT', name: 'Ali', phone: '12345' });
    expect(bad.status).toBe(400);
    const sent = await request(app)
      .post('/api/v1/customers/enquiries')
      .send({ kind: 'BULK', name: 'Ali Khan', phone: '+91 98480 55555', topic: '50 kg chicken', message: 'For a wedding' });
    expect(sent.status).toBe(201);

    const today = (await api('get', '/crm/today')).body.data;
    const item = today.followUps.find((f: { name: string }) => f.name === 'Ali Khan');
    expect(item).toMatchObject({ type: 'LEAD', phone: '9848055555' });

    const done = await api('post', '/crm/today/done').send({ id: item.id, leadId: item.leadId, note: 'Called, sends address tomorrow' });
    expect(done.status).toBe(200);
    const after = (await api('get', '/crm/today')).body.data.followUps;
    expect(after.some((f: { name: string }) => f.name === 'Ali Khan')).toBe(false);
    const lead = (await api('get', '/crm/leads')).body.data.find((l: { name: string }) => l.name === 'Ali Khan');
    expect(lead.stage).toBe('CONTACTED');
    expect(lead.activities.at(-1).summary).toContain('Called');
  });

  it('works out the stage of a customer from real orders', async () => {
    const user = await UserModel.findOne({ phone: /9848111222$/ }).lean();
    const order = (n: number, paise: number, status = 'DELIVERED', createdAt = new Date()) => ({
      orderNumber: `T-${n}`, userId: user!._id, customerName: 'Asha Rao', customerPhone: '9848111222', status, totalPaise: paise,
      subtotalPaise: paise, paymentMethod: 'COD', createdAt, items: [],
    });
    const stage = async () => {
      const list = (await api('get', '/crm/customers')).body.data;
      return list.find((c: { key: string }) => c.key === `user:${user!._id}`);
    };
    expect((await stage()).stage).toBe('NEW');
    await OrderModel.collection.insertOne(order(1, 50000) as never);
    await OrderModel.collection.insertOne(order(2, 900000, 'CANCELLED') as never);
    expect(await stage()).toMatchObject({ stage: 'FIRST', orders: 1, spent: 500 });
    await OrderModel.collection.insertOne(order(3, 500000) as never);
    expect((await stage()).stage).toBe('VIP');
    await OrderModel.collection.updateMany({ userId: user!._id }, { $set: { createdAt: new Date(Date.now() - 45 * 86400000) } });
    expect((await stage()).stage).toBe('SLEEPING');

    const followUps = (await api('get', '/crm/today')).body.data.followUps;
    expect(followUps.some((f: { type: string; phone: string }) => f.type === 'COMEBACK' && f.phone.endsWith('9848111222'))).toBe(true);
    await UserModel.updateOne({ _id: user!._id }, { 'communicationPrefs.whatsapp': false });
    const quiet = (await api('get', '/crm/today')).body.data.followUps;
    expect(quiet.some((f: { type: string; phone: string }) => f.type === 'COMEBACK' && f.phone.endsWith('9848111222'))).toBe(false);

    const detail = await api('get', `/crm/customers/user:${user!._id}`);
    expect(detail.body.data.orders).toHaveLength(3);
    expect((await api('post', `/crm/customers/user:${user!._id}/notes`).send({ text: 'Likes curry cut' })).status).toBe(201);
    expect((await api('get', `/crm/customers/user:${user!._id}`, customer)).status).toBe(403);
  });

  it('shows a review to the public only after it is approved', async () => {
    const product = await ProductModel.findOne({ status: 'ACTIVE' }).sort({ createdAt: -1 }).lean();
    const sent = await api('post', '/customers/reviews', customer).send({ productId: String(product!._id), rating: 5, comment: 'Very fresh' });
    expect(sent.status).toBe(201);
    const list = async () => (await request(app).get(`/api/v1/customers/reviews?productId=${product!._id}&status=PENDING`)).body.data;
    expect((await list()).some((r: { comment: string }) => r.comment === 'Very fresh')).toBe(false);
    expect((await api('patch', `/customers/reviews/${sent.body.data._id}/moderate`).send({ status: 'APPROVED' })).status).toBe(200);
    expect((await list()).some((r: { comment: string }) => r.comment === 'Very fresh')).toBe(true);
  });
});
