import crypto from 'node:crypto';
import { Router } from 'express';
import { cartItemInputSchema, checkoutSchema } from '@elite/validation';
import { env } from '../../config/env.js';
import {
  ApprovalRequestModel,
  CartModel,
  CheckoutSessionModel,
  CouponModel,
  DeliverySlotModel,
  DeliveryZoneModel,
  FishPreBookingModel,
  InventoryMovementModel,
  InvoiceModel,
  LeadModel,
  OrderModel,
  PaymentModel,
  ProductModel,
  RefundModel,
  UserModel,
  WalletTransactionModel,
  WebhookEventModel,
} from '../../database/models/index.js';
import { emitRealtime } from '../../events/socket.js';
import { dispatchNotification } from '../platform/notificationDispatch.js';
import { optionalAuth, requireAuth, requirePermission } from '../../middlewares/auth.js';
import { recordAudit } from '../../middlewares/audit.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import { validateBody } from '../../middlewares/validate.js';
import { triggerAutomationEvent } from '../../queues/automationEngine.js';
import { createDeliveryOtp } from '../operations/orderAccess.js';
import { evaluateSeafoodOrderPolicy, isSeafoodItemLike } from '../operations/seafoodPolicy.js';
import {
  createRazorpayOrder,
  createRazorpayRefund,
  fetchRazorpayOrderPayments,
  getRazorpayMode,
  isRazorpayConfigured,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './razorpayService.js';
import { acceptDeadline, buildWebsiteOrder, countCouponUse, shownTotalDiffers, toQuoteResponse } from './storefrontOrder.js';
import { quoteStorefrontCart } from './storefrontPricing.js';

export const cartRouter = Router();
export const checkoutRouter = Router();
export const paymentsRouter = Router();

async function getOrCreateCart(userId?: string, sessionId?: string) {
  const filter = userId ? { userId } : { sessionId: sessionId || 'anon' };
  let cart = await CartModel.findOne(filter);
  if (!cart) {
    cart = await CartModel.create(filter);
  }
  return cart;
}

async function hydrateCart(cart: {
  items: Array<{
    productId: unknown;
    variantSku: string;
    cuttingStyleId?: string | null;
    cuttingStyleName?: string | null;
    cuttingChargePaise?: number | null;
    quantity: number;
  }>;
  couponCode?: string | null;
  pincode?: string | null;
}) {
  const hydratedItems: Array<{
    productId: string;
    variantSku: string;
    productName: string;
    slug: string;
    imageUrl: string;
    weightGrams: number;
    weightLabel: string;
    cuttingStyleId?: string;
    cuttingStyleName?: string;
    cuttingChargePaise: number;
    unitPricePaise: number;
    mrpPaise: number;
    quantity: number;
    lineTotalPaise: number;
    availableStock: number;
    taxPercent: number;
    isFishPrebookEligible: boolean;
  }> = [];

  let subtotalPaise = 0;
  let cuttingTotalPaise = 0;
  let taxPaise = 0;

  for (const item of cart.items) {
    const product = await ProductModel.findById(item.productId).lean();
    if (!product || product.deletedAt || product.status !== 'ACTIVE') continue;
    const variant = product.variants.find((v) => v.sku === item.variantSku);
    if (!variant) continue;

    const unitPricePaise = variant.discountPricePaise ?? variant.sellingPricePaise;
    let cuttingChargePaise = 0;
    let cuttingStyleName = item.cuttingStyleName;
    if (item.cuttingStyleId) {
      const rule = product.cuttingRules.find(
        (r) => String(r.cuttingStyleId) === item.cuttingStyleId || r.name === item.cuttingStyleId
      );
      if (rule && rule.isAvailable) {
        cuttingChargePaise = rule.extraChargePaise;
        cuttingStyleName = rule.name;
      }
    }

    const lineItemPaise = unitPricePaise * item.quantity;
    const lineCuttingPaise = cuttingChargePaise * item.quantity;
    const lineTotalPaise = lineItemPaise + lineCuttingPaise;
    subtotalPaise += lineItemPaise;
    cuttingTotalPaise += lineCuttingPaise;
    taxPaise += Math.round((lineTotalPaise * (product.taxPercent || 0)) / 100);

    hydratedItems.push({
      productId: String(product._id),
      variantSku: variant.sku,
      productName: product.name,
      slug: product.slug,
      imageUrl: product.primaryImage?.url || '',
      weightGrams: variant.weightGrams,
      weightLabel: variant.label,
      cuttingStyleId: item.cuttingStyleId || undefined,
      cuttingStyleName: cuttingStyleName || undefined,
      cuttingChargePaise,
      unitPricePaise,
      mrpPaise: variant.mrpPaise,
      quantity: item.quantity,
      lineTotalPaise,
      availableStock: Math.max(0, variant.stockQty - variant.reservedQty),
      taxPercent: product.taxPercent || 0,
      isFishPrebookEligible: Boolean(product.isFishPrebookEligible),
    });
  }

  let deliveryFeePaise = hydratedItems.length === 0 ? 0 : 3900;
  let zoneName = 'Standard Zone';
  if (hydratedItems.length > 0) {
    if (cart.pincode) {
      const zone = await DeliveryZoneModel.findOne({ pincodes: cart.pincode, isActive: true }).lean();
      if (zone) {
        zoneName = zone.name;
        deliveryFeePaise = subtotalPaise >= zone.freeDeliveryAbovePaise ? 0 : zone.deliveryFeePaise;
      }
    } else if (subtotalPaise >= 59900) {
      deliveryFeePaise = 0;
    }
  }

  let discountPaise = 0;
  if (cart.couponCode) {
    const coupon = await CouponModel.findOne({ code: cart.couponCode.toUpperCase(), isActive: true }).lean();
    if (coupon && (!coupon.expiresAt || coupon.expiresAt > new Date()) && subtotalPaise >= coupon.minOrderPaise) {
      if (coupon.discountType === 'PERCENTAGE') {
        discountPaise = Math.round((subtotalPaise * coupon.discountValue) / 100);
        if (coupon.maxDiscountPaise) discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
      } else if (coupon.discountType === 'FIXED') {
        discountPaise = Math.round(coupon.discountValue * 100);
      } else if (coupon.discountType === 'FREE_DELIVERY') {
        deliveryFeePaise = 0;
      }
    }
  }

  const totalPaise = Math.max(0, subtotalPaise + cuttingTotalPaise + deliveryFeePaise + taxPaise - discountPaise);

  return {
    items: hydratedItems,
    couponCode: cart.couponCode,
    pincode: cart.pincode,
    zoneName,
    subtotalPaise,
    cuttingTotalPaise,
    deliveryFeePaise,
    taxPaise,
    discountPaise,
    totalPaise,
    itemCount: hydratedItems.reduce((sum, i) => sum + i.quantity, 0),
  };
}

// ==================== CART ====================
cartRouter.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const sessionId = String(req.headers['x-cart-session'] || req.query.sessionId || 'anon');
    const cart = await getOrCreateCart(req.user?.id, sessionId);
    const hydrated = await hydrateCart(cart);
    res.json({ success: true, data: hydrated });
  })
);

