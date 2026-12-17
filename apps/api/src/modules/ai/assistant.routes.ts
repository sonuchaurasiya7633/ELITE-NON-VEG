import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ApprovalRequestModel, OrderModel, ProductModel } from '../../database/models/index.js';
import { optionalAuth, requireAuth, requirePermission } from '../../middlewares/auth.js';
import { asyncHandler } from '../../middlewares/errorHandler.js';
import { validateBody } from '../../middlewares/validate.js';
import { loadStorefrontCatalog, type StorefrontCatalog } from '../catalog/storefrontCatalog.js';
import { getConfiguredSeafoodCutoff, getIstClock } from '../operations/seafoodPolicy.js';
import { askOpenAi } from './openai.js';

export const assistantRouter = Router();

const chatSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(500, 'Please keep your question under 500 characters'),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(2000) }))
    .max(20)
    .default([]),
});

const answerSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['reply', 'productIds', 'showOrders'],
  properties: {
    reply: { type: 'string' },
    productIds: { type: 'array', items: { type: 'string' } },
    showOrders: { type: 'boolean' },
  },
};

/** Phone numbers are not needed for an answer, so they are not sent to OpenAI. */
const withoutPhones = (text: string) => text.replace(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, '[phone number]');

function storeFacts(catalog: StorefrontCatalog, cutoff: string) {
  const products = catalog.products.map((p) => {
    const packs = p.packs.map((pack) => `${pack.label} ₹${pack.price}${pack.available > 0 ? '' : ' (sold out)'}`).join(', ');
    const cuts = p.cuts.map((cut) => cut.label + (cut.surcharge ? ` +₹${cut.surcharge}` : '')).join(', ');
    return `${p.id} | ${p.name} | ${p.category} | ${p.inStock ? packs : `SOLD OUT (${packs})`}${cuts ? ` | cuts: ${cuts}` : ''}`;
  });
  const coupons = catalog.coupons.map((c) => {
    const gives = c.type === 'free_delivery' ? 'free delivery' : c.type === 'fixed' ? `₹${c.value} off` : `${c.value}% off`;
    return `${c.code}: ${gives}${c.cap ? ` up to ₹${c.cap}` : ''}, minimum order ₹${c.minOrder}`;
  });
  return `You are the shopping assistant on the website of Elite Nonveg, a fresh meat and seafood shop in Hyderabad, India.

Rules:
- Answer in the language and script the customer uses (English, Hindi, Hinglish, Telugu, Urdu). Be friendly and short: at most 4 sentences, plain text without markdown.
- Use only the facts below. Never invent a price, discount, product, delivery time or policy. If you do not know, say so and point to the Contact page (/contact).
- Help only with this shop, its products, cooking with them, delivery and orders. Politely decline anything else.
- You cannot place, change, cancel or refund orders. Customers add items to the cart and order at checkout.
- productIds: up to 4 ids from the product list that fit the question, best first, in stock only. Empty when no product is asked about.
- showOrders: true only when the customer asks about their own order.

Facts:
- Chicken, mutton, eggs, ready-to-cook items and pickles: same-day delivery, usually within 180 minutes.
- Fish, prawns, crabs and other seafood: order before ${cutoff}, delivered the next morning between 8:00 AM and 12:00 PM.
- Meat is halal, cut after the order and packed chilled at 0-4°C.
- Payment: online (UPI, card, netbanking) or Cash on Delivery. Ordering needs a fingerprint sign-in on the website.
- Orders can be cancelled before cutting starts. Report quality problems within 2 hours of delivery.

Coupons running now (one per order):
${coupons.join('\n') || 'none'}

Products (id | name | category | pack prices | cutting styles with extra charge):
${products.join('\n')}`;
}

/** Facts that change with every question, kept apart so OpenAI can reuse the long part above. */
async function questionFacts(catalog: StorefrontCatalog, message: string, userId?: string) {
  const clock = getIstClock();
  const facts = [`Time in Hyderabad now: ${clock.todayIso} ${clock.hour}:${String(clock.minute).padStart(2, '0')}.`];

  const pincode = /(?<!\d)\d{6}(?!\d)/.exec(message)?.[0];
  const zone = pincode && catalog.zones.find((z) => z.pincodes.includes(pincode));
  if (zone) {
    facts.push(
      `PIN code ${pincode} is served (${zone.name}): delivery ₹${zone.deliveryFee}, free from ₹${zone.freeAbove}, minimum order ₹${zone.minOrder}.`
    );
  } else if (pincode) facts.push(`PIN code ${pincode} is NOT served.`);
  else facts.push('Delivery is only to certain Hyderabad PIN codes. Ask for the 6-digit PIN code when delivery matters.');

  if (userId) {
    const orders = await OrderModel.find({ userId, status: { $ne: 'PAYMENT_PENDING' } })
      .sort({ createdAt: -1 })
      .limit(3)
      .select('orderNumber status totalPaise deliveryDate deliverySlotLabel items.productName')
      .lean();
    facts.push(
      orders.length > 0
        ? `This customer's latest orders, newest first:\n${orders
            .map(
              (o) =>
                `${o.orderNumber}: status ${o.status}, ₹${Math.round(o.totalPaise / 100)}, ${o.deliverySlotLabel}, ${o.items.map((i) => i.productName).join(', ')}`
            )
            .join('\n')}`
        : 'This customer has no orders yet.'
    );
  } else facts.push('The customer is not signed in, so you cannot see their orders. Ask them to sign in for that.');
  return facts.join('\n');
}

