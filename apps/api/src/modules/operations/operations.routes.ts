import { Router, type Request } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { z } from 'zod';
import { ORDER_STATUS_TRANSITIONS } from '@elite/constants';
import type { OrderStatus } from '@elite/types';
import { riderApplicationSchema } from '@elite/validation';
import {
  FishPreBookingModel,
  InventoryBatchModel,
  OrderModel,
  ProductModel,
  PurchaseOrderModel,
  RiderApplicationModel,
  RiderModel,
  UserModel,
  VendorModel,
} from '../../database/models/index.js';
import { saveDataUrlToDisk, uploadDataUrlToCloudinary } from '../growth/growth.routes.js';
import { emitRealtime, findActiveRider } from '../../events/socket.js';
import { dispatchNotification } from '../platform/notificationDispatch.js';
import { optionalAuth, requireAuth, requirePermission, type AuthenticatedUser } from '../../middlewares/auth.js';
import { recordAudit } from '../../middlewares/audit.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import { validateBody } from '../../middlewares/validate.js';
import { triggerAutomationEvent } from '../../queues/automationEngine.js';
import { acceptDeadline, buildWebsiteOrder, countCouponUse, readWebsiteCustomer, shownTotalDiffers, toQuoteResponse } from '../commerce/storefrontOrder.js';
import { withDepartments } from '../catalog/departments.js';
import { quoteStorefrontCart } from '../commerce/storefrontPricing.js';
import { readHyderabadPoint } from '../delivery/geo.js';
import { activeTrips, chooseCurrentStop, currentStopId, customerTracking, recordRiderLocation, startTracking } from '../delivery/tracking.js';
import { createManualOrder, findKnownCustomer, manualOrderSchema, manualQuoteSchema, quoteManualOrder } from './manualOrder.js';
import { createDeliveryOtp, createOrderAccessToken, isValidOrderAccessToken } from './orderAccess.js';
import { isSeafoodItemLike, type SeafoodOrderEvaluation } from './seafoodPolicy.js';

export const ordersRouter = Router();
export const ridersRouter = Router();
export const vendorsRouter = Router();

// ==================== ORDERS & KANBAN BOARD ====================
/** Notes the fish of an order, so the buyer knows what to get for the next morning. */
async function reserveSeafood(order: InstanceType<typeof OrderModel>, policy: SeafoodOrderEvaluation) {
  if (!policy.hasSeafood) return;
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
      supplyStatus: policy.allSeafoodAvailable && policy.beforeCutoff ? 'CONFIRMED_SUPPLY' : 'SUPPLY_SHORTAGE',
      notes: policy.holdReason || 'Auto-confirmed for tomorrow morning 8:00 AM – 12:00 PM delivery',
    });
  }
}

// Cash on Delivery orders from the website. Online payments go through /payments/razorpay/create-order.
ordersRouter.post(
  '/storefront-sync',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    if (String(body.paymentMethod || '').toUpperCase() !== 'COD') {
      throw new AppError('Only Cash on Delivery orders can be placed here. Please use online checkout for other payments.', 400);
    }

    const quote = await quoteStorefrontCart({ items: body.items, pincode: body.pincode, coupon: body.coupon });
    const { customerPhone } = readWebsiteCustomer(body);

    const sendOrder = (
      saved: {
        orderNumber: string;
        status: string;
        paymentStatus: string;
        deliveryOtp?: string | null;
        deliverySlotLabel: string;
        totalPaise: number;
      },
      status: number,
      seafoodPolicy?: unknown
    ) =>
      res.status(status).json({
        success: true,
        data: {
          orderNumber: saved.orderNumber,
          orderToken: createOrderAccessToken(saved.orderNumber),
          status: saved.status,
          paymentStatus: saved.paymentStatus,
          deliveryOtp: saved.deliveryOtp,
          deliverySlotLabel: saved.deliverySlotLabel,
          totalPaise: saved.totalPaise,
          quote: toQuoteResponse(quote),
        },
        seafoodPolicy: seafoodPolicy || null,
      });

    // The same checkout attempt sent twice (double tap, network retry) must not create two orders.
    const requestId = String(body.clientRequestId || '').trim();
    const idempotencyKey = /^[\w-]{16,80}$/.test(requestId) ? `web:${requestId}` : undefined;
    if (idempotencyKey) {
      const existing = await OrderModel.findOne({ idempotencyKey, customerPhone, userId: req.user!.id }).lean();
      if (existing) {
        sendOrder(existing, 200);
        return;
      }
    }

    if (shownTotalDiffers(quote, body.total)) {
      res.status(409).json({
        success: false,
        code: 'PRICE_CHANGED',
        message: 'Prices in your cart were updated. Please review the new total and try again.',
        data: { quote: toQuoteResponse(quote) },
      });
      return;
    }

    const { document, seafoodPolicy } = await buildWebsiteOrder(body, quote, req.user!.id);
    const orderStatus = seafoodPolicy.hasSeafood ? seafoodPolicy.recommendedStatus : 'NEW';
    const statusNote = seafoodPolicy.hasSeafood
      ? seafoodPolicy.holdReason ||
        `Seafood order auto-accepted before ${seafoodPolicy.cutoffLabel} cutoff — backend stock available for Tomorrow Morning (8:00 AM – 12:00 PM) delivery`
      : 'Placed from Customer Storefront';

    const order = await OrderModel.create({
      ...document,
      idempotencyKey,
      status: orderStatus,
      acceptBy: acceptDeadline(),
      paymentStatus: 'COD_PENDING',
      paymentMethod: 'COD',
      statusHistory: [
        {
          status: orderStatus,
          note: statusNote,
          actorName: seafoodPolicy.hasSeafood ? 'Seafood Availability Engine' : document.customerName,
        },
      ],
    }).catch(async (err: { code?: number }) => {
      const duplicate = err.code === 11000 && idempotencyKey ? await OrderModel.findOne({ idempotencyKey, customerPhone, userId: req.user!.id }) : null;
      if (!duplicate) throw err;
      sendOrder(duplicate, 200);
      return null;
    });
    if (!order) return;
    await countCouponUse(order.couponCode);

    await reserveSeafood(order, seafoodPolicy);

    emitRealtime(
      'order:created',
      {
        orderNumber: order.orderNumber,
        status: order.status,
        totalPaise: order.totalPaise,
        isFishPrebook: order.isFishPrebook,
        holdReason: seafoodPolicy.holdReason,
      },
      'admin'
    );
    await Promise.allSettled([
      dispatchNotification({
        targetRole: 'ADMIN',
        eventType: 'ORDER_CREATED',
        title: `New Storefront Order #${order.orderNumber} (₹${Math.round(order.totalPaise / 100)})`,
        body: `${order.customerName} (${order.address?.pincode || 'Hyderabad'}) • ${order.status}`,
        url: '/order-board',
        orderNumber: order.orderNumber,
      }),
      dispatchNotification({
        targetRole: 'CUSTOMER',
        userId: order.userId ? String(order.userId) : undefined,
        phone: order.customerPhone,
        orderNumber: order.orderNumber,
        eventType: 'ORDER_CREATED',
        title: order.status === 'ON_HOLD' ? `Pre-Book Hold • #${order.orderNumber}` : `Order Confirmed • #${order.orderNumber}`,
        body: seafoodPolicy.holdReason || `Fresh cut order scheduled for ${order.deliverySlotLabel}.`,
        url: '/orders',
      }),
    ]);
    sendOrder(order, 201, seafoodPolicy);
  })
);