cartRouter.post(
  '/items',
  optionalAuth,
  validateBody(cartItemInputSchema),
  asyncHandler(async (req, res) => {
    const sessionId = String(req.headers['x-cart-session'] || 'anon');
    const cart = await getOrCreateCart(req.user?.id, sessionId);
    const { productId, variantSku, cuttingStyleId, quantity } = req.body;

    const product = await ProductModel.findById(productId).lean();
    if (!product || product.status !== 'ACTIVE') throw new AppError('Product unavailable', 404);
    const variant = product.variants.find((v) => v.sku === variantSku);
    if (!variant) throw new AppError('Product variant not found', 404);
    if (variant.stockQty < quantity && !product.isFishPrebookEligible) {
      throw new AppError(`Only ${variant.stockQty} units available in stock`, 400);
    }

    const idx = cart.items.findIndex(
      (i) => String(i.productId) === productId && i.variantSku === variantSku && (i.cuttingStyleId || '') === (cuttingStyleId || '')
    );
    if (idx >= 0) {
      cart.items[idx].quantity += quantity;
    } else {
      const rule = product.cuttingRules.find((r) => String(r.cuttingStyleId) === cuttingStyleId || r.name === cuttingStyleId);
      cart.items.push({
        productId,
        variantSku,
        cuttingStyleId,
        cuttingStyleName: rule?.name,
        cuttingChargePaise: rule?.extraChargePaise || 0,
        quantity,
      });
    }
    await cart.save();
    res.json({ success: true, data: await hydrateCart(cart) });
  })
);

cartRouter.patch(
  '/items',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const sessionId = String(req.headers['x-cart-session'] || 'anon');
    const cart = await getOrCreateCart(req.user?.id, sessionId);
    const { productId, variantSku, cuttingStyleId, quantity } = req.body;

    const idx = cart.items.findIndex(
      (i) => String(i.productId) === productId && i.variantSku === variantSku && (i.cuttingStyleId || '') === (cuttingStyleId || '')
    );
    if (idx >= 0) {
      if (Number(quantity) <= 0) cart.items.splice(idx, 1);
      else cart.items[idx].quantity = Number(quantity);
      await cart.save();
    }
    res.json({ success: true, data: await hydrateCart(cart) });
  })
);

cartRouter.post(
  '/coupon',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const sessionId = String(req.headers['x-cart-session'] || 'anon');
    const cart = await getOrCreateCart(req.user?.id, sessionId);
    const code = String(req.body.code || '').trim().toUpperCase();

    if (!code) {
      cart.couponCode = undefined;
      await cart.save();
      res.json({ success: true, message: 'Coupon removed', data: await hydrateCart(cart) });
      return;
    }

    const coupon = await CouponModel.findOne({ code, isActive: true }).lean();
    if (!coupon) throw new AppError('Invalid or inactive coupon code', 400);
    if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new AppError('This coupon has expired', 400);
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) throw new AppError('Coupon usage limit reached', 400);

    cart.couponCode = code;
    await cart.save();
    res.json({ success: true, message: `Coupon ${code} applied`, data: await hydrateCart(cart) });
  })
);

cartRouter.post(
  '/merge',
  requireAuth,
  asyncHandler(async (req, res) => {
    const sessionId = String(req.body.sessionId || req.headers['x-cart-session'] || '');
    if (!sessionId) throw new AppError('sessionId required', 400);
    const guestCart = await CartModel.findOne({ sessionId, userId: null });
    const userCart = await getOrCreateCart(req.user!.id);
    if (guestCart && guestCart.items.length > 0) {
      for (const item of guestCart.items) {
        const existing = userCart.items.find((i) => String(i.productId) === String(item.productId) && i.variantSku === item.variantSku);
        if (existing) existing.quantity += item.quantity;
        else userCart.items.push(item);
      }
      await userCart.save();
      await guestCart.deleteOne();
    }
    res.json({ success: true, data: await hydrateCart(userCart) });
  })
);

// ==================== CHECKOUT ====================
// Track checkout progress & capture abandoned checkout drop-off leads
checkoutRouter.post(
  '/session',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const sessionId = String(req.headers['x-cart-session'] || req.body.sessionId || crypto.randomUUID());
    const { customerName, customerPhone, customerEmail, pincode, preferredDate, preferredSlotId, lastStep } = req.body;
    const cart = await getOrCreateCart(req.user?.id, sessionId);
    const hydrated = await hydrateCart(cart);

    const session = await CheckoutSessionModel.findOneAndUpdate(
      { sessionId },
      {
        userId: req.user?.id,
        customerName,
        customerPhone,
        customerEmail,
        pincode,
        preferredDate,
        preferredSlotId,
        lastStep: lastStep || 'CONTACT',
        cartValuePaise: hydrated.totalPaise,
        itemsSnapshot: hydrated.items,
        status: 'ACTIVE',
      },
      { upsert: true, new: true }
    );

    if (customerPhone && hydrated.items.length > 0) {
      await LeadModel.findOneAndUpdate(
        { phone: customerPhone, stage: { $in: ['NEW_LEAD', 'DROP_OFF'] } },
        {
          name: customerName || 'Website Visitor',
          phone: customerPhone,
          email: customerEmail,
          source: 'WEBSITE',
          stage: 'DROP_OFF',
          interestedProducts: hydrated.items.map((i) => `${i.productName} (${i.weightLabel})`),
          cartValuePaise: hydrated.totalPaise,
          preferredDeliveryDate: preferredDate,
          lastCheckoutStep: lastStep || 'CONTACT',
        },
        { upsert: true }
      );
    }

    res.json({ success: true, data: session });
  })
);

