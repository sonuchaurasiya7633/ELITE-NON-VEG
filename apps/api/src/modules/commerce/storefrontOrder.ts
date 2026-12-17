import crypto from 'node:crypto';
import { CouponModel } from '../../database/models/index.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { readHyderabadPoint } from '../delivery/geo.js';
import { createDeliveryOtp, createOrderAccessToken } from '../operations/orderAccess.js';
import { evaluateSeafoodOrderPolicy } from '../operations/seafoodPolicy.js';
import type { StorefrontQuote } from './storefrontPricing.js';

const text = (value: unknown, max = 300): string => String(value ?? '').trim().slice(0, max);

/** Rupee view of a quote, so the checkout page can correct an outdated cart. */
export function toQuoteResponse(quote: StorefrontQuote) {
  return {
    lines: quote.lines.map((line) => ({ name: line.name, price: line.unitPricePaise / 100, qty: line.quantity })),
    couponCode: quote.couponCode,
    subtotal: quote.subtotalPaise / 100,
    discount: quote.discountPaise / 100,
    deliveryFee: quote.deliveryFeePaise / 100,
    total: quote.totalPaise / 100,
  };
}

/** True when the customer was shown a different total than the one we are about to charge. */
export function shownTotalDiffers(quote: StorefrontQuote, shownTotal: unknown): boolean {
  if (shownTotal === undefined || shownTotal === null) return false;
  return Math.round(Number(shownTotal) * 100) !== quote.totalPaise;
}

export function readWebsiteCustomer(body: Record<string, unknown>) {
  const customerName = text(body.customerName, 80);
  const customerPhone = String(body.customerPhone ?? '').replace(/\D/g, '').slice(-10);
  const line1 = text(body.address, 400);
  if (customerName.length < 2) throw new AppError('Please enter your full name', 400);
  if (!/^[6-9]\d{9}$/.test(customerPhone)) throw new AppError('Please enter a valid 10-digit mobile number', 400);
  if (line1.length < 4) throw new AppError('Please enter your delivery address', 400);
  return { customerName, customerPhone, line1, customerEmail: text(body.customerEmail, 120) || undefined };
}

const ACCEPT_MINUTES = 5;

/** Staff get this long to answer a new website order. After that it is only marked late, never cancelled. */
export const acceptDeadline = () => new Date(Date.now() + ACCEPT_MINUTES * 60 * 1000);

/** Counts a used coupon, so the usage limit set in the admin panel works for website orders too. */
export async function countCouponUse(couponCode: string | null | undefined) {
  if (couponCode) await CouponModel.updateOne({ code: couponCode }, { $inc: { usedCount: 1 } });
}

/** Everything both website order routes store, calculated on the server. Payment fields are left to the route. */
export async function buildWebsiteOrder(body: Record<string, unknown>, quote: StorefrontQuote, userId?: string) {
  const customer = readWebsiteCustomer(body);
  const pin = readHyderabadPoint(body.location);
  const seafoodPolicy = await evaluateSeafoodOrderPolicy(
    quote.lines.map((line) => ({
      productId: line.productId,
      name: line.name,
      category: line.category,
      sku: line.sku,
      qty: line.quantity,
      isFishPrebookEligible: line.isSeafood,
    }))
  );
  const items = quote.lines.map((line) => ({
    productId: line.productId,
    productName: line.name,
    variantSku: line.sku,
    weightGrams: line.weightGrams,
    weightLabel: line.weightLabel,
    cuttingStyleName: line.cut || 'Standard Cut',
    cuttingChargePaise: 0, // Already part of the unit price
    unitPricePaise: line.unitPricePaise,
    quantity: line.quantity,
    lineTotalPaise: line.lineTotalPaise,
  }));

  const orderNumber = `EN${Date.now().toString().slice(-6)}${crypto.randomInt(10, 100)}`;
  const deliveryOtp = createDeliveryOtp();

  return {
    seafoodPolicy,
    deliveryOtp,
    orderToken: createOrderAccessToken(orderNumber),
    document: {
      orderNumber,
      userId,
      customerName: customer.customerName,
      customerPhone: customer.customerPhone,
      customerEmail: customer.customerEmail,
      channel: 'WEBSITE' as const,
      items,
      address: {
        label: 'Home',
        recipientName: customer.customerName,
        phone: customer.customerPhone,
        line1: customer.line1,
        city: 'Hyderabad',
        state: 'Telangana',
        pincode: text(body.pincode, 6),
        ...(pin ? { ...pin, locationSource: 'PIN' as const } : {}),
      },
      deliveryDate: seafoodPolicy.hasSeafood ? seafoodPolicy.deliveryDate : new Date().toISOString().slice(0, 10),
      deliverySlotLabel: seafoodPolicy.hasSeafood
        ? seafoodPolicy.deliverySlotLabel
        : text(body.slotLabel, 120) || 'Same-Day Express (Within 180 mins)',
      deliveryZoneName: quote.zone.name,
      isFishPrebook: seafoodPolicy.hasSeafood,
      deliveryOtp,
      subtotalPaise: quote.subtotalPaise,
      discountPaise: quote.discountPaise,
      deliveryFeePaise: quote.deliveryFeePaise,
      walletUsedPaise: 0,
      totalPaise: quote.totalPaise,
      couponCode: quote.couponCode || undefined,
      customerNotes: text(body.customerNote, 500),
      internalNotes: seafoodPolicy.holdReason || undefined,
    },
  };
}