// Order tracking. Anyone with the order number sees the status; the delivery OTP, items and
// rider location need the token given at checkout (x-order-token) or the customer's own login.
ordersRouter.get(
  '/track/:orderNumber',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const order = await OrderModel.findOne({ orderNumber: String(req.params.orderNumber).toUpperCase() })
      .lean();
    if (!order) throw new AppError('Order not found', 404);

    const summary = {
      orderNumber: order.orderNumber,
      status: order.status,
      deliverySlotLabel: order.deliverySlotLabel,
      createdAt: order.createdAt,
    };
    const isOwner =
      isValidOrderAccessToken(order.orderNumber, req.headers['x-order-token']) ||
      Boolean(req.user && order.userId && String(order.userId) === req.user.id);
    if (!isOwner) {
      res.json({ success: true, data: summary });
      return;
    }

    res.json({
      success: true,
      data: {
        ...summary,
        paymentStatus: order.paymentStatus,
        items: order.items,
        totalPaise: order.totalPaise,
        deliveryOtp: order.deliveryOtp,
        tracking: await customerTracking(order),
        statusHistory: order.statusHistory,
      },
    });
  })
);

// Customer's own order history
ordersRouter.get(
  '/my',
  requireAuth,
  asyncHandler(async (req, res) => {
    const orders = await OrderModel.find({
      $or: [{ userId: req.user!.id }, ...(req.user!.phone ? [{ customerPhone: req.user!.phone }] : [])],
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({
      success: true,
      data: orders.map((order) => ({ ...order, orderToken: createOrderAccessToken(order.orderNumber) })),
    });
  })
);

// Orders that staff type in: phone, WhatsApp and the shop counter
ordersRouter.post(
  '/manual/quote',
  requireAuth,
  requirePermission('orders:create'),
  validateBody(manualQuoteSchema),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await quoteManualOrder(req.body) });
  })
);

ordersRouter.get(
  '/manual/customer/:phone',
  requireAuth,
  requirePermission('orders:create'),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await findKnownCustomer(String(req.params.phone)) });
  })
);

ordersRouter.post(
  '/manual',
  requireAuth,
  requirePermission('orders:create'),
  validateBody(manualOrderSchema),
  asyncHandler(async (req, res) => {
    const { order, seafoodPolicy, isNew } = await createManualOrder(req.body, req.user!.name);
    if (isNew) {
      if (seafoodPolicy) await reserveSeafood(order, seafoodPolicy);
      await recordAudit({
        req,
        action: 'ORDER_CREATE',
        module: 'orders',
        entityId: String(order._id),
        updatedValue: `${order.orderNumber} (${order.channel}, ₹${order.totalPaise / 100})`,
      });
      // "updated", not "created": the new-order bell is for orders nobody has seen yet
      emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, 'admin');
      if (order.channel !== 'POS') {
        await dispatchNotification({
          targetRole: 'CUSTOMER',
          userId: order.userId ? String(order.userId) : undefined,
          phone: order.customerPhone,
          orderNumber: order.orderNumber,
          eventType: 'ORDER_CREATED',
          title: `Order ${order.status === 'ON_HOLD' ? 'received' : 'confirmed'} • #${order.orderNumber}`,
          body: `₹${order.totalPaise / 100}, ${order.deliverySlotLabel}`,
          url: '/orders',
        }).catch(() => {});
      }
    }
    res.status(isNew ? 201 : 200).json({ success: true, data: order });
  })
);

const CLOSED_STATUSES = ['DELIVERED', 'CANCELLED', 'REFUND_INITIATED', 'REFUNDED'];

// Admin orders list: every open order and the latest 150. With a filter: the latest 150 that match.
ordersRouter.get(
  '/',
  requireAuth,
  requirePermission('orders:view'),
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = {};
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.channel) filter.channel = String(req.query.channel);
    if (req.query.isFishPrebook === 'true') filter.isFishPrebook = true;
    if (req.query.q) {
      const regex = new RegExp(String(req.query.q).slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ orderNumber: regex }, { customerName: regex }, { customerPhone: regex }];
    }
    const isFiltered = Object.keys(filter).length > 0;
    const [latest, open] = await Promise.all([
      OrderModel.find(filter).sort({ createdAt: -1 }).limit(150).lean(),
      isFiltered ? [] : OrderModel.find({ status: { $nin: CLOSED_STATUSES } }).sort({ createdAt: -1 }).limit(300).lean(),
    ]);
    const known = new Set(latest.map((o) => String(o._id)));
    const orders = [...latest, ...open.filter((o) => !known.has(String(o._id)))];
    res.json({ success: true, data: await withDepartments(orders) });
  })
);