// POST /api/v1/checkout/place-order — Server-validated order creation with atomic stock deduction & idempotency
checkoutRouter.post(
  '/place-order',
  requireAuth,
  validateBody(checkoutSchema),
  asyncHandler(async (req, res) => {
    const sessionId = String(req.headers['x-cart-session'] || 'anon');
    const body = req.body;

    // 1. Idempotency check (prevent duplicate orders)
    if (body.idempotencyKey) {
      const existingOrder = await OrderModel.findOne({ idempotencyKey: body.idempotencyKey, userId: req.user!.id }).lean();
      if (existingOrder) {
        res.json({ success: true, message: 'Order already created', data: { order: existingOrder } });
        return;
      }
    }

    // 2. Validate serviceable pincode & zone
    const zone = await DeliveryZoneModel.findOne({ pincodes: body.address.pincode, isActive: true }).lean();
    if (!zone) throw new AppError(`Sorry, pincode ${body.address.pincode} is currently not serviceable`, 400);
    if (zone.holidays?.includes(body.deliveryDate)) {
      throw new AppError(`Delivery is closed on ${body.deliveryDate} in ${zone.name}`, 400);
    }

    // 3. Validate delivery slot capacity
    const slot = await DeliverySlotModel.findById(body.deliverySlotId);
    if (!slot || !slot.isActive || slot.isBlocked) throw new AppError('Selected delivery slot is unavailable', 400);
    const bookedForDate = slot.bookedCountByDate?.get(body.deliveryDate) || 0;
    if (bookedForDate >= slot.maxCapacity) {
      throw new AppError('Selected delivery slot is fully booked. Please choose another slot.', 400);
    }

    // 4. Hydrate cart from DB (never trust frontend prices)
    const cart = await getOrCreateCart(req.user?.id, sessionId);
    cart.pincode = body.address.pincode;
    if (body.couponCode) cart.couponCode = body.couponCode;
    const hydrated = await hydrateCart(cart);
    if (hydrated.items.length === 0) throw new AppError('Your cart is empty', 400);

    if (hydrated.subtotalPaise < zone.minOrderPaise) {
      throw new AppError(`Minimum order for ${zone.name} is ₹${Math.round(zone.minOrderPaise / 100)}`, 400);
    }

    if (body.paymentMethod === 'COD') {
      if (!zone.codEnabled) throw new AppError('Cash on Delivery is not available in this zone', 400);
      if (hydrated.totalPaise > zone.codMaxOrderPaise) {
        throw new AppError(`COD is allowed up to ₹${Math.round(zone.codMaxOrderPaise / 100)} in this zone`, 400);
      }
    }

    // 5. Evaluate daily 10:00 PM seafood cutoff & backend product availability
    const seafoodPolicy = await evaluateSeafoodOrderPolicy(hydrated.items);

    // Atomic stock deduction (for available items; unavailable seafood places order ON_HOLD instead of hard-failing)
    const deducted: Array<{ productId: string; variantSku: string; qty: number }> = [];
    try {
      for (const item of hydrated.items) {
        const isSeafood = isSeafoodItemLike(item);
        if (isSeafood && (seafoodPolicy.recommendedStatus === 'ON_HOLD' || body.isFishPrebook)) continue;
        const result = await ProductModel.findOneAndUpdate(
          {
            _id: item.productId,
            variants: { $elemMatch: { sku: item.variantSku, stockQty: { $gte: item.quantity } } },
          },
          { $inc: { 'variants.$.stockQty': -item.quantity } },
          { new: true }
        );
        if (!result) {
          throw new AppError(`Insufficient stock for ${item.productName} (${item.weightLabel})`, 409);
        }
        deducted.push({ productId: item.productId, variantSku: item.variantSku, qty: item.quantity });
        const updatedVar = result.variants.find((v) => v.sku === item.variantSku);
        await InventoryMovementModel.create({
          productId: item.productId,
          variantSku: item.variantSku,
          type: 'SALE',
          deltaQty: -item.quantity,
          balanceAfter: updatedVar?.stockQty ?? 0,
          referenceType: 'ORDER',
          reason: 'Online checkout',
        });
      }
    } catch (err) {
      // Rollback any already-deducted items
      for (const d of deducted) {
        await ProductModel.updateOne(
          { _id: d.productId, 'variants.sku': d.variantSku },
          { $inc: { 'variants.$.stockQty': d.qty } }
        );
      }
      throw err;
    }

    // 6. Optional wallet redemption
    let walletUsedPaise = 0;
    if (req.user && body.useWalletPaise > 0) {
      const user = await UserModel.findById(req.user.id);
      if (user && user.walletBalancePaise > 0) {
        walletUsedPaise = Math.min(body.useWalletPaise, user.walletBalancePaise, hydrated.totalPaise);
        user.walletBalancePaise -= walletUsedPaise;
        await user.save();
        await WalletTransactionModel.create({
          userId: user._id,
          type: 'DEBIT',
          source: 'ORDER_REDEMPTION',
          amountPaise: walletUsedPaise,
          balanceAfterPaise: user.walletBalancePaise,
          note: 'Applied at checkout',
        });
      }
    }

    const finalTotalPaise = Math.max(0, hydrated.totalPaise - walletUsedPaise);
    const isOnlinePay = body.paymentMethod !== 'COD' && finalTotalPaise > 0;
    const orderNumber = `EN${Date.now().toString().slice(-6)}${crypto.randomInt(10, 99)}`;
    const deliveryOtp = createDeliveryOtp();

    const initialStatus = isOnlinePay
      ? 'PAYMENT_PENDING'
      : seafoodPolicy.hasSeafood
        ? seafoodPolicy.recommendedStatus
        : body.isFishPrebook
          ? 'PRE_BOOKED'
          : 'NEW';
    const paymentStatus = isOnlinePay ? 'PENDING' : 'COD_PENDING';
    const finalDeliveryDate = seafoodPolicy.hasSeafood ? seafoodPolicy.deliveryDate : body.deliveryDate;
    const finalDeliverySlotLabel = seafoodPolicy.hasSeafood
      ? `${seafoodPolicy.deliveryDate} · ${seafoodPolicy.deliverySlotLabel}`
      : `${body.deliveryDate} · ${slot.label}`;
    const initialNote = seafoodPolicy.hasSeafood
      ? seafoodPolicy.holdReason ||
        `Seafood order auto-accepted before ${seafoodPolicy.cutoffLabel} cutoff for Tomorrow Morning (8:00 AM – 12:00 PM) delivery`
      : 'Order placed';

    const order = await OrderModel.create({
      orderNumber,
      idempotencyKey: body.idempotencyKey,
      userId: req.user?.id,
      acceptBy: initialStatus === 'PAYMENT_PENDING' ? undefined : acceptDeadline(),
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      customerEmail: body.customerEmail || undefined,
      channel: 'WEBSITE',
      status: initialStatus,
      paymentStatus,
      paymentMethod: body.paymentMethod,
      items: hydrated.items.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        variantSku: i.variantSku,
        weightGrams: i.weightGrams,
        weightLabel: i.weightLabel,
        cuttingStyleName: i.cuttingStyleName,
        cuttingChargePaise: i.cuttingChargePaise,
        unitPricePaise: i.unitPricePaise,
        quantity: i.quantity,
        lineTotalPaise: i.lineTotalPaise,
      })),
      address: body.address,
      deliveryDate: finalDeliveryDate,
      deliverySlotId: String(slot._id),
      deliverySlotLabel: finalDeliverySlotLabel,
      deliveryZoneName: zone.name,
      isFishPrebook: Boolean(body.isFishPrebook || seafoodPolicy.hasSeafood),
      deliveryOtp,
      subtotalPaise: hydrated.subtotalPaise,
      cuttingTotalPaise: hydrated.cuttingTotalPaise,
      deliveryFeePaise: hydrated.deliveryFeePaise,
      taxPaise: hydrated.taxPaise,
      discountPaise: hydrated.discountPaise,
      walletUsedPaise,
      totalPaise: finalTotalPaise,
      couponCode: hydrated.couponCode,
      customerNotes: body.notes,
      internalNotes: seafoodPolicy.holdReason || undefined,
      statusHistory: [{ status: initialStatus, note: initialNote, actorName: body.customerName }],
    });

    // Reserve slot capacity
    slot.bookedCountByDate.set(finalDeliveryDate, bookedForDate + 1);
    await slot.save();

    // Create Fish Pre-Booking records if applicable
    if (order.isFishPrebook) {
      for (const item of hydrated.items.filter((i) => isSeafoodItemLike(i))) {
        await FishPreBookingModel.create({
          orderId: order._id,
          orderNumber: order.orderNumber,
          productId: item.productId,
          productName: item.productName,
          weightGrams: item.weightGrams * item.quantity,
          cuttingStyle: item.cuttingStyleName,
          deliveryDate: finalDeliveryDate,
          slotLabel: finalDeliverySlotLabel,
          supplyStatus: seafoodPolicy.recommendedStatus === 'ACCEPTED' ? 'CONFIRMED_SUPPLY' : 'SUPPLY_SHORTAGE',
          notes: seafoodPolicy.holdReason || undefined,
        });
      }
    }

    // Increment coupon usage
    if (hydrated.couponCode) {
      await CouponModel.updateOne({ code: hydrated.couponCode }, { $inc: { usedCount: 1 } });
    }

    // Create Invoice
    await InvoiceModel.create({
      invoiceNumber: `INV-${order.orderNumber}`,
      orderId: order._id,
      customerName: order.customerName,
      subtotalPaise: order.subtotalPaise + order.cuttingTotalPaise,
      taxPaise: order.taxPaise,
      totalPaise: order.totalPaise,
    });

    // Mark checkout session & drop-off lead converted
    await CheckoutSessionModel.updateOne({ sessionId }, { status: 'CONVERTED' });
    await LeadModel.updateMany(
      { phone: body.customerPhone, stage: { $in: ['NEW_LEAD', 'DROP_OFF', 'CONTACTED'] } },
      { stage: 'CONVERTED', convertedOrderId: order._id }
    );

    // Clear cart
    cart.items.splice(0, cart.items.length);
    cart.couponCode = undefined;
    await cart.save();

    // Prepare Razorpay payment order if online payment
    let paymentOrder: { providerOrderId: string; amountPaise: number; currency: string; keyId: string; mode: string } | null = null;
    if (isOnlinePay) {
      const rzpOrder = await createRazorpayOrder({
        amountPaise: finalTotalPaise,
        currency: 'INR',
        receipt: order.orderNumber,
        notes: {
          orderNumber: order.orderNumber,
          customerPhone: order.customerPhone,
          channel: 'WEBSITE',
        },
      });
      await PaymentModel.create({
        orderId: order._id,
        orderNumber: order.orderNumber,
        provider: 'RAZORPAY',
        providerOrderId: rzpOrder.id,
        amountPaise: finalTotalPaise,
        currency: rzpOrder.currency || 'INR',
        method: body.paymentMethod,
        status: 'CREATED',
        rawMeta: rzpOrder,
      });
      paymentOrder = {
        providerOrderId: rzpOrder.id,
        amountPaise: rzpOrder.amount,
        currency: rzpOrder.currency || 'INR',
        keyId: env.razorpayKeyId,
        mode: getRazorpayMode(),
      };
    }

    emitRealtime('order:created', { orderNumber: order.orderNumber, status: order.status, totalPaise: order.totalPaise }, 'admin');
    await Promise.allSettled([
      dispatchNotification({
        targetRole: 'ADMIN',
        eventType: 'ORDER_CREATED',
        title: `New Order #${order.orderNumber} (₹${Math.round(order.totalPaise / 100)})`,
        body: `${order.customerName} placed a ${order.paymentMethod} order • ${order.deliverySlotLabel}`,
        url: '/order-board',
        orderNumber: order.orderNumber,
      }),
      dispatchNotification({
        targetRole: 'CUSTOMER',
        userId: order.userId ? String(order.userId) : undefined,
        phone: order.customerPhone,
        orderNumber: order.orderNumber,
        eventType: 'ORDER_CREATED',
        title: order.status === 'ON_HOLD' ? `Seafood Pre-Book Held (#${order.orderNumber})` : `Order Confirmed #${order.orderNumber}`,
        body:
          order.status === 'ON_HOLD'
            ? `Order #${order.orderNumber} placed on stock hold for confirmation.`
            : `We received your fresh order (${order.deliverySlotLabel}). Track live updates anytime.`,
        url: '/orders',
      }),
      triggerAutomationEvent('ORDER_CREATED', {
        entityId: String(order._id),
        userId: order.userId ? String(order.userId) : undefined,
        recipient: order.customerPhone,
        summary: `New order ${order.orderNumber} placed for ₹${Math.round(order.totalPaise / 100)}`,
      }),
    ]);

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: { order, paymentOrder },
    });
  })
);

