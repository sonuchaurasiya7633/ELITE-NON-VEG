import { z } from 'zod';
import { OrderModel, RefundModel } from '../../database/models/index.js';
import { loadProductGroups } from '../catalog/departments.js';

/** The sales report of the admin panel. Days are Indian days; amounts are whole paise. */

const IST_MS = 330 * 60 * 1000;
const DAY_MS = 86_400_000;
const MAX_DAYS = 800;

/** Orders that are no sale: never paid, cancelled, not delivered or refunded. */
const NOT_SOLD = ['PAYMENT_PENDING', 'CANCELLED', 'DELIVERY_FAILED', 'REFUND_INITIATED', 'REFUNDED'];

const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
const dayText = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);
const startOf = (n: number) => new Date(n * DAY_MS - IST_MS);
const today = () => Math.floor((Date.now() + IST_MS) / DAY_MS);

const day = z.string().refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)), 'Enter a date like 2026-01-31');
export const reportQuerySchema = z
  .object({ from: day.optional(), to: day.optional(), group: z.enum(['day', 'week', 'month']).optional() })
  .transform((query) => {
    const to = query.to ? dayNumber(query.to) : today();
    return { group: query.group, to, from: query.from ? dayNumber(query.from) : to - 6 };
  })
  .refine((range) => range.from <= range.to, 'The first date must be before the last date')
  .refine((range) => range.to - range.from < MAX_DAYS, 'Choose at most two years');

type Range = z.infer<typeof reportQuerySchema>;
type Group = 'day' | 'week' | 'month';

/** First day of the bar that a day belongs to. Weeks start on Monday. */
function bucketStart(n: number, group: Group) {
  if (group === 'day') return n;
  if (group === 'week') return n - ((new Date(n * DAY_MS).getUTCDay() + 6) % 7);
  return dayNumber(`${dayText(n).slice(0, 7)}-01`);
}

const loadOrders = (from: number, to: number) =>
  OrderModel.find({ createdAt: { $gte: startOf(from), $lt: startOf(to + 1) }, isDemoData: { $ne: true } })
    .select('status channel paymentMethod customerPhone items totalPaise discountPaise deliveryFeePaise address.pincode deliveryZoneName createdAt')
    .lean();
type ReportOrder = Awaited<ReturnType<typeof loadOrders>>[number];

/** Customers whose first order ever is in the period. */
async function countNewCustomers(phones: string[], from: number) {
  if (phones.length === 0) return 0;
  const older = await OrderModel.distinct('customerPhone', {
    customerPhone: { $in: phones },
    createdAt: { $lt: startOf(from) },
    status: { $nin: NOT_SOLD },
    isDemoData: { $ne: true },
  });
  return phones.length - older.length;
}

async function summarize(orders: ReportOrder[], from: number, to: number) {
  const sold = orders.filter((o) => !NOT_SOLD.includes(o.status));
  const salesPaise = sold.reduce((sum, o) => sum + o.totalPaise, 0);
  const phones = [...new Set(sold.map((o) => o.customerPhone))];
  const [newCustomers, refunds] = await Promise.all([
    countNewCustomers(phones, from),
    RefundModel.find({ createdAt: { $gte: startOf(from), $lt: startOf(to + 1) }, status: { $in: ['INITIATED', 'PROCESSED'] } })
      .select('amountPaise')
      .lean(),
  ]);
  return {
    sold,
    kpis: {
      salesPaise,
      orders: sold.length,
      averagePaise: sold.length ? Math.round(salesPaise / sold.length) : 0,
      customers: phones.length,
      newCustomers,
      discountPaise: sold.reduce((sum, o) => sum + (o.discountPaise || 0), 0),
      deliveryFeePaise: sold.reduce((sum, o) => sum + (o.deliveryFeePaise || 0), 0),
      cancelled: orders.filter((o) => ['CANCELLED', 'DELIVERY_FAILED', 'REFUND_INITIATED', 'REFUNDED'].includes(o.status)).length,
      notPaid: orders.filter((o) => o.status === 'PAYMENT_PENDING').length,
      refundPaise: refunds.reduce((sum, r) => sum + r.amountPaise, 0),
    },
  };
}