interface StatusChange {
  status: OrderStatus;
  note?: string;
  riderId?: string;
}

/** Moves an order to a new status, saves it and tells the customer, the riders and the other admin screens. */
async function changeOrderStatus(
  req: Request,
  order: InstanceType<typeof OrderModel>,
  { status, note, riderId }: StatusChange
) {
  const allowed = ORDER_STATUS_TRANSITIONS[order.status as OrderStatus] || [];
  if (status !== order.status && !allowed.includes(status)) {
    throw new AppError(`Invalid status transition from ${order.status} to ${status}`, 400);
  }

  const prevStatus = order.status;
  order.status = status;
  if (!order.answeredAt) {
    order.answeredAt = new Date();
    order.answeredByName = req.user!.name;
  }

  if (status === 'READY_FOR_DISPATCH' && prevStatus === 'RIDER_ASSIGNED') {
    order.riderId = undefined;
    order.riderName = undefined;
  }

  if (riderId) {
    const rider = await RiderModel.findById(riderId).lean();
    if (!rider) throw new AppError('Rider not found', 404);
    order.riderId = rider._id;
    order.riderName = rider.fullName;
  }

  if (status === 'DELIVERED' && order.paymentMethod === 'COD') {
    order.paymentStatus = 'COD_COLLECTED';
    order.codCollectedPaise = order.totalPaise;
  }

  order.statusHistory.push({
    status,
    note: note || `Updated from ${prevStatus} to ${status}`,
    actorName: req.user!.name,
  });
  await order.save();

  await recordAudit({
    req,
    action: 'ORDER_STATUS_UPDATE',
    module: 'orders',
    entityId: String(order._id),
    previousValue: prevStatus,
    updatedValue: status,
  });

  emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status, riderId: order.riderId ? String(order.riderId) : undefined }, 'admin');
  emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, `order:${order.orderNumber}`);

  const statusMsgMap: Record<string, { title: string; body: string }> = {
    ACCEPTED: { title: `Order Accepted • #${order.orderNumber}`, body: 'Your order is confirmed at our Hyderabad butcher hub.' },
    PREPARING: { title: `Fresh Cutting Started • #${order.orderNumber}`, body: 'Master butchers are freshly preparing your custom cuts.' },
    PACKING: { title: `Vacuum Packed 0–4°C • #${order.orderNumber}`, body: 'Your chilled order is packed and awaiting rider pickup.' },
    READY_FOR_DISPATCH: { title: `Ready for Dispatch • #${order.orderNumber}`, body: 'Chilled pack ready for our EV delivery partner.' },
    RIDER_ASSIGNED: { title: `Rider Assigned • #${order.orderNumber}`, body: `${order.riderName || 'Delivery partner'} assigned to your order.` },
    OUT_FOR_DELIVERY: { title: `Out for Delivery • #${order.orderNumber}`, body: 'Rider is on the way! Share the Delivery OTP from your order page only after you receive the pack.' },
    DELIVERED: { title: `Delivered Fresh! • #${order.orderNumber}`, body: 'Enjoy your Elite Nonveg fresh cuts! Rate your experience.' },
    ON_HOLD: { title: `Order Placed on Hold • #${order.orderNumber}`, body: note || 'Held pending coastal stock confirmation.' },
    CANCELLED: { title: `Order Cancelled • #${order.orderNumber}`, body: note || 'Order has been cancelled.' },
  };

  const custMsg = statusMsgMap[status] || { title: `Order Update • #${order.orderNumber}`, body: `Status changed to ${status}` };
  await dispatchNotification({
    targetRole: 'CUSTOMER',
    userId: order.userId ? String(order.userId) : undefined,
    phone: order.customerPhone,
    orderNumber: order.orderNumber,
    eventType: `ORDER_${status}`,
    title: custMsg.title,
    body: custMsg.body,
    url: '/orders',
  });

  if (status === 'READY_FOR_DISPATCH' || status === 'RIDER_ASSIGNED') {
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, 'riders');
    await dispatchNotification({
      targetRole: 'RIDER',
      riderId: order.riderId ? String(order.riderId) : undefined,
      orderNumber: order.orderNumber,
      eventType: status === 'RIDER_ASSIGNED' ? 'RIDER_ORDER_ASSIGNED' : 'ORDER_READY_FOR_DISPATCH',
      title: `New Delivery #${order.orderNumber} (₹${Math.round(order.totalPaise / 100)})`,
      body: `${order.address?.line1 || 'Hyderabad'} (${order.address?.pincode || ''}) • ${order.paymentMethod}`,
      url: '/',
    });
  }

  if (status === 'ACCEPTED') {
    await triggerAutomationEvent('ORDER_ACCEPTED', { entityId: String(order._id), recipient: order.customerPhone, summary: `Order ${order.orderNumber} accepted` });
  } else if (status === 'OUT_FOR_DELIVERY') {
    await triggerAutomationEvent('ORDER_OUT_FOR_DELIVERY', { entityId: String(order._id), recipient: order.customerPhone, summary: `Order ${order.orderNumber} is out for delivery` });
  } else if (status === 'DELIVERED') {
    await triggerAutomationEvent('ORDER_DELIVERED', { entityId: String(order._id), recipient: order.customerPhone, summary: `Order ${order.orderNumber} delivered` });
  }
}

// PATCH /api/v1/orders/:id/status — Backend-validated status transitions
ordersRouter.patch(
  '/:id/status',
  requireAuth,
  requirePermission('orders:status'),
  asyncHandler(async (req, res) => {
    const { status, note, riderId } = req.body as StatusChange;
    const order = await OrderModel.findById(req.params.id);
    if (!order) throw new AppError('Order not found', 404);
    await changeOrderStatus(req, order, { status, note, riderId });
    res.json({ success: true, data: order });
  })
);

const answerSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('accept'), prepMinutes: z.number().int().min(5).max(180).optional() }),
  z.object({ action: z.literal('reject'), reason: z.string().trim().min(3, 'Choose a reason').max(200) }),
]);