// ==================== PAYMENTS & RAZORPAY VERIFICATION ====================
async function finalizeCapturedPayment(
  payment: InstanceType<typeof PaymentModel>,
  razorpayPaymentId: string,
  opts: { via: 'checkout_verify' | 'webhook'; method?: string; rawMeta?: unknown }
) {
  const wasAlreadyCaptured = payment.status === 'CAPTURED';
  if (!wasAlreadyCaptured) {
    payment.providerPaymentId = razorpayPaymentId || payment.providerPaymentId;
    payment.status = 'CAPTURED';
  }
  if (opts.via === 'checkout_verify') payment.signatureVerified = true;
  if (opts.via === 'webhook') payment.webhookVerified = true;
  if (opts.method) payment.method = opts.method.toUpperCase();
  if (opts.rawMeta) payment.rawMeta = opts.rawMeta;
  await payment.save();

  const order = await OrderModel.findById(payment.orderId);
  if (!order) return null;

  let seafoodPolicy: Awaited<ReturnType<typeof evaluateSeafoodOrderPolicy>> | null = null;
  const hadPendingStatus = order.status === 'PAYMENT_PENDING';

  order.paymentStatus = 'PAID';
  if (hadPendingStatus) {
    order.acceptBy = acceptDeadline();
    if (order.isFishPrebook) {
      seafoodPolicy = await evaluateSeafoodOrderPolicy(
        order.items.map((it) => ({
          id: String(it.productId),
          name: it.productName,
          category: isSeafoodItemLike(it) ? 'seafood' : undefined,
        }))
      );
      order.status = seafoodPolicy.recommendedStatus;
      order.deliveryDate = seafoodPolicy.deliveryDate;
      order.deliverySlotLabel = seafoodPolicy.deliverySlotLabel;
      order.internalNotes = seafoodPolicy.holdReason || order.internalNotes;
      order.statusHistory.push({
        status: order.status,
        note:
          seafoodPolicy.holdReason ||
          `Online payment captured (${opts.via === 'webhook' ? 'Webhook' : 'Razorpay'}) — auto-accepted for Tomorrow Morning (8:00 AM – 12:00 PM)`,
        actorName: 'Razorpay',
      });
    } else {
      order.status = 'NEW';
      order.statusHistory.push({
        status: 'NEW',
        note: `Online payment verified via ${opts.via === 'webhook' ? 'Razorpay Webhook' : 'Razorpay Checkout'}`,
        actorName: 'Razorpay',
      });
    }
  }
  await order.save();
  // Orders from /checkout/place-order (they have a slot id) already counted their coupon when they were created.
  if (hadPendingStatus && !order.deliverySlotId) await countCouponUse(order.couponCode);

  if (order.isFishPrebook) {
    const existingPrebookCount = await FishPreBookingModel.countDocuments({ orderId: order._id });
    if (existingPrebookCount === 0) {
      const confirmed = order.status === 'ACCEPTED';
      for (const item of order.items) {
        if (!isSeafoodItemLike(item)) continue;
        await FishPreBookingModel.create({
          orderId: order._id,
          orderNumber: order.orderNumber,
          productId: item.productId,
          productName: item.productName,
          weightGrams: item.weightGrams * item.quantity,
          cuttingStyle: item.cuttingStyleName,
          deliveryDate: order.deliveryDate,
          slotLabel: order.deliverySlotLabel,
          supplyStatus: confirmed ? 'CONFIRMED_SUPPLY' : 'SUPPLY_SHORTAGE',
        });
      }
    }
  }

  const existingInvoice = await InvoiceModel.findOne({ orderId: order._id }).lean();
  if (!existingInvoice) {
    await InvoiceModel.create({
      invoiceNumber: `INV-${order.orderNumber}`,
      orderId: order._id,
      customerName: order.customerName,
      subtotalPaise: order.subtotalPaise + order.cuttingTotalPaise,
      taxPaise: order.taxPaise,
      totalPaise: order.totalPaise,
    });
  }

  if (hadPendingStatus) {
    emitRealtime(
      'order:created',
      { orderNumber: order.orderNumber, status: order.status, totalPaise: order.totalPaise, paymentStatus: order.paymentStatus },
      'admin'
    );
    await Promise.allSettled([
      dispatchNotification({
        targetRole: 'ADMIN',
        eventType: 'ORDER_PAID',
        title: `Paid Order #${order.orderNumber} (₹${Math.round(order.totalPaise / 100)})`,
        body: `${order.customerName} completed Razorpay payment • ${order.status}`,
        url: '/order-board',
        orderNumber: order.orderNumber,
      }),
      dispatchNotification({
        targetRole: 'CUSTOMER',
        userId: order.userId ? String(order.userId) : undefined,
        phone: order.customerPhone,
        orderNumber: order.orderNumber,
        eventType: 'ORDER_PAID',
        title: `Payment Verified • Order #${order.orderNumber}`,
        body: `Your Razorpay payment is confirmed! Delivery slot: ${order.deliverySlotLabel}.`,
        url: '/orders',
      }),
      triggerAutomationEvent('ORDER_CREATED', {
        entityId: String(order._id),
        userId: order.userId ? String(order.userId) : undefined,
        recipient: order.customerPhone,
        summary: `Paid order ${order.orderNumber} received for ₹${Math.round(order.totalPaise / 100)}`,
      }),
    ]);
  } else {
    emitRealtime(
      'order:updated',
      { orderNumber: order.orderNumber, status: order.status, paymentStatus: order.paymentStatus },
      'admin'
    );
    emitRealtime(
      'order:updated',
      { orderNumber: order.orderNumber, status: order.status, paymentStatus: order.paymentStatus },
      `order:${order.orderNumber}`
    );
  }

  return { order, seafoodPolicy };
}