/** Adds up sales and orders by name, largest first. */
class Tally {
  private rows = new Map<string, { name: string; salesPaise: number; count: number }>();
  add(name: string, salesPaise: number, count: number) {
    const row = this.rows.get(name) || { name, salesPaise: 0, count: 0 };
    row.salesPaise += salesPaise;
    row.count += count;
    this.rows.set(name, row);
  }
  list() {
    return [...this.rows.values()]
      .map((row) => ({ ...row, salesPaise: Math.round(row.salesPaise) }))
      .sort((a, b) => b.salesPaise - a.salesPaise || b.count - a.count);
  }
}

const CHANNEL_NAMES: Record<string, string> = {
  WEBSITE: 'Website',
  MOBILE_APP: 'App',
  WHATSAPP: 'WhatsApp',
  PHONE: 'Phone',
  POS: 'Shop counter',
  MANUAL: 'Other',
};
const paymentName = (method: string) => (method === 'COD' ? 'Cash on delivery' : method === 'CASH' ? 'Cash at counter' : 'Online / UPI');

export async function buildBusinessReport({ from, to, group: wanted }: Range) {
  const days = to - from + 1;
  const group: Group = wanted || (days <= 31 ? 'day' : days <= 190 ? 'week' : 'month');

  const [orders, previousOrders, sampleOrders] = await Promise.all([
    loadOrders(from, to),
    loadOrders(from - days, from - 1),
    OrderModel.countDocuments({ createdAt: { $gte: startOf(from), $lt: startOf(to + 1) }, isDemoData: true }),
  ]);
  const [{ sold, kpis }, { kpis: previous }, groups] = await Promise.all([
    summarize(orders, from, to),
    summarize(previousOrders, from - days, from - 1),
    loadProductGroups(orders.flatMap((o) => o.items.map((item) => item.productId))),
  ]);

  // Every bar is there, also the ones without a sale
  const series = new Map<number, { start: string; end: string; salesPaise: number; orders: number }>();
  for (let n = from; n <= to; n += 1) {
    const key = bucketStart(n, group);
    const bar = series.get(key);
    if (bar) bar.end = dayText(n);
    else series.set(key, { start: dayText(n), end: dayText(n), salesPaise: 0, orders: 0 });
  }
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, orders: 0, salesPaise: 0 }));
  const weekdays = Array.from({ length: 7 }, (_, weekday) => ({ weekday, orders: 0, salesPaise: 0 }));
  const [categories, departments, payments, channels, areas, products] = Array.from({ length: 6 }, () => new Tally());

  for (const order of sold) {
    const local = new Date(order.createdAt.getTime() + IST_MS);
    const bar = series.get(bucketStart(Math.floor(local.getTime() / DAY_MS), group))!;
    for (const part of [bar, hours[local.getUTCHours()], weekdays[(local.getUTCDay() + 6) % 7]]) {
      part.orders += 1;
      part.salesPaise += order.totalPaise;
    }
    channels.add(CHANNEL_NAMES[order.channel] || 'Other', order.totalPaise, 1);
    payments.add(paymentName(order.paymentMethod), order.totalPaise, 1);
    if (order.channel !== 'POS') {
      areas.add([order.address?.pincode, order.deliveryZoneName].filter(Boolean).join(' · ') || 'Unknown', order.totalPaise, 1);
    }

    // Items: what the customer paid for them after the coupon, without the delivery fee
    const listPaise = order.items.reduce((sum, item) => sum + item.lineTotalPaise, 0);
    const factor = listPaise > 0 ? (order.totalPaise - (order.deliveryFeePaise || 0)) / listPaise : 0;
    for (const item of order.items) {
      const product = groups.get(String(item.productId));
      const amount = item.lineTotalPaise * factor;
      categories.add(product?.category || 'Other', amount, item.quantity);
      departments.add(product?.department === 'GROCERY' ? 'Grocery' : 'Meat & fish', amount, item.quantity);
      products.add(item.productName, amount, item.quantity);
    }
  }

  return {
    from: dayText(from),
    to: dayText(to),
    days,
    group,
    previousFrom: dayText(from - days),
    previousTo: dayText(from - 1),
    sampleOrders,
    kpis,
    previous,
    series: [...series.values()],
    categories: categories.list(),
    departments: departments.list(),
    payments: payments.list(),
    channels: channels.list(),
    areas: areas.list().slice(0, 10),
    products: products.list().slice(0, 10),
    hours,
    weekdays,
  };
}