// POST /api/v1/ai/assistant/customer — reply: null tells the website to use its own ready-made answers
assistantRouter.post(
  '/assistant/customer',
  optionalAuth,
  rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    validate: false,
    keyGenerator: (req) => req.user?.id || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || String(req.ip),
    message: { success: false, message: 'You have asked a lot of questions. Please try again in a few minutes.' },
  }),
  validateBody(chatSchema),
  asyncHandler(async (req, res) => {
    const { message, history } = req.body as z.infer<typeof chatSchema>;
    const [catalog, cutoff] = await Promise.all([loadStorefrontCatalog(), getConfiguredSeafoodCutoff()]);
    const answer = await askOpenAi({
      feature: 'CUSTOMER_ASSISTANT',
      userId: req.user?.id,
      schema: answerSchema,
      messages: [
        { role: 'system', content: storeFacts(catalog, cutoff.label) },
        { role: 'system', content: await questionFacts(catalog, message, req.user?.id) },
        ...history.slice(-8).map((m) => ({ role: m.role, content: withoutPhones(m.text.slice(0, 600)) })),
        { role: 'user', content: withoutPhones(message) },
      ],
    });

    let parsed: { reply?: string; productIds?: string[]; showOrders?: boolean } = {};
    try {
      parsed = answer ? JSON.parse(answer) : {};
    } catch {
      // Treated as no answer
    }
    const inStock = new Set(catalog.products.filter((p) => p.inStock).map((p) => p.id));
    res.json({
      success: true,
      data: {
        reply: parsed.reply || null,
        productIds: [...new Set(parsed.productIds || [])].filter((id) => inStock.has(id)).slice(0, 4),
        showOrders: Boolean(parsed.showOrders),
        aiMode: parsed.reply ? 'OPENAI' : 'FALLBACK',
      },
    });
  })
);

// POST /api/v1/ai/assistant/admin — drafts texts and answers questions about the shop's numbers
assistantRouter.post(
  '/assistant/admin',
  requireAuth,
  requirePermission('ai:use'),
  validateBody(z.object({ prompt: z.string().trim().min(1, 'Prompt is required').max(4000) })),
  asyncHandler(async (req, res) => {
    const [orderCount, lowStock, pendingApprovals, catalog] = await Promise.all([
      OrderModel.countDocuments(),
      ProductModel.find({ deletedAt: null, 'variants.stockQty': { $lte: 10 } }).select('name').limit(20).lean(),
      ApprovalRequestModel.countDocuments({ status: 'PENDING' }),
      loadStorefrontCatalog(),
    ]);
    const reply = await askOpenAi({
      feature: 'ADMIN_ASSISTANT',
      userId: req.user!.id,
      messages: [
        {
          role: 'system',
          content: `You help the staff of Elite Nonveg, a fresh meat and seafood shop in Hyderabad, with marketing texts and questions about the shop. Return only the text that was asked for, ready to use, without markdown headings. Never invent prices, discounts, coupon codes, delivery promises or figures: use only the facts below, and say when something is not in them.

Facts:
- Orders so far: ${orderCount}. Approvals waiting: ${pendingApprovals}.
- Low stock: ${lowStock.map((p) => p.name).join(', ') || 'none'}.
- Coupons running: ${catalog.coupons.map((c) => `${c.code} (${c.title}, minimum ₹${c.minOrder})`).join('; ') || 'none'}.
- Meat is delivered the same day, usually within 180 minutes. Seafood is delivered the next morning, 8:00 AM to 12:00 PM.
- Products: ${catalog.products.map((p) => `${p.name} ${p.unit} ₹${p.price}`).join('; ')}`,
        },
        { role: 'user', content: withoutPhones(req.body.prompt) },
      ],
    });
    res.json({ success: true, data: { reply, aiMode: reply ? 'OPENAI' : 'FALLBACK' } });
  })
);