paymentsRouter.get(
  '/razorpay/config',
  (_req, res) => {
    res.json({
      success: true,
      data: {
        configured: isRazorpayConfigured(),
        keyId: env.razorpayKeyId || '',
        mode: getRazorpayMode(),
        currency: 'INR',
        webhookConfigured: Boolean(env.razorpayWebhookSecret?.trim()),
      },
    });
  }
);

paymentsRouter.post(
  '/razorpay/create-order',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const existingOrderNumber = body.orderNumber ? String(body.orderNumber).toUpperCase() : '';

    if (existingOrderNumber) {
      const existingOrder = await OrderModel.findOne({ orderNumber: existingOrderNumber, userId: req.user!.id });
      if (existingOrder) {
        if (existingOrder.paymentStatus === 'PAID') {
          throw new AppError('This order has already been paid', 409);
        }
        if (existingOrder.status !== 'PAYMENT_PENDING') {
          throw new AppError('This order is not waiting for an online payment', 409);
        }
        const rzpOrder = await createRazorpayOrder({
          amountPaise: existingOrder.totalPaise,
          currency: 'INR',
          receipt: existingOrder.orderNumber,
          notes: {
            orderNumber: existingOrder.orderNumber,
            customerPhone: existingOrder.customerPhone,
          },
        });
        await PaymentModel.create({
          orderId: existingOrder._id,
          orderNumber: existingOrder.orderNumber,
          provider: 'RAZORPAY',
          providerOrderId: rzpOrder.id,
          amountPaise: existingOrder.totalPaise,
          currency: rzpOrder.currency || 'INR',
          method: 'RAZORPAY',
          status: 'CREATED',
          rawMeta: rzpOrder,
        });
        res.status(201).json({
          success: true,
          data: {
            orderId: String(existingOrder._id),
            orderNumber: existingOrder.orderNumber,
            razorpayOrderId: rzpOrder.id,
            amountPaise: rzpOrder.amount,
            currency: rzpOrder.currency || 'INR',
            keyId: env.razorpayKeyId,
            mode: getRazorpayMode(),
          },
        });
        return;
      }
      throw new AppError('Order not found', 404);
    }

    // Amounts come from the admin catalog. Prices and totals sent by the browser are never charged.
    const quote = await quoteStorefrontCart({ items: body.items, pincode: body.pincode, coupon: body.coupon });
    if (shownTotalDiffers(quote, body.total)) {
      res.status(409).json({
        success: false,
        code: 'PRICE_CHANGED',
        message: 'Prices in your cart were updated. Please review the new total and try again.',
        data: { quote: toQuoteResponse(quote) },
      });
      return;
    }

    const { document, seafoodPolicy, deliveryOtp, orderToken } = await buildWebsiteOrder(body, quote, req.user!.id);
    const { orderNumber, totalPaise } = document;

    const order = await OrderModel.create({
      ...document,
      status: 'PAYMENT_PENDING',
      paymentStatus: 'PENDING',
      paymentMethod: 'RAZORPAY',
      statusHistory: [
        {
          status: 'PAYMENT_PENDING',
          note: 'Awaiting Razorpay online payment confirmation',
          actorName: document.customerName,
        },
      ],
    });

    const rzpOrder = await createRazorpayOrder({
      amountPaise: totalPaise,
      currency: 'INR',
      receipt: orderNumber,
      notes: {
        orderNumber,
        customerPhone: order.customerPhone,
        pincode: String(body.pincode || ''),
      },
    });

    await PaymentModel.create({
      orderId: order._id,
      orderNumber,
      provider: 'RAZORPAY',
      providerOrderId: rzpOrder.id,
      amountPaise: totalPaise,
      currency: rzpOrder.currency || 'INR',
      method: 'RAZORPAY',
      status: 'CREATED',
      rawMeta: rzpOrder,
    });

    res.status(201).json({
      success: true,
      data: {
        orderId: String(order._id),
        orderNumber,
        orderToken,
        deliveryOtp,
        quote: toQuoteResponse(quote),
        razorpayOrderId: rzpOrder.id,
        amountPaise: rzpOrder.amount,
        currency: rzpOrder.currency || 'INR',
        keyId: env.razorpayKeyId,
        mode: getRazorpayMode(),
        seafoodPolicy,
      },
    });
  })
);

paymentsRouter.post(
  '/razorpay/verify',
  asyncHandler(async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new AppError('Missing Razorpay verification fields', 400);
    }

    const payment = await PaymentModel.findOne({ providerOrderId: razorpay_order_id });
    if (!payment) throw new AppError('Payment record not found', 404);

    const valid = verifyRazorpayPaymentSignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });

    if (!valid) {
      if (payment.status === 'CAPTURED') throw new AppError('Invalid Razorpay payment signature', 400);
      payment.status = 'FAILED';
      await payment.save();
      await OrderModel.updateOne(
        { _id: payment.orderId, paymentStatus: 'PENDING' },
        {
          $set: { paymentStatus: 'FAILED' },
          $push: {
            statusHistory: { status: 'PAYMENT_PENDING', note: 'Razorpay signature verification failed', actorName: 'System' },
          },
        }
      );
      throw new AppError('Invalid Razorpay payment signature', 400);
    }

    if (payment.status === 'CAPTURED' && payment.signatureVerified) {
      const order = await OrderModel.findById(payment.orderId).lean();
      res.json({ success: true, message: 'Payment already verified', data: { payment, order } });
      return;
    }

    const finalized = await finalizeCapturedPayment(payment, razorpay_payment_id, {
      via: 'checkout_verify',
      rawMeta: { razorpay_order_id, razorpay_payment_id },
    });

    res.json({
      success: true,
      message: 'Payment verified successfully',
      data: {
        payment,
        order: finalized?.order || null,
        seafoodPolicy: finalized?.seafoodPolicy || null,
      },
    });
  })
);

