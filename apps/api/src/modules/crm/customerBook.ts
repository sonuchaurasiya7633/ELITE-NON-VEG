import { z } from 'zod';
import {
  CheckoutSessionModel,
  CrmNoteModel,
  CrmTaskModel,
  LeadModel,
  OrderModel,
  SystemSettingModel,
  UserModel,
} from '../../database/models/index.js';

/**
 * The customer list of the admin panel. Stages are worked out from real orders every time, so nobody has to move
 * a customer by hand: New -> First order -> Repeat -> VIP, and Sleeping when they have not ordered for a while.
 */
export type CustomerStage = 'NEW' | 'FIRST' | 'REPEAT' | 'VIP' | 'SLEEPING';

export interface BookCustomer {
  /** "user:<id>" for an account, "phone:<number>" for somebody who ordered without one. */
  key: string;
  userId: string | null;
  name: string;
  phone: string;
  email: string;
  stage: CustomerStage;
  orders: number;
  spent: number;
  lastOrderAt: Date | null;
  joinedAt: Date | null;
  tags: string[];
  isBlocked: boolean;
  /** The customer has an account and did not switch off offers on WhatsApp. */
  acceptsOffers: boolean;
}

// ==================== RULES ====================
const RULES_KEY = 'crm_rules';
export const crmRulesSchema = z.object({
  vipSpend: z.number().int().min(100).max(1000000),
  sleepingDays: z.number().int().min(7).max(365),
});
export type CrmRules = z.infer<typeof crmRulesSchema>;

export async function loadCrmRules(): Promise<CrmRules> {
  const saved = await SystemSettingModel.findOne({ key: RULES_KEY }).lean();
  return { vipSpend: 5000, sleepingDays: 30, ...((saved?.value as Partial<CrmRules>) || {}) };
}

export async function saveCrmRules(value: CrmRules, userId: string) {
  await SystemSettingModel.findOneAndUpdate(
    { key: RULES_KEY },
    { key: RULES_KEY, category: 'CRM', value, updatedBy: userId },
    { upsert: true }
  );
  return value;
}

// ==================== CUSTOMERS ====================
const DAY = 24 * 60 * 60 * 1000;
export const daysAgo = (days: number) => new Date(Date.now() - days * DAY);
const lastTen = (phone?: string | null) => String(phone || '').replace(/\D/g, '').slice(-10);

/** The billing counter uses this number when the customer gives none. */
const WALK_IN_PHONE = '9000000001';
const NOT_AN_ORDER = ['CANCELLED', 'REFUNDED', 'PAYMENT_PENDING', 'DELIVERY_FAILED'];

export async function loadCustomers(rules: CrmRules): Promise<BookCustomer[]> {
  const [users, groups] = await Promise.all([
    UserModel.find({ roleCode: 'CUSTOMER' }).select('name phone contactPhone email tags isBlocked communicationPrefs createdAt').lean(),
    OrderModel.aggregate<{ _id: { userId?: unknown; phone: string }; name: string; orders: number; paise: number; lastOrderAt: Date; firstOrderAt: Date }>([
      { $match: { status: { $nin: NOT_AN_ORDER } } },
      { $sort: { createdAt: 1 } },
      {
        $group: {
          _id: { userId: '$userId', phone: '$customerPhone' },
          name: { $last: '$customerName' },
          orders: { $sum: 1 },
          paise: { $sum: '$totalPaise' },
          firstOrderAt: { $min: '$createdAt' },
          lastOrderAt: { $max: '$createdAt' },
        },
      },
    ]),
  ]);

  const book = new Map<string, BookCustomer>();
  // Only a verified number connects orders to an account. A number typed at sign-up could belong to somebody else.
  const keyByPhone = new Map<string, string>();
  for (const user of users) {
    const key = `user:${user._id}`;
    if (user.phone) keyByPhone.set(lastTen(user.phone), key);
    book.set(key, {
      key,
      userId: String(user._id),
      name: user.name,
      phone: user.phone || user.contactPhone || '',
      email: user.email || '',
      stage: 'NEW',
      orders: 0,
      spent: 0,
      lastOrderAt: null,
      joinedAt: (user as { createdAt?: Date }).createdAt || null,
      tags: user.tags || [],
      isBlocked: Boolean(user.isBlocked),
      acceptsOffers: user.communicationPrefs?.whatsapp !== false,
    });
  }

  for (const group of groups) {
    const phone = lastTen(group._id.phone);
    const accountKey = group._id.userId ? `user:${group._id.userId}` : '';
    const key = book.has(accountKey) ? accountKey : keyByPhone.get(phone) || `phone:${phone}`;
    if (key === `phone:${WALK_IN_PHONE}` || key === 'phone:') continue;
    const customer = book.get(key) || {
      key,
      userId: null,
      name: group.name,
      phone,
      email: '',
      stage: 'NEW' as const,
      orders: 0,
      spent: 0,
      lastOrderAt: null,
      joinedAt: group.firstOrderAt,
      tags: [],
      isBlocked: false,
      acceptsOffers: false,
    };
    customer.orders += group.orders;
    customer.spent += Math.round(group.paise / 100);
    if (!customer.lastOrderAt || group.lastOrderAt > customer.lastOrderAt) customer.lastOrderAt = group.lastOrderAt;
    book.set(key, customer);
  }

  const sleepingSince = daysAgo(rules.sleepingDays);
  for (const customer of book.values()) {
    if (!customer.lastOrderAt) customer.stage = 'NEW';
    else if (customer.lastOrderAt < sleepingSince) customer.stage = 'SLEEPING';
    else if (customer.spent >= rules.vipSpend) customer.stage = 'VIP';
    else customer.stage = customer.orders > 1 ? 'REPEAT' : 'FIRST';
  }
  return [...book.values()].sort(
    (a, b) => Number(b.lastOrderAt || b.joinedAt || 0) - Number(a.lastOrderAt || a.joinedAt || 0)
  );
}