// POST /api/v1/orders/:id/answer — Accept or reject a new website order from the admin popup
ordersRouter.post(
  '/:id/answer',
  requireAuth,
  requirePermission('orders:status'),
  validateBody(answerSchema),
  asyncHandler(async (req, res) => {
    const answer = req.body as z.infer<typeof answerSchema>;
    // Two people may press a button at the same moment: only the first one gets the order.
    const order = await OrderModel.findOneAndUpdate(
      { _id: req.params.id, acceptBy: { $ne: null }, answeredAt: null, status: { $in: ['NEW', 'PRE_BOOKED', 'ON_HOLD', 'ACCEPTED'] } },
      { answeredAt: new Date(), answeredByName: req.user!.name },
      { new: true }
    );
    if (!order) {
      const current = await OrderModel.findById(req.params.id).lean();
      if (!current) throw new AppError('Order not found', 404);
      throw new AppError(`This order was already answered${current.answeredByName ? ` by ${current.answeredByName}` : ''}`, 409);
    }

    if (answer.action === 'reject') {
      await changeOrderStatus(req, order, { status: 'CANCELLED', note: answer.reason });
    } else {
      // Seafood is prepared the next morning, so it has no preparation countdown.
      const prepMinutes = order.isFishPrebook ? undefined : answer.prepMinutes || 30;
      if (prepMinutes) {
        order.prepMinutes = prepMinutes;
        order.readyBy = new Date(Date.now() + prepMinutes * 60 * 1000);
      }
      await changeOrderStatus(req, order, {
        status: 'ACCEPTED',
        note: prepMinutes ? `Accepted, ready in ${prepMinutes} minutes` : 'Accepted',
      });
    }
    res.json({ success: true, data: order });
  })
);

// Fish Pre-Bookings list & supply status update
ordersRouter.get(
  '/fish-prebookings',
  requireAuth,
  requirePermission('orders:view'),
  asyncHandler(async (_req, res) => {
    const bookings = await FishPreBookingModel.find().sort({ deliveryDate: 1, createdAt: -1 }).lean();
    res.json({ success: true, data: bookings });
  })
);

ordersRouter.patch(
  '/fish-prebookings/:id',
  requireAuth,
  requirePermission('orders:status'),
  asyncHandler(async (req, res) => {
    const booking = await FishPreBookingModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!booking) throw new AppError('Pre-booking not found', 404);
    if (req.body.supplyStatus === 'SUPPLY_SHORTAGE') {
      await triggerAutomationEvent('FISH_SUPPLY_SHORTAGE', {
        entityId: String(booking._id),
        summary: `Supply shortage on ${booking.productName} for ${booking.orderNumber}`,
      });
    }
    res.json({ success: true, data: booking });
  })
);

// ==================== RIDERS & RIDER JOIN US ====================
ridersRouter.post(
  '/upload-doc',
  asyncHandler(async (req, res) => {
    const { dataUrl, docType = 'kyc', filename } = req.body || {};
    if (typeof dataUrl !== 'string' || !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(dataUrl)) {
      throw new AppError('Please upload a valid JPG, PNG, or WebP image', 400);
    }
    const base64Part = dataUrl.split(',')[1] || '';
    const approxBytes = Math.ceil((base64Part.length * 3) / 4);
    if (approxBytes > 5 * 1024 * 1024) {
      throw new AppError('Image must be 5 MB or smaller', 400);
    }
    const hint = `rider-${String(docType).replace(/[^a-z0-9_-]/gi, '').slice(0, 24) || 'kyc'}-${filename || Date.now()}`;
    const cloudSaved = await uploadDataUrlToCloudinary(dataUrl, 'RIDER_KYC', hint);
    const saved = cloudSaved || saveDataUrlToDisk(dataUrl, hint);
    res.status(201).json({
      success: true,
      data: { url: saved.url, provider: cloudSaved ? 'cloudinary' : 'local' },
    });
  })
);

ridersRouter.post(
  '/apply',
  validateBody(riderApplicationSchema),
  asyncHandler(async (req, res) => {
    const vehicleNumber = String(req.body.vehicleNumber || '').trim().toUpperCase();
    const drivingLicenceNumber = String(req.body.drivingLicenceNumber || '').trim().toUpperCase();
    const kycDocumentRefs = [req.body.profileImageUrl, req.body.aadhaarDocUrl, req.body.drivingLicenceDocUrl].filter(Boolean);
    const app = await RiderApplicationModel.create({
      ...req.body,
      vehicleNumber,
      drivingLicenceNumber,
      kycDocumentRefs,
      status: 'PENDING',
    });
    emitRealtime('rider:application', { id: String(app._id), fullName: app.fullName, city: app.city }, 'admin');
    await dispatchNotification({
      targetRole: 'ADMIN',
      eventType: 'RIDER_APPLICATION',
      title: `New Rider Request: ${app.fullName}`,
      body: `${app.preferredZone || app.city || 'Hyderabad'} • ${vehicleNumber} • KYC docs uploaded`,
      url: '/delivery',
    });
    res.status(201).json({ success: true, message: 'Rider application submitted for KYC verification', data: app });
  })
);

ridersRouter.get(
  '/applications',
  requireAuth,
  requirePermission('riders:manage'),
  asyncHandler(async (_req, res) => {
    const apps = await RiderApplicationModel.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: apps });
  })
);