paymentsRouter.post(
  '/razorpay/failure',
  asyncHandler(async (req, res) => {
    const { razorpay_order_id, reason, code } = req.body || {};
    if (!razorpay_order_id) {
      res.json({ success: true, message: 'No order reference to update' });
      return;
    }
    const payment = await PaymentModel.findOne({ providerOrderId: String(razorpay_order_id) });
    if (!payment || payment.status === 'CAPTURED') {
      res.json({ success: true, message: 'Ignored failure update for finalized payment' });
      return;
    }
    payment.status = 'FAILED';
    payment.rawMeta = { ...(typeof payment.rawMeta === 'object' && payment.rawMeta ? payment.rawMeta : {}), failure: { reason, code } };
    await payment.save();

    const order = await OrderModel.findById(payment.orderId);
    if (order && order.paymentStatus === 'PENDING') {
      order.paymentStatus = 'FAILED';
      order.statusHistory.push({
        status: order.status,
        note: `Online payment failed/cancelled: ${reason || 'Customer aborted checkout'}`,
        actorName: 'Razorpay',
      });
      await order.save();
      emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status, paymentStatus: order.paymentStatus }, 'admin');
    }

    res.json({ success: true, message: 'Payment failure recorded' });
  })
);

// POST /api/v1/payments/webhook/razorpay
paymentsRouter.post(
  '/webhook/razorpay',
  asyncHandler(async (req, res) => {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const secretConfigured = Boolean(env.razorpayWebhookSecret?.trim());
    const rawBody = (req as { rawBody?: Buffer }).rawBody || Buffer.from(JSON.stringify(req.body || {}));
    // A webhook can mark an order PAID, so an unsigned one is never accepted, not even in development.
    if (!secretConfigured) {
      throw new AppError('RAZORPAY_WEBHOOK_SECRET is not configured', 503);
    }
    const verified = verifyRazorpayWebhookSignature(rawBody, signature);
    if (!verified) {
      throw new AppError('Invalid Razorpay webhook signature', 400);
    }

    const eventType = String(req.body?.event || 'unknown');
    const eventId = String(req.headers['x-razorpay-event-id'] || crypto.randomUUID());
    const existing = await WebhookEventModel.findOne({ eventId });
    if (existing) {
      res.json({ success: true, message: 'Duplicate webhook ignored' });
      return;
    }

    const webhookLog = await WebhookEventModel.create({
      provider: 'RAZORPAY',
      eventId,
      eventType,
      verified,
      processed: false,
      payload: req.body,
    });

    const paymentEntity = req.body?.payload?.payment?.entity;
    const orderEntity = req.body?.payload?.order?.entity;
    const refundEntity = req.body?.payload?.refund?.entity;
    const providerOrderId = paymentEntity?.order_id || orderEntity?.id;
    const providerPaymentId = paymentEntity?.id || refundEntity?.payment_id;

    try {
      if (eventType === 'payment.authorized' && providerOrderId) {
        const payment = await PaymentModel.findOne({ providerOrderId });
        if (payment && payment.status === 'CREATED') {
          payment.providerPaymentId = providerPaymentId || payment.providerPaymentId;
          payment.status = 'AUTHORIZED';
          payment.webhookVerified = verified;
          payment.method = paymentEntity?.method ? String(paymentEntity.method).toUpperCase() : payment.method;
          await payment.save();
          await OrderModel.updateOne({ _id: payment.orderId, paymentStatus: 'PENDING' }, { $set: { paymentStatus: 'AUTHORIZED' } });
        }
      } else if ((eventType === 'payment.captured' || eventType === 'order.paid') && providerOrderId) {
        const payment = await PaymentModel.findOne({ providerOrderId });
        if (payment) {
          await finalizeCapturedPayment(payment, providerPaymentId || '', {
            via: 'webhook',
            method: paymentEntity?.method,
            rawMeta: req.body?.payload,
          });
        }
      } else if (eventType === 'payment.failed' && providerOrderId) {
        const payment = await PaymentModel.findOne({ providerOrderId });
        if (payment && payment.status !== 'CAPTURED') {
          payment.status = 'FAILED';
          payment.webhookVerified = verified;
          payment.providerPaymentId = providerPaymentId || payment.providerPaymentId;
          payment.rawMeta = paymentEntity;
          await payment.save();
          await OrderModel.updateOne(
            { _id: payment.orderId, paymentStatus: { $in: ['PENDING', 'AUTHORIZED'] } },
            {
              $set: { paymentStatus: 'FAILED' },
              $push: {
                statusHistory: {
                  status: 'PAYMENT_PENDING',
                  note: `Webhook payment.failed: ${paymentEntity?.error_description || 'Payment failed'}`,
                  actorName: 'Razorpay Webhook',
                },
              },
            }
          );
        }
      } else if ((eventType === 'refund.created' || eventType === 'refund.processed') && refundEntity?.id) {
        const payment = providerPaymentId ? await PaymentModel.findOne({ providerPaymentId }) : null;
        if (payment) {
          const isProcessed = eventType === 'refund.processed' || refundEntity.status === 'processed';
          if (isProcessed) {
            payment.status = 'REFUNDED';
            await payment.save();
            const order = await OrderModel.findById(payment.orderId);
            if (order) {
              order.paymentStatus = Number(refundEntity.amount || 0) >= order.totalPaise ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
              order.statusHistory.push({
                status: order.status,
                note: `Razorpay refund ${refundEntity.id} processed`,
                actorName: 'Razorpay Webhook',
              });
              await order.save();
            }
          }
          await RefundModel.updateOne(
            { orderId: payment.orderId, providerRefundId: refundEntity.id },
            {
              $set: {
                paymentId: payment._id,
                amountPaise: Number(refundEntity.amount || payment.amountPaise),
                status: isProcessed ? 'PROCESSED' : 'INITIATED',
                reason: refundEntity?.notes?.reason || 'Razorpay refund',
              },
            },
            { upsert: true }
          );
        }
      }

      webhookLog.processed = true;
      await webhookLog.save();
    } catch (err) {
      webhookLog.error = err instanceof Error ? err.message : 'Webhook processing failed';
      await webhookLog.save();
      throw err;
    }

    res.json({ success: true, message: 'Webhook processed', eventType, verified });
  })
);