/** The orders of one customer in the list. */
export function ordersFilter(customer: BookCustomer): Record<string, unknown> {
  if (!customer.userId) return { customerPhone: new RegExp(`${lastTen(customer.phone)}$`) };
  return { userId: customer.userId };
}

// ==================== TODAY'S FOLLOW-UPS ====================
export interface FollowUp {
  id: string;
  type: 'PAYMENT' | 'CART' | 'LEAD' | 'TASK' | 'FIRST_ORDER' | 'COMEBACK';
  name: string;
  phone: string;
  reason: string;
  /** Text to start the WhatsApp chat with. Staff read and send it themselves. */
  message: string;
  customerKey: string | null;
  leadId?: string;
  taskId?: string;
}

const firstName = (name: string) => (/guest|customer/i.test(name) ? '' : ` ${name.split(/[\s(]/)[0]}`);

export async function loadFollowUps(customers: BookCustomer[], rules: CrmRules, shop: string): Promise<FollowUp[]> {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const [unpaid, sessions, leads, tasks, doneNotes] = await Promise.all([
    OrderModel.find({ status: 'PAYMENT_PENDING', createdAt: { $gte: daysAgo(3), $lte: new Date(Date.now() - 20 * 60 * 1000) } })
      .select('orderNumber customerName customerPhone totalPaise userId createdAt')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    CheckoutSessionModel.find({
      status: { $in: ['ACTIVE', 'ABANDONED'] },
      optedOut: { $ne: true },
      customerPhone: { $nin: [null, ''] },
      updatedAt: { $gte: daysAgo(3), $lte: new Date(Date.now() - 20 * 60 * 1000) },
    })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean(),
    LeadModel.find({
      $or: [
        { stage: 'NEW_LEAD' },
        { stage: { $in: ['CONTACTED', 'FOLLOW_UP_SCHEDULED', 'INTERESTED'] }, nextFollowUpAt: { $lte: endOfToday } },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    CrmTaskModel.find({ status: { $in: ['OPEN', 'IN_PROGRESS'] }, $or: [{ dueAt: null }, { dueAt: { $lte: endOfToday } }] })
      .sort({ dueAt: 1 })
      .limit(50)
      .lean(),
    CrmNoteModel.find({ actionId: { $ne: null }, createdAt: { $gte: daysAgo(60) } }).select('actionId').lean(),
  ]);

  const done = new Set(doneNotes.map((note) => note.actionId));
  const byPhone = new Map(customers.map((c) => [lastTen(c.phone), c]));
  const orderedSince = (phone: string, since: Date) => {
    const last = byPhone.get(lastTen(phone))?.lastOrderAt;
    return Boolean(last && last > since);
  };
  const keyOf = (phone: string) => byPhone.get(lastTen(phone))?.key || null;

  const list: FollowUp[] = [];
  // A customer who tried to pay three times is one follow-up, not three.
  const seen = new Set<string>();
  const add = (item: FollowUp) => {
    const person = `${item.type === 'PAYMENT' || item.type === 'CART' ? 'CART' : item.type}:${lastTen(item.phone) || item.id}`;
    if (done.has(item.id) || seen.has(person)) return;
    seen.add(person);
    list.push(item);
  };

  for (const order of unpaid) {
    if (orderedSince(order.customerPhone, order.createdAt)) continue;
    const amount = Math.round(order.totalPaise / 100);
    add({
      id: `pay:${order.orderNumber}`,
      type: 'PAYMENT',
      name: order.customerName,
      phone: order.customerPhone,
      reason: `Payment of ₹${amount} was not finished (${order.orderNumber})`,
      message: `Hi${firstName(order.customerName)}, this is ${shop}. Your payment of ₹${amount} did not go through. Can we help you finish the order?`,
      customerKey: order.userId ? `user:${order.userId}` : keyOf(order.customerPhone),
    });
  }
  for (const session of sessions) {
    const phone = session.customerPhone || '';
    if (orderedSince(phone, session.updatedAt)) continue;
    const amount = Math.round((session.cartValuePaise || 0) / 100);
    add({
      id: `cart:${session.sessionId}`,
      type: 'CART',
      name: session.customerName || 'Guest',
      phone,
      reason: `Left ${amount ? `₹${amount}` : 'items'} in the cart`,
      message: `Hi${firstName(session.customerName || 'Guest')}, this is ${shop}. You left some items in your cart. Do you need any help with your order?`,
      customerKey: keyOf(phone),
    });
  }
  for (const lead of leads) {
    add({
      // A lead comes back for its next follow-up date even when the first one is done.
      id: `lead:${lead._id}:${lead.nextFollowUpAt ? lead.nextFollowUpAt.toISOString().slice(0, 10) : 'new'}`,
      type: 'LEAD',
      name: lead.name,
      phone: lead.phone,
      reason: lead.notes ? `Enquiry: ${lead.notes.slice(0, 160)}` : `New enquiry${lead.interestedProducts.length ? ` about ${lead.interestedProducts.join(', ')}` : ''}`,
      message: `Hi${firstName(lead.name)}, this is ${shop}. Thank you for your enquiry. How can we help you?`,
      customerKey: keyOf(lead.phone),
      leadId: String(lead._id),
    });
  }
  for (const task of tasks) {
    const customer = task.customerId ? customers.find((c) => c.userId === String(task.customerId)) : undefined;
    add({
      id: `task:${task._id}`,
      type: 'TASK',
      name: task.title,
      phone: customer?.phone || '',
      reason: [customer?.name, task.notes, task.assignedToName && `For ${task.assignedToName}`].filter(Boolean).join(' · ') || 'Your reminder',
      message: '',
      customerKey: customer?.key || null,
      taskId: String(task._id),
    });
  }

  const reachable = customers.filter((c) => c.phone && !c.isBlocked && c.acceptsOffers);
  for (const customer of reachable) {
    if (customer.stage !== 'FIRST' || !customer.lastOrderAt) continue;
    if (customer.lastOrderAt > daysAgo(2) || customer.lastOrderAt < daysAgo(10)) continue;
    add({
      id: `first:${customer.key}`,
      type: 'FIRST_ORDER',
      name: customer.name,
      phone: customer.phone,
      reason: 'Placed the first order a few days ago. Ask how it was',
      message: `Hi${firstName(customer.name)}, this is ${shop}. Thank you for your first order! How was the quality and delivery?`,
      customerKey: customer.key,
    });
  }
  reachable
    .filter((c) => c.stage === 'SLEEPING')
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 10)
    .forEach((customer) =>
      add({
        id: `back:${customer.key}:${customer.lastOrderAt!.toISOString().slice(0, 10)}`,
        type: 'COMEBACK',
        name: customer.name,
        phone: customer.phone,
        reason: `No order for more than ${rules.sleepingDays} days. Spent ₹${customer.spent} before`,
        message: `Hi${firstName(customer.name)}, this is ${shop}. We have not seen you for a while! Fresh cuts are ready today. Would you like to order again?`,
        customerKey: customer.key,
      })
    );
  return list;
}