ridersRouter.patch(
  '/applications/:id/review',
  requireAuth,
  requirePermission('riders:manage'),
  asyncHandler(async (req, res) => {
    const { status, reviewNote, riderPassword } = req.body || {};
    if (!['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'].includes(status)) {
      throw new AppError('Invalid application review status', 400);
    }
    const app = await RiderApplicationModel.findByIdAndUpdate(
      req.params.id,
      { status, reviewNote: String(reviewNote || '').trim() || undefined, reviewedBy: req.user!.id },
      { new: true }
    );
    if (!app) throw new AppError('Application not found', 404);

    if (status === 'APPROVED') {
      const cleanPhone = String(app.phone || '').replace(/\D/g, '').slice(-10) || app.phone;
      const existingUser = await UserModel.findOne({ phone: cleanPhone });
      let riderUserId = existingUser?._id;
      if (!existingUser) {
        const pwHash = await bcrypt.hash(String(riderPassword || 'Rider@123'), 10);
        const createdUser = await UserModel.create({
          name: app.fullName,
          phone: cleanPhone,
          email: app.email || undefined,
          passwordHash: pwHash,
          roleCode: 'RIDER',
          isVerified: true,
          isActive: true,
        });
        riderUserId = createdUser._id;
      } else if (existingUser.roleCode === 'CUSTOMER') {
        existingUser.roleCode = 'RIDER';
        existingUser.isActive = true;
        existingUser.isVerified = true;
        await existingUser.save();
      }

      await RiderModel.findOneAndUpdate(
        { phone: app.phone },
        {
          ...(riderUserId ? { userId: riderUserId } : {}),
          fullName: app.fullName,
          phone: app.phone,
          email: app.email,
          city: app.city,
          operatingZones: app.preferredZone ? [app.preferredZone] : [],
          vehicleType: app.vehicleType,
          vehicleNumber: app.vehicleNumber,
          drivingLicenceNumber: app.drivingLicenceNumber,
          drivingLicenceDocUrl: app.drivingLicenceDocUrl || '',
          aadhaarNumber: app.aadhaarNumber || '',
          aadhaarDocUrl: app.aadhaarDocUrl || '',
          profileImageUrl: app.profileImageUrl || '',
          kycStatus: 'VERIFIED',
          isAvailable: true,
          isActive: true,
        },
        { upsert: true }
      );
    }

    await recordAudit({ req, action: 'RIDER_APPLICATION_REVIEW', module: 'riders', entityId: String(app._id), updatedValue: status });
    emitRealtime('rider:application:reviewed', { id: String(app._id), status, fullName: app.fullName }, 'admin');
    res.json({
      success: true,
      message: status === 'APPROVED' ? `${app.fullName} approved and added to active Riders` : `Application marked ${status}`,
      data: app,
    });
  })
);

ridersRouter.get(
  '/',
  requireAuth,
  requirePermission('delivery:view'),
  asyncHandler(async (_req, res) => {
    const riders = await RiderModel.find().sort({ fullName: 1 }).lean();
    res.json({ success: true, data: riders });
  })
);

const riderSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the rider name').max(80),
  phone: z
    .string()
    .transform((value) => value.replace(/\D/g, '').slice(-10))
    .refine((value) => /^[6-9]\d{9}$/.test(value), 'Enter a 10-digit mobile number'),
  city: z.string().trim().min(2).max(60).default('Hyderabad'),
  vehicleType: z.enum(['BIKE', 'SCOOTER', 'EV_BIKE', 'VAN']).default('BIKE'),
  vehicleNumber: z.string().trim().toUpperCase().min(4, 'Enter the vehicle number').max(20),
  drivingLicenceNumber: z.string().trim().max(40).default(''),
});

// Admin: add a rider. A rider who was removed earlier comes back with the old numbers.
ridersRouter.post(
  '/',
  requireAuth,
  requirePermission('riders:manage'),
  validateBody(riderSchema),
  asyncHandler(async (req, res) => {
    const existing = await RiderModel.findOne({ phone: { $in: [req.body.phone, `+91${req.body.phone}`] } });
    if (existing?.isActive) throw new AppError(`This phone number belongs to ${existing.fullName}`, 409);
    const details = { ...req.body, kycStatus: 'VERIFIED', isActive: true, isAvailable: true };
    const rider = existing ? await existing.set(details).save() : await RiderModel.create(details);
    await recordAudit({ req, action: 'RIDER_CREATE', module: 'riders', entityId: String(rider._id), updatedValue: rider.fullName });
    res.status(201).json({ success: true, data: rider });
  })
);

const riderUpdateSchema = z.object({
  fullName: riderSchema.shape.fullName,
  phone: riderSchema.shape.phone,
  vehicleType: z.enum(['BIKE', 'SCOOTER', 'EV_BIKE', 'VAN']),
  vehicleNumber: riderSchema.shape.vehicleNumber,
  drivingLicenceNumber: z.string().trim().max(40),
  isActive: z.literal(false),
}).partial();

// Admin: change a rider, or remove one with { isActive: false }
ridersRouter.patch(
  '/:id',
  requireAuth,
  requirePermission('riders:manage'),
  validateBody(riderUpdateSchema),
  asyncHandler(async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) return next(); // e.g. /availability
    const rider = await RiderModel.findById(req.params.id);
    if (!rider) throw new AppError('Rider not found', 404);
    if (req.body.phone && req.body.phone !== rider.phone && (await RiderModel.exists({ phone: req.body.phone }))) {
      throw new AppError('Another rider has this phone number', 409);
    }
    if (req.body.isActive === false) {
      const open = await OrderModel.countDocuments({ riderId: rider._id, status: { $in: ['RIDER_ASSIGNED', 'OUT_FOR_DELIVERY'] } });
      if (open) throw new AppError(`${rider.fullName} still has ${open} order${open > 1 ? 's' : ''} to deliver`, 409);
      if ((rider.stats?.pendingCodPaise || 0) > 0) throw new AppError(`${rider.fullName} still has cash of the shop. Collect it first.`, 409);
      rider.isAvailable = false;
    }
    await rider.set(req.body).save();
    await recordAudit({ req, action: req.body.isActive === false ? 'RIDER_REMOVE' : 'RIDER_UPDATE', module: 'riders', entityId: String(rider._id), updatedValue: rider.fullName });
    res.json({ success: true, data: rider });
  })
);

// Riders are matched by their linked login or the phone number they signed in with.
async function requireRiderActor(user: AuthenticatedUser) {
  const canManage = user.permissions.includes('*') || user.permissions.includes('delivery:manage');
  const rider = await findActiveRider(user);
  if (!rider && !canManage) {
    throw new AppError('Only an approved Elite Nonveg rider can do this', 403);
  }
  return { rider, canManage };
}

type RiderActor = Awaited<ReturnType<typeof requireRiderActor>>;