paymentsRouter.get(
  '/transactions',
  requireAuth,
  requirePermission('payments:view', 'orders:view'),
  asyncHandler(async (_req, res) => {
    const [payments, refunds, codOrders] = await Promise.all([
      PaymentModel.find().sort({ createdAt: -1 }).limit(100).lean(),
      RefundModel.find().populate('orderId', 'orderNumber customerName').sort({ createdAt: -1 }).limit(50).lean(),
      OrderModel.find({ paymentMethod: 'COD' }).select('orderNumber customerName totalPaise paymentStatus codCollectedPaise codHandedOver riderName createdAt').sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    res.json({ success: true, data: { payments, refunds, codOrders } });
  })
);

// GET /api/v1/payments/recon — Unified Order List & Razorpay / COD Reconciliation Ledger
paymentsRouter.get(
  '/recon',
  requireAuth,
  requirePermission('payments:view', 'orders:view'),
  asyncHandler(async (req, res) => {
    const limit = Math.min(250, Math.max(20, Number(req.query.limit || 150)));
    const [orders, payments, refunds, invoices, recentWebhooks] = await Promise.all([
      OrderModel.find().sort({ createdAt: -1 }).limit(limit).lean(),
      PaymentModel.find().sort({ createdAt: -1 }).limit(300).lean(),
      RefundModel.find().sort({ createdAt: -1 }).limit(100).lean(),
      InvoiceModel.find().select('orderId invoiceNumber issuedAt').lean(),
      WebhookEventModel.find({ provider: 'RAZORPAY' })
        .select('eventId eventType verified processed error createdAt')
        .sort({ createdAt: -1 })
        .limit(25)
        .lean(),
    ]);

    const paymentByOrderId = new Map<string, (typeof payments)[number]>();
    for (const p of payments) {
      const oid = String(p.orderId);
      const existing = paymentByOrderId.get(oid);
      if (!existing || (existing.status !== 'CAPTURED' && p.status === 'CAPTURED')) {
        paymentByOrderId.set(oid, p);
      }
    }

    const refundByOrderId = new Map<string, (typeof refunds)[number]>();
    for (const r of refunds) {
      const oid = String(r.orderId);
      if (!refundByOrderId.has(oid)) refundByOrderId.set(oid, r);
    }

    const invoiceByOrderId = new Map<string, string>();
    for (const inv of invoices) {
      invoiceByOrderId.set(String(inv.orderId), inv.invoiceNumber);
    }

    const rows = orders.map((order) => {
      const oid = String(order._id);
      const pay = paymentByOrderId.get(oid) || null;
      const refund = refundByOrderId.get(oid) || null;
      const invoiceNumber = invoiceByOrderId.get(oid) || null;

      let reconState:
        | 'MATCHED'
        | 'MISMATCH'
        | 'AWAITING_CAPTURE'
        | 'FAILED'
        | 'COD_PENDING'
        | 'COD_COLLECTED'
        | 'REFUNDED'
        | 'MANUAL_PAID' = 'MATCHED';

      if (order.paymentStatus === 'REFUNDED' || order.paymentStatus === 'PARTIALLY_REFUNDED' || refund) {
        reconState = 'REFUNDED';
      } else if (order.paymentMethod === 'COD') {
        reconState =
          order.paymentStatus === 'COD_COLLECTED' || order.codHandedOver ? 'COD_COLLECTED' : 'COD_PENDING';
      } else if (order.paymentMethod === 'RAZORPAY') {
        if (pay?.status === 'CAPTURED' && order.paymentStatus === 'PAID') {
          reconState = 'MATCHED';
        } else if (pay?.status === 'CAPTURED' && order.paymentStatus !== 'PAID') {
          reconState = 'MISMATCH';
        } else if (order.paymentStatus === 'PAID' && (!pay || pay.status !== 'CAPTURED')) {
          reconState = pay ? 'MISMATCH' : 'MANUAL_PAID';
        } else if (pay?.status === 'AUTHORIZED' || pay?.status === 'CREATED' || order.paymentStatus === 'PENDING' || order.paymentStatus === 'AUTHORIZED') {
          reconState = 'AWAITING_CAPTURE';
        } else if (pay?.status === 'FAILED' || order.paymentStatus === 'FAILED') {
          reconState = 'FAILED';
        } else {
          reconState = 'MISMATCH';
        }
      } else {
        reconState = order.paymentStatus === 'PAID' ? 'MATCHED' : 'AWAITING_CAPTURE';
      }

      return {
        _id: oid,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        channel: order.channel,
        orderStatus: order.status,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        totalPaise: Number(order.totalPaise || 0),
        codCollectedPaise: Number(order.codCollectedPaise || 0),
        codHandedOver: Boolean(order.codHandedOver),
        riderName: order.riderName || null,
        invoiceNumber,
        razorpayOrderId: pay?.providerOrderId || null,
        razorpayPaymentId: pay?.providerPaymentId || null,
        gatewayStatus: pay?.status || null,
        gatewayMethod: pay?.method || null,
        signatureVerified: Boolean(pay?.signatureVerified),
        webhookVerified: Boolean(pay?.webhookVerified),
        refundStatus: refund?.status || null,
        refundAmountPaise: refund?.amountPaise || 0,
        reconState,
        createdAt: order.createdAt,
      };
    });

    const summary = {
      totalOrders: rows.length,
      grossValuePaise: rows.reduce((s, r) => s + r.totalPaise, 0),
      onlineCapturedPaise: rows
        .filter((r) => r.reconState === 'MATCHED' || r.reconState === 'MANUAL_PAID')
        .reduce((s, r) => s + r.totalPaise, 0),
      codCollectedPaise: rows.filter((r) => r.reconState === 'COD_COLLECTED').reduce((s, r) => s + r.totalPaise, 0),
      codPendingPaise: rows.filter((r) => r.reconState === 'COD_PENDING').reduce((s, r) => s + r.totalPaise, 0),
      awaitingCaptureCount: rows.filter((r) => r.reconState === 'AWAITING_CAPTURE').length,
      failedCount: rows.filter((r) => r.reconState === 'FAILED').length,
      mismatchCount: rows.filter((r) => r.reconState === 'MISMATCH').length,
      refundedCount: rows.filter((r) => r.reconState === 'REFUNDED').length,
      matchedCount: rows.filter((r) => r.reconState === 'MATCHED' || r.reconState === 'MANUAL_PAID').length,
    };

    res.json({
      success: true,
      data: {
        summary,
        rows,
        recentWebhooks,
        razorpay: {
          configured: isRazorpayConfigured(),
          mode: getRazorpayMode(),
          webhookConfigured: Boolean(env.razorpayWebhookSecret?.trim()),
          webhookUrl: `${env.apiPublicUrl}/api/v1/payments/webhook/razorpay`,
        },
      },
    });
  })
);

// POST /api/v1/payments/recon/:orderId/sync — Fetch live payment status from Razorpay API & reconcile
paymentsRouter.post(
  '/recon/:orderId/sync',
  requireAuth,
  requirePermission('orders:edit', 'payments:view'),
  asyncHandler(async (req, res) => {
    const order = await OrderModel.findById(req.params.orderId);
    if (!order) throw new AppError('Order not found', 404);

    const payment = await PaymentModel.findOne({ orderId: order._id }).sort({ createdAt: -1 });
    if (!payment?.providerOrderId) {
      throw new AppError('No Razorpay Order ID linked to this order yet', 400);
    }

    const rzpPayments = await fetchRazorpayOrderPayments(payment.providerOrderId);
    const captured = rzpPayments.find((p) => p.status === 'captured');
    if (captured) {
      await finalizeCapturedPayment(payment, captured.id, {
        via: 'webhook',
        method: captured.method,
        rawMeta: captured,
      });
      payment.signatureVerified = payment.signatureVerified || true;
      await payment.save();
      await recordAudit({
        req,
        action: 'RAZORPAY_RECON_SYNC_CAPTURED',
        module: 'payments',
        entityId: String(order._id),
        updatedValue: { providerPaymentId: captured.id, method: captured.method },
      });
      res.json({
        success: true,
        message: `Synced with Razorpay: payment ${captured.id} captured & order reconciled`,
        data: { orderNumber: order.orderNumber, paymentStatus: 'PAID', providerPaymentId: captured.id },
      });
      return;
    }

    const authorized = rzpPayments.find((p) => p.status === 'authorized');
    if (authorized) {
      payment.providerPaymentId = authorized.id;
      payment.status = 'AUTHORIZED';
      payment.method = authorized.method ? authorized.method.toUpperCase() : payment.method;
      await payment.save();
      order.paymentStatus = 'AUTHORIZED';
      await order.save();
      res.json({
        success: true,
        message: `Razorpay payment ${authorized.id} is AUTHORIZED (awaiting capture)`,
        data: { orderNumber: order.orderNumber, paymentStatus: 'AUTHORIZED' },
      });
      return;
    }

    const failed = rzpPayments.find((p) => p.status === 'failed');
    if (failed) {
      payment.providerPaymentId = failed.id;
      payment.status = 'FAILED';
      payment.rawMeta = failed;
      await payment.save();
      if (order.paymentStatus === 'PENDING') {
        order.paymentStatus = 'FAILED';
        await order.save();
      }
      res.json({
        success: true,
        message: `Razorpay reports payment failed (${failed.error_description || failed.error_code || 'declined'})`,
        data: { orderNumber: order.orderNumber, paymentStatus: 'FAILED' },
      });
      return;
    }

    res.json({
      success: true,
      message: 'Razorpay order has no payment attempts yet (still CREATED)',
      data: { orderNumber: order.orderNumber, paymentStatus: order.paymentStatus },
    });
  })
);

// POST /api/v1/payments/recon/:orderId/reconcile — Manual COD settlement or UTR payment verification
paymentsRouter.post(
  '/recon/:orderId/reconcile',
  requireAuth,
  requirePermission('orders:edit', 'payments:refund'),
  asyncHandler(async (req, res) => {
    const { action = 'MARK_PAID', referenceNote } = req.body as {
      action?: 'MARK_PAID' | 'MARK_COD_COLLECTED';
      referenceNote?: string;
    };
    const order = await OrderModel.findById(req.params.orderId);
    if (!order) throw new AppError('Order not found', 404);

    const prevPaymentStatus = order.paymentStatus;
    if (action === 'MARK_COD_COLLECTED' || order.paymentMethod === 'COD') {
      order.paymentStatus = 'COD_COLLECTED';
      order.codCollectedPaise = order.totalPaise;
      order.codHandedOver = true;
      order.statusHistory.push({
        status: order.status,
        note: referenceNote ? `COD reconciled: ${referenceNote}` : 'COD cash collected & reconciled by Admin',
        actorName: req.user!.name,
      });
      await order.save();
    } else {
      order.paymentStatus = 'PAID';
      if (order.status === 'PAYMENT_PENDING') {
        order.status = 'NEW';
      }
      order.statusHistory.push({
        status: order.status,
        note: referenceNote ? `Manual recon paid (${referenceNote})` : 'Payment verified & reconciled manually',
        actorName: req.user!.name,
      });
      await order.save();

      const existingPay = await PaymentModel.findOne({ orderId: order._id }).sort({ createdAt: -1 });
      if (existingPay) {
        existingPay.status = 'CAPTURED';
        existingPay.signatureVerified = true;
        if (referenceNote) existingPay.providerPaymentId = existingPay.providerPaymentId || referenceNote;
        await existingPay.save();
      } else {
        await PaymentModel.create({
          orderId: order._id,
          orderNumber: order.orderNumber,
          provider: order.paymentMethod === 'CASH' ? 'CASH' : 'RAZORPAY',
          providerPaymentId: referenceNote || `MAN-${order.orderNumber}`,
          amountPaise: order.totalPaise,
          currency: 'INR',
          method: order.paymentMethod,
          status: 'CAPTURED',
          signatureVerified: true,
        });
      }
    }

    const existingInvoice = await InvoiceModel.findOne({ orderId: order._id }).lean();
    if (!existingInvoice) {
      await InvoiceModel.create({
        invoiceNumber: `INV-${order.orderNumber}`,
        orderId: order._id,
        customerName: order.customerName,
        subtotalPaise: order.subtotalPaise + order.cuttingTotalPaise,
        taxPaise: order.taxPaise,
        totalPaise: order.totalPaise,
      });
    }

    await recordAudit({
      req,
      action: 'ORDER_PAYMENT_RECONCILED',
      module: 'payments',
      entityId: String(order._id),
      previousValue: prevPaymentStatus,
      updatedValue: order.paymentStatus,
    });

    emitRealtime(
      'order:updated',
      { orderNumber: order.orderNumber, status: order.status, paymentStatus: order.paymentStatus },
      'admin'
    );
    res.json({ success: true, message: `Order ${order.orderNumber} marked ${order.paymentStatus}`, data: order });
  })
);

paymentsRouter.post(
  '/refunds',
  requireAuth,
  requirePermission('payments:refund', 'orders:edit'),
  asyncHandler(async (req, res) => {
    const { orderId, amountPaise, reason } = req.body;
    const order = await OrderModel.findById(orderId);
    if (!order) throw new AppError('Order not found', 404);

    // Refunds above ₹1,000 by non-owners require Owner approval
    if (req.user!.roleCode !== 'OWNER' && Number(amountPaise) > 100000) {
      const approval = await ApprovalRequestModel.create({
        type: 'REFUND',
        title: `Refund ₹${Math.round(amountPaise / 100)} for ${order.orderNumber}`,
        entityId: String(order._id),
        module: 'payments',
        payload: { orderId, amountPaise, reason },
        requestedBy: req.user!.id,
        requestedByName: req.user!.name,
      });
      res.status(202).json({ success: true, message: 'Refund queued for Owner approval', data: approval });
      return;
    }

    const payment = await PaymentModel.findOne({ orderId: order._id, status: 'CAPTURED' }).sort({ createdAt: -1 });
    let providerRefundId: string | undefined;
    let refundStatus: 'INITIATED' | 'PROCESSED' = 'INITIATED';

    if (
      payment?.provider === 'RAZORPAY' &&
      payment.providerPaymentId &&
      payment.providerPaymentId.startsWith('pay_') &&
      isRazorpayConfigured()
    ) {
      const rzpRefund = await createRazorpayRefund({
        paymentId: payment.providerPaymentId,
        amountPaise: Number(amountPaise),
        notes: { orderNumber: order.orderNumber, reason: String(reason || 'Customer refund') },
      });
      providerRefundId = rzpRefund.id;
      if (rzpRefund.status === 'processed') refundStatus = 'PROCESSED';
    }

    const refund = await RefundModel.create({
      orderId: order._id,
      paymentId: payment?._id,
      providerRefundId,
      amountPaise: Number(amountPaise),
      reason: reason || 'Customer refund',
      status: refundStatus,
      initiatedBy: req.user!.id,
    });

    order.status = refundStatus === 'PROCESSED' ? 'REFUNDED' : 'REFUND_INITIATED';
    order.paymentStatus = Number(amountPaise) >= order.totalPaise ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
    order.statusHistory.push({
      status: order.status,
      note: `${reason || 'Customer refund'}${providerRefundId ? ` (${providerRefundId})` : ''}`,
      actorName: req.user!.name,
    });
    await order.save();

    if (payment && Number(amountPaise) >= order.totalPaise) {
      payment.status = 'REFUNDED';
      await payment.save();
    }

    await recordAudit({
      req,
      action: 'REFUND_INITIATED',
      module: 'payments',
      entityId: String(order._id),
      updatedValue: { amountPaise, reason, providerRefundId },
    });
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status, paymentStatus: order.paymentStatus }, 'admin');
    res.status(201).json({ success: true, message: 'Refund processed', data: refund });
  })
);

