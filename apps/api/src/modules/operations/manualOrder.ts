import { z } from 'zod';
import { OrderModel, UserModel } from '../../database/models/index.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { buildWebsiteOrder, countCouponUse, toQuoteResponse } from '../commerce/storefrontOrder.js';
import { quoteStorefrontCart } from '../commerce/storefrontPricing.js';
import { getIstClock } from './seafoodPolicy.js';

/** An order that staff type in: a phone call, a WhatsApp message or a customer at the counter. */
const itemSchema = z.object({
  id: z.string().min(1),
  weight: z.string().min(1),
  cut: z.string().nullish(),
  qty: z.number().int().min(1).max(100),
});

export const manualQuoteSchema = z.object({
  channel: z.enum(['PHONE', 'WHATSAPP', 'POS']),
  items: z.array(itemSchema).min(1, 'Add at least one item').max(60),
  pincode: z.string().trim().default(''),
  coupon: z.string().trim().default(''),
});

export const manualOrderSchema = manualQuoteSchema.extend({
  customerName: z.string().trim().min(2, 'Enter the customer name').max(80),
  customerPhone: z.string().trim().min(10, 'Enter a 10-digit mobile number'),
  address: z.string().trim().max(400).default(''),
  note: z.string().trim().max(500).default(''),
  /** COD: the rider collects cash. CASH / UPI: the money is already here. */
  payment: z.enum(['COD', 'CASH', 'UPI']),
  /** What the staff saw. The server refuses when the price has changed. */
  total: z.number().min(0),
  clientRequestId: z.string().regex(/^[\w-]{16,80}$/),
});

type QuoteInput = z.infer<typeof manualQuoteSchema>;
type OrderInput = z.infer<typeof manualOrderSchema>;

const isCounter = (input: QuoteInput) => input.channel === 'POS';

const priceManualOrder = (input: QuoteInput) =>
  quoteStorefrontCart({ items: input.items, pincode: input.pincode, coupon: input.coupon, isPickup: isCounter(input) });

export async function quoteManualOrder(input: QuoteInput) {
  const quote = await priceManualOrder(input);
  return { ...toQuoteResponse(quote), zone: quote.zone.name };
}

export async function createManualOrder(input: OrderInput, staffName: string) {
  const idempotencyKey = `desk:${input.clientRequestId}`;
  const existing = await OrderModel.findOne({ idempotencyKey });
  if (existing) return { order: existing, seafoodPolicy: null, isNew: false };

  const counter = isCounter(input);
  if (counter && input.payment === 'COD') throw new AppError('Choose Cash or UPI for a counter sale', 400);

  const quote = await priceManualOrder(input);
  if (Math.round(input.total * 100) !== quote.totalPaise) {
    throw new AppError(`The total is now ₹${quote.totalPaise / 100}. Please check it and save again.`, 409);
  }

  const phone = input.customerPhone.replace(/\D/g, '').slice(-10);
  const account = await UserModel.findOne({ phone: { $in: [phone, `+91${phone}`] }, roleCode: 'CUSTOMER' }).select('_id').lean();
  const { document, seafoodPolicy } = await buildWebsiteOrder(
    { ...input, customerNote: input.note, address: counter ? 'Shop counter' : input.address },
    quote,
    account ? String(account._id) : undefined
  );

  const isPaid = input.payment !== 'COD';
  const isHeld = !counter && seafoodPolicy.recommendedStatus === 'ON_HOLD';
  const status = counter ? 'DELIVERED' : isHeld ? 'ON_HOLD' : 'ACCEPTED';
  const prepMinutes = counter || isHeld || document.isFishPrebook ? undefined : 30;

  const order = await OrderModel.create({
    ...document,
    ...(counter
      ? { deliveryDate: getIstClock().todayIso, deliverySlotLabel: 'Counter sale', isFishPrebook: false, internalNotes: undefined }
      : {}),
    idempotencyKey,
    channel: input.channel,
    status,
    paymentMethod: input.payment,
    paymentStatus: isPaid ? 'PAID' : 'COD_PENDING',
    answeredAt: new Date(),
    answeredByName: staffName,
    prepMinutes,
    readyBy: prepMinutes ? new Date(Date.now() + prepMinutes * 60 * 1000) : undefined,
    statusHistory: [
      {
        status,
        note: counter ? 'Sold at the counter' : isHeld ? seafoodPolicy.holdReason || 'On hold' : `${input.channel === 'PHONE' ? 'Phone' : 'WhatsApp'} order`,
        actorName: staffName,
      },
    ],
  });
  await countCouponUse(order.couponCode);
  return { order, seafoodPolicy: counter ? null : seafoodPolicy, isNew: true };
}

/** What we know about a phone number from earlier orders, so staff do not have to type it again. */
export async function findKnownCustomer(rawPhone: string) {
  const phone = rawPhone.replace(/\D/g, '').slice(-10);
  if (phone.length !== 10) throw new AppError('Enter a 10-digit mobile number', 400);
  const orders = await OrderModel.find({ customerPhone: { $in: [phone, `+91${phone}`] } })
    .sort({ createdAt: -1 })
    .limit(20)
    .select('customerName address items channel createdAt')
    .lean();
  if (orders.length === 0) return null;
  const delivered = orders.find((o) => o.channel !== 'POS' && o.address?.line1);
  return {
    name: orders[0].customerName,
    orderCount: orders.length,
    address: delivered?.address?.line1 || '',
    pincode: delivered?.address?.pincode || '',
    lastItems: orders[0].items.map((item) => ({
      productId: String(item.productId),
      name: item.productName,
      weight: item.weightLabel,
      cut: item.cuttingStyleName,
      qty: item.quantity,
    })),
  };
}