async function findOrderForRider(orderId: string | string[], actor: RiderActor, allowedStatuses: OrderStatus[]) {
  const order = mongoose.isValidObjectId(String(orderId)) ? await OrderModel.findById(String(orderId)) : null;
  if (!order) throw new AppError('Order not found', 404);
  const isAssigned = Boolean(actor.rider && order.riderId && String(order.riderId) === String(actor.rider._id));
  if (!isAssigned && !actor.canManage) throw new AppError('This order is not assigned to you', 403);
  if (!allowedStatuses.includes(order.status as OrderStatus)) {
    throw new AppError(`This step is not possible while the order is ${order.status.replace(/_/g, ' ')}`, 409);
  }
  return order;
}

// The rider must get the delivery OTP from the customer, so no rider response may contain it.
const RIDER_HIDDEN_FIELDS = '-deliveryOtp -deliveryOtpAttempts -idempotencyKey';
function toRiderOrder(order: { toObject: () => object }) {
  const { deliveryOtp: _otp, deliveryOtpAttempts: _attempts, idempotencyKey: _key, ...visible } = order.toObject() as Record<string, unknown>;
  return visible;
}

const MAX_DELIVERY_OTP_ATTEMPTS = 5;

// Rider App: fetch assigned & dispatch-ready deliveries for logged-in rider
ridersRouter.get(
  '/my-orders',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { rider } = await requireRiderActor(req.user!);

    const filter = rider
      ? { $or: [{ riderId: rider._id }, { riderId: null, status: { $in: ['READY_FOR_DISPATCH', 'RIDER_ASSIGNED'] } }] }
      : { status: { $in: ['READY_FOR_DISPATCH', 'RIDER_ASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED'] } };

    const [orders, trips] = await Promise.all([
      OrderModel.find(filter).select(RIDER_HIDDEN_FIELDS).sort({ createdAt: -1 }).limit(40).lean(),
      rider ? activeTrips(rider._id).select('_id').lean() : [],
    ]);
    // The app and the customers must agree on which stop is next.
    res.json({ success: true, data: { rider, orders, currentOrderId: rider ? currentStopId(rider, trips) : null } });
  })
);

// Rider App: toggle online/offline availability
ridersRouter.patch(
  '/availability',
  requireAuth,
  asyncHandler(async (req, res) => {
    const actor = await requireRiderActor(req.user!);
    const isAvailable = Boolean(req.body.isAvailable);
    const rider = actor.rider
      ? await RiderModel.findByIdAndUpdate(actor.rider._id, { isAvailable }, { new: true }).lean()
      : null;
    res.json({ success: true, data: rider });
  })
);

// Rider App: accept / claim a dispatch-ready or assigned order
ridersRouter.post(
  '/accept/:orderId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const actor = await requireRiderActor(req.user!);
    if (!mongoose.isValidObjectId(req.params.orderId)) throw new AppError('Order not found', 404);
    const riderName = actor.rider?.fullName || req.user!.name;
    // One atomic update, so two riders tapping Accept together cannot both get the order.
    const order = await OrderModel.findOneAndUpdate(
      {
        _id: req.params.orderId,
        status: { $in: ['READY_FOR_DISPATCH', 'RIDER_ASSIGNED'] },
        riderId: { $in: [null, ...(actor.rider ? [actor.rider._id] : [])] },
      },
      {
        $set: { status: 'RIDER_ASSIGNED', riderName, ...(actor.rider ? { riderId: actor.rider._id } : {}) },
        $push: {
          statusHistory: { status: 'RIDER_ASSIGNED', note: `Accepted by rider ${riderName}`, actorName: req.user!.name },
        },
      },
      { new: true }
    );
    if (!order) throw new AppError('This order is not available to accept', 409);
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status, riderName: order.riderName }, 'admin');
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status, riderName: order.riderName }, `order:${order.orderNumber}`);
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, 'riders');
    await Promise.allSettled([
      dispatchNotification({
        targetRole: 'ADMIN',
        eventType: 'RIDER_ACCEPTED',
        title: `${order.riderName} Accepted #${order.orderNumber}`,
        body: `Heading to hub for chilled pickup (${order.address?.pincode || 'Hyderabad'})`,
        url: '/order-board',
        orderNumber: order.orderNumber,
      }),
      dispatchNotification({
        targetRole: 'CUSTOMER',
        userId: order.userId ? String(order.userId) : undefined,
        phone: order.customerPhone,
        orderNumber: order.orderNumber,
        eventType: 'ORDER_RIDER_ASSIGNED',
        title: `Rider Assigned • #${order.orderNumber}`,
        body: `${order.riderName} accepted your order and is picking up from our hub.`,
        url: '/orders',
      }),
    ]);
    res.json({ success: true, data: toRiderOrder(order) });
  })
);

// Rider App: confirm pickup from butcher station -> OUT_FOR_DELIVERY
ridersRouter.post(
  '/pickup/:orderId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const actor = await requireRiderActor(req.user!);
    const order = await findOrderForRider(req.params.orderId, actor, ['READY_FOR_DISPATCH', 'RIDER_ASSIGNED']);
    order.deliveryOtp = order.deliveryOtp || createDeliveryOtp();
    order.deliveryOtpAttempts = 0;
    await startTracking(order, actor.rider);
    order.status = 'OUT_FOR_DELIVERY';
    order.statusHistory.push({ status: 'OUT_FOR_DELIVERY', note: 'Picked up chilled pack from hub', actorName: req.user!.name });
    await order.save();
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, 'admin');
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, `order:${order.orderNumber}`);
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, 'riders');
    await Promise.allSettled([
      dispatchNotification({
        targetRole: 'ADMIN',
        eventType: 'ORDER_OUT_FOR_DELIVERY',
        title: `#${order.orderNumber} Out for Delivery`,
        body: `${order.riderName || 'Rider'} picked up pack from hub`,
        url: '/order-board',
        orderNumber: order.orderNumber,
      }),
      dispatchNotification({
        targetRole: 'CUSTOMER',
        userId: order.userId ? String(order.userId) : undefined,
        phone: order.customerPhone,
        orderNumber: order.orderNumber,
        eventType: 'ORDER_OUT_FOR_DELIVERY',
        title: `Out for Delivery • #${order.orderNumber}`,
        body: `${order.riderName || 'Rider'} is on the way! Share the Delivery OTP from your order page only after you receive the pack.`,
        url: '/orders',
      }),
    ]);
    await triggerAutomationEvent('ORDER_OUT_FOR_DELIVERY', {
      entityId: String(order._id),
      recipient: order.customerPhone,
      summary: `Order ${order.orderNumber} picked up and out for delivery`,
    });
    res.json({ success: true, data: toRiderOrder(order) });
  })
);

