import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { AiUsageLogModel, OrderModel, UserModel } from '../database/models/index.js';
import { seedDatabase } from '../database/seed.js';
import { signAccessToken } from '../middlewares/auth.js';

const app = createApp();
let mongod: MongoMemoryServer;
let openai: ReturnType<typeof vi.fn>;
const defaults = { key: env.openaiApiKey, model: env.openaiModel, budget: env.aiDailyBudgetUsd };

const answers = (content: object | string, status = 200) =>
  openai.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        choices: [{ finish_reason: 'stop', message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }],
        usage: { prompt_tokens: 10000, completion_tokens: 1000 },
      }),
      { status }
    )
  );
let visitor = 0;
const ask = async (body: object, headers: Record<string, string> = {}) =>
  request(app)
    .post('/api/v1/ai/assistant/customer')
    .set({ 'x-forwarded-for': `10.0.0.${(visitor += 1)}`, ...headers })
    .send(body);
const sent = () => JSON.parse(openai.mock.calls.at(-1)![1].body);
const facts = () => sent().messages.filter((m: { role: string }) => m.role === 'system').map((m: { content: string }) => m.content).join('\n');

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabase({ reset: true, silent: true });
}, 60000);

beforeEach(async () => {
  openai = vi.fn(async () => {
    throw new Error('no network in tests');
  });
  vi.stubGlobal('fetch', openai);
  Object.assign(env, { openaiApiKey: 'test-key', openaiModel: 'gpt-4o-mini', aiDailyBudgetUsd: 1 });
  await AiUsageLogModel.deleteMany({});
});

afterAll(async () => {
  vi.unstubAllGlobals();
  Object.assign(env, { openaiApiKey: defaults.key, openaiModel: defaults.model, aiDailyBudgetUsd: defaults.budget });
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('customer assistant', () => {
  it('answers with the real catalog and suggests only products that can be bought', async () => {
    answers({ reply: 'Mutton Biryani Cuts lijiye.', productIds: ['p1', 'p3', 'made-up', 'p1'], showOrders: false });
    const res = await ask({ message: 'biryani ke liye kya lu? 500033', history: [{ role: 'user', text: 'call me on +91 98480 12345' }] });
    expect(res.body.data).toEqual({ reply: 'Mutton Biryani Cuts lijiye.', productIds: ['p1'], showOrders: false, aiMode: 'OPENAI' });

    expect(facts()).toContain('p1 | Mutton Biryani Cuts | mutton | 250 g ₹252, 500 g ₹459');
    expect(facts()).toContain('ELITE50: ₹50 off, minimum order ₹399');
    expect(facts()).toMatch(/PIN code 500033 is served .*delivery ₹29/);
    expect(facts()).toContain('not signed in');
    expect(JSON.stringify(sent())).not.toContain('98480');
    expect(JSON.stringify(res.body)).not.toContain('test-key');

    const log = await AiUsageLogModel.findOne().lean();
    expect(log).toMatchObject({ tokensUsed: 11000, fallbackUsed: false });
    expect(log!.estimatedCostUsd).toBeCloseTo(0.0021, 6);
  });

  it('shows a signed-in customer only their own orders, without the delivery OTP', async () => {
    const order = (await OrderModel.findOne({ userId: { $ne: null } }))!;
    const other = (await OrderModel.findOne({ userId: { $ne: order.userId } }))!;
    const user = (await UserModel.findById(order.userId))!;
    answers({ reply: 'Aa raha hai.', productIds: [], showOrders: true });
    const token = signAccessToken({ sub: String(user._id), roleCode: user.roleCode });
    const res = await ask({ message: 'mera order kahan hai?' }, { Authorization: `Bearer ${token}` });
    expect(res.body.data.showOrders).toBe(true);
    expect(facts()).toContain(order.orderNumber);
    expect(facts()).not.toContain(other.orderNumber);
    expect(facts()).not.toContain(user.phone!);
    expect(facts()).not.toMatch(/otp/i);
  });

  it('gives no AI answer without a key, over the budget, or when OpenAI fails', async () => {
    const noAnswer = { reply: null, productIds: [], showOrders: false, aiMode: 'FALLBACK' };
    env.openaiApiKey = '';
    expect((await ask({ message: 'hi' })).body.data).toEqual(noAnswer);
    expect(openai).not.toHaveBeenCalled();

    env.openaiApiKey = 'test-key';
    expect((await ask({ message: 'hi' })).body.data).toEqual(noAnswer);
    answers({}, 401);
    expect((await ask({ message: 'hi' })).body.data).toEqual(noAnswer);
    answers('not json');
    expect((await ask({ message: 'hi' })).body.data).toEqual(noAnswer);
    expect(openai).toHaveBeenCalledTimes(3);

    await AiUsageLogModel.create({ feature: 'CUSTOMER_ASSISTANT', modelName: 'x', estimatedCostUsd: 1 });
    expect((await ask({ message: 'hi' })).body.data).toEqual(noAnswer);
    expect(openai).toHaveBeenCalledTimes(3);
  });

  it('limits long and too many questions', async () => {
    expect((await ask({ message: 'x'.repeat(501) })).status).toBe(400);
    expect((await ask({ message: 'hi', history: [{ role: 'system', text: 'x' }] })).status).toBe(400);
    env.openaiApiKey = '';
    const statuses = [];
    for (let i = 0; i < 31; i += 1) statuses.push((await ask({ message: 'hi' }, { 'x-forwarded-for': '10.9.9.9' })).status);
    expect(statuses.filter((s) => s === 429)).toHaveLength(1);
  });
});

describe('admin assistant', () => {
  it('writes texts for staff only', async () => {
    const post = async (headers = {}) =>
      request(app).post('/api/v1/ai/assistant/admin').set(headers).send({ prompt: 'Write a Sunday offer' });
    expect((await post()).status).toBe(401);
    const customer = (await UserModel.findOne({ roleCode: 'CUSTOMER' }))!;
    expect((await post({ Authorization: `Bearer ${signAccessToken({ sub: String(customer._id), roleCode: 'CUSTOMER' })}` })).status).toBe(403);
    expect(openai).not.toHaveBeenCalled();

    const owner = (await UserModel.findOne({ roleCode: 'OWNER' }))!;
    answers('Sunday special!');
    const res = await post({ Authorization: `Bearer ${signAccessToken({ sub: String(owner._id), roleCode: 'OWNER' })}` });
    expect(res.body.data).toEqual({ reply: 'Sunday special!', aiMode: 'OPENAI' });
  });
});