// Rider App: report failed delivery attempt with reason
ridersRouter.post(
  '/fail-delivery/:orderId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const reason = String(req.body.reason || 'Customer unreachable').trim();
    const actor = await requireRiderActor(req.user!);
    const order = await findOrderForRider(req.params.orderId, actor, ['OUT_FOR_DELIVERY']);
    order.status = 'DELIVERY_FAILED';
    order.statusHistory.push({ status: 'DELIVERY_FAILED', note: `Failed: ${reason}`, actorName: req.user!.name });
    await order.save();
    if (actor.rider) {
      await RiderModel.updateOne({ _id: actor.rider._id }, { $inc: { 'stats.failedDeliveries': 1 } });
    }
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, 'admin');
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, `order:${order.orderNumber}`);
    await Promise.allSettled([
      dispatchNotification({
        targetRole: 'ADMIN',
        eventType: 'ORDER_DELIVERY_FAILED',
        title: `Delivery Failed • #${order.orderNumber}`,
        body: `${req.user!.name} reported: ${reason}`,
        url: '/order-board',
        orderNumber: order.orderNumber,
      }),
      dispatchNotification({
        targetRole: 'CUSTOMER',
        userId: order.userId ? String(order.userId) : undefined,
        phone: order.customerPhone,
        orderNumber: order.orderNumber,
        eventType: 'ORDER_DELIVERY_FAILED',
        title: `Delivery Attempt Failed • #${order.orderNumber}`,
        body: `Reason: ${reason}. Our Hyderabad desk will reach out shortly.`,
        url: '/orders',
      }),
    ]);
    res.json({ success: true, data: toRiderOrder(order) });
  })
);

const locationSchema = z.object({
  lat: z.number(),
  lng: z.number(),
  accuracy: z.number().min(0).optional(),
  heading: z.number().min(0).max(360).nullish(),
  speed: z.number().min(0).nullish(),
});
/** Less exact than this is a guess from a mobile mast, and would make the rider jump around on the map. */
const MAX_ACCURACY_METERS = 150;

// Rider App: live GPS position, sent every few seconds during a delivery
ridersRouter.post(
  '/location',
  requireAuth,
  validateBody(locationSchema),
  asyncHandler(async (req, res) => {
    const { rider } = await requireRiderActor(req.user!);
    if (!rider) throw new AppError('No rider profile is linked to this login', 400);
    const ping = req.body as z.infer<typeof locationSchema>;
    if (!readHyderabadPoint(ping) || (ping.accuracy ?? 0) > MAX_ACCURACY_METERS) {
      res.json({ success: true, data: { location: null, trip: null } });
      return;
    }
    res.json({ success: true, data: await recordRiderLocation(rider, ping) });
  })
);

// Rider App: this delivery is the next stop. Its customer sees the rider live from now on.
ridersRouter.post(
  '/navigate/:orderId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const actor = await requireRiderActor(req.user!);
    const order = await findOrderForRider(req.params.orderId, actor, ['OUT_FOR_DELIVERY']);
    if (actor.rider) await chooseCurrentStop(actor.rider, order);
    res.json({ success: true, data: toRiderOrder(order) });
  })
);

// Rider App: tell the hub that COD cash is being handed over. The pending amount is only
// cleared when staff count the cash and reconcile it (PATCH /riders/:id/reconcile-cod).
ridersRouter.post(
  '/handover-cod',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { rider } = await requireRiderActor(req.user!);
    if (!rider) throw new AppError('No rider profile is linked to this login', 400);
    const pendingPaise = rider.stats?.pendingCodPaise || 0;
    if (pendingPaise <= 0) throw new AppError('No COD cash is pending', 400);
    await dispatchNotification({
      targetRole: 'ADMIN',
      eventType: 'RIDER_COD_HANDOVER',
      title: `COD Handover: ${rider.fullName} (₹${Math.round(pendingPaise / 100)})`,
      body: 'Count the cash and reconcile it on the Delivery page.',
      url: '/delivery',
    });
    res.json({ success: true, message: 'Hub informed. Your COD balance clears once staff confirm the cash.', data: rider });
  })
);

// Rider App: confirm delivery with OTP
ridersRouter.post(
  '/confirm-delivery/:orderId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { deliveryOtp, codCollectedPaise } = req.body;
    const actor = await requireRiderActor(req.user!);
    const order = await findOrderForRider(req.params.orderId, actor, ['OUT_FOR_DELIVERY']);

    const isCod = order.paymentMethod === 'COD';
    if (isCod && codCollectedPaise !== undefined && Number(codCollectedPaise) !== order.totalPaise) {
      throw new AppError(`Collect the full COD amount of ₹${order.totalPaise / 100}`, 400);
    }
    if (!order.deliveryOtp) {
      throw new AppError('This order has no delivery OTP. Please ask the hub to complete it.', 409);
    }
    const enteredOtp = String(deliveryOtp || '').trim();
    if (!enteredOtp) throw new AppError('Ask the customer for the delivery OTP', 400);

    // Count the attempt before checking it, so parallel guesses cannot get past the limit.
    const attempt = await OrderModel.updateOne(
      { _id: order._id, deliveryOtpAttempts: { $not: { $gte: MAX_DELIVERY_OTP_ATTEMPTS } } },
      { $inc: { deliveryOtpAttempts: 1 } }
    );
    if (attempt.modifiedCount === 0) {
      throw new AppError('Too many wrong OTP attempts. Please contact the hub.', 429);
    }
    if (enteredOtp !== order.deliveryOtp) {
      throw new AppError('Invalid Proof-of-Delivery OTP', 400);
    }

    order.status = 'DELIVERED';
    const collected = isCod ? order.totalPaise : 0;
    if (order.paymentMethod === 'COD') {
      order.paymentStatus = 'COD_COLLECTED';
      order.codCollectedPaise = collected;
    }
    order.statusHistory.push({ status: 'DELIVERED', note: 'Confirmed with POD OTP', actorName: req.user!.name });
    await order.save();

    if (actor.rider) {
      await RiderModel.updateOne(
        { _id: actor.rider._id },
        { $inc: { 'stats.totalDeliveries': 1, 'stats.onTimeDeliveries': 1, 'stats.pendingCodPaise': collected } }
      );
    }

    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, 'admin');
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, `order:${order.orderNumber}`);
    emitRealtime('order:updated', { orderNumber: order.orderNumber, status: order.status }, 'riders');
    await Promise.allSettled([
      dispatchNotification({
        targetRole: 'ADMIN',
        eventType: 'ORDER_DELIVERED',
        title: `Delivered • #${order.orderNumber}`,
        body: `POD OTP verified by ${req.user!.name}${collected > 0 ? ` • COD ₹${Math.round(collected / 100)}` : ''}`,
        url: '/order-board',
        orderNumber: order.orderNumber,
      }),
      dispatchNotification({
        targetRole: 'CUSTOMER',
        userId: order.userId ? String(order.userId) : undefined,
        phone: order.customerPhone,
        orderNumber: order.orderNumber,
        eventType: 'ORDER_DELIVERED',
        title: `Order Delivered! • #${order.orderNumber}`,
        body: 'Thank you for ordering fresh cuts from Elite Nonveg! Enjoy your meal.',
        url: '/orders',
      }),
    ]);
    await triggerAutomationEvent('ORDER_DELIVERED', {
      entityId: String(order._id),
      recipient: order.customerPhone,
      summary: `Order ${order.orderNumber} delivered & POD OTP verified`,
    });

    res.json({ success: true, data: toRiderOrder(order) });
  })
);

// Admin: settle/reconcile COD cash handed over by a specific rider
ridersRouter.patch(
  '/:id/reconcile-cod',
  requireAuth,
  requirePermission('riders:manage'),
  asyncHandler(async (req, res) => {
    const rider = await RiderModel.findById(req.params.id);
    if (!rider) throw new AppError('Rider not found', 404);
    const prevCod = rider.stats?.pendingCodPaise || 0;
    const updated = await RiderModel.findByIdAndUpdate(
      req.params.id,
      { $set: { 'stats.pendingCodPaise': 0 } },
      { new: true }
    ).lean();
    await recordAudit({
      req,
      action: 'RIDER_COD_RECONCILED',
      module: 'delivery',
      entityId: String(req.params.id),
      previousValue: prevCod,
      updatedValue: 0,
    });
    res.json({ success: true, message: `Reconciled ₹${Math.round(prevCod / 100)} COD from ${rider.fullName}`, data: updated });
  })
);

// Admin: toggle rider active/available status
ridersRouter.patch(
  '/:id/toggle',
  requireAuth,
  requirePermission('riders:manage'),
  asyncHandler(async (req, res) => {
    const rider = await RiderModel.findById(req.params.id);
    if (!rider) throw new AppError('Rider not found', 404);
    const nextAvail = typeof req.body.isAvailable === 'boolean' ? req.body.isAvailable : !rider.isAvailable;
    const updated = await RiderModel.findByIdAndUpdate(
      req.params.id,
      { $set: { isAvailable: nextAvail } },
      { new: true }
    ).lean();
    await recordAudit({
      req,
      action: 'RIDER_AVAILABILITY_UPDATE',
      module: 'delivery',
      entityId: String(req.params.id),
      updatedValue: nextAvail ? 'ONLINE' : 'OFFLINE',
    });
    res.json({ success: true, data: updated });
  })
);

// ==================== VENDORS & PURCHASE ORDERS ====================
vendorsRouter.get(
  '/',
  requireAuth,
  requirePermission('vendors:manage'),
  asyncHandler(async (_req, res) => {
    const [vendors, purchaseOrders] = await Promise.all([
      VendorModel.find().sort({ name: 1 }).lean(),
      PurchaseOrderModel.find().sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    res.json({ success: true, data: { vendors, purchaseOrders } });
  })
);

vendorsRouter.post(
  '/',
  requireAuth,
  requirePermission('vendors:manage'),
  asyncHandler(async (req, res) => {
    const vendor = await VendorModel.create(req.body);
    res.status(201).json({ success: true, data: vendor });
  })
);

vendorsRouter.post(
  '/purchase-orders',
  requireAuth,
  requirePermission('vendors:manage'),
  asyncHandler(async (req, res) => {
    const poNumber = `PO-${Date.now().toString().slice(-6)}`;
    const po = await PurchaseOrderModel.create({ ...req.body, poNumber });
    res.status(201).json({ success: true, data: po });
  })
);

vendorsRouter.post(
  '/purchase-orders/:id/receive',
  requireAuth,
  requirePermission('vendors:manage'),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrderModel.findById(req.params.id);
    if (!po) throw new AppError('Purchase order not found', 404);

    for (const item of po.items) {
      if (!item.productId || !item.variantSku || !item.orderedQty) continue;
      await ProductModel.updateOne(
        { _id: item.productId, 'variants.sku': item.variantSku },
        { $inc: { 'variants.$.stockQty': item.orderedQty } }
      );
      await InventoryBatchModel.create({
        batchNumber: `B-${po.poNumber}-${item.variantSku}`,
        productId: item.productId,
        variantSku: item.variantSku,
        supplierId: po.vendorId,
        receivedQty: item.orderedQty,
        remainingQty: item.orderedQty,
        unitCostPaise: item.unitCostPaise || 0,
        processedAt: new Date(),
        expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      });
      item.receivedQty = item.orderedQty;
    }

    po.status = 'RECEIVED';
    po.receivedAt = new Date();
    await po.save();
    res.json({ success: true, data: po });
  })
);
