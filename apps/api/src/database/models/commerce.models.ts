import mongoose, { Schema } from 'mongoose';

const cartItemSubSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variantSku: { type: String, required: true },
    cuttingStyleId: { type: String },
    cuttingStyleName: { type: String },
    cuttingChargePaise: { type: Number, default: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const cartSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', sparse: true, index: true },
    sessionId: { type: String, sparse: true, index: true },
    items: { type: [cartItemSubSchema], default: [] },
    couponCode: { type: String },
    pincode: { type: String },
  },
  { timestamps: true }
);
export const CartModel = mongoose.model('Cart', cartSchema);

const checkoutSessionSchema = new Schema(
  {
    sessionId: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    customerName: { type: String },
    customerPhone: { type: String, index: true },
    customerEmail: { type: String },
    pincode: { type: String },
    preferredDate: { type: String },
    preferredSlotId: { type: String },
    lastStep: { type: String, default: 'CONTACT' },
    cartValuePaise: { type: Number, default: 0 },
    itemsSnapshot: { type: [Schema.Types.Mixed], default: [] },
    status: { type: String, enum: ['ACTIVE', 'ABANDONED', 'CONVERTED', 'EXPIRED'], default: 'ACTIVE', index: true },
    recoveryReminderCount: { type: Number, default: 0 },
    lastReminderAt: { type: Date },
    optedOut: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const CheckoutSessionModel = mongoose.model('CheckoutSession', checkoutSessionSchema);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, sparse: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true, index: true },
    customerEmail: { type: String },
    channel: {
      type: String,
      enum: ['WEBSITE', 'MOBILE_APP', 'POS', 'WHATSAPP', 'PHONE', 'MANUAL'],
      default: 'WEBSITE',
      index: true,
    },
    status: {
      type: String,
      enum: [
        'PAYMENT_PENDING',
        'PRE_BOOKED',
        'NEW',
        'ACCEPTED',
        'PREPARING',
        'PACKING',
        'READY_FOR_DISPATCH',
        'RIDER_ASSIGNED',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'ON_HOLD',
        'DELIVERY_FAILED',
        'CANCELLED',
        'RETURN_REQUESTED',
        'REFUND_INITIATED',
        'REFUNDED',
      ],
      default: 'NEW',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'AUTHORIZED', 'PAID', 'FAILED', 'COD_PENDING', 'COD_COLLECTED', 'PARTIALLY_REFUNDED', 'REFUNDED'],
      default: 'PENDING',
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['RAZORPAY', 'UPI', 'CARD', 'NETBANKING', 'WALLET', 'COD', 'CASH'],
      required: true,
    },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        productName: { type: String, required: true },
        variantSku: { type: String, required: true },
        weightGrams: { type: Number, required: true },
        weightLabel: { type: String, required: true },
        cuttingStyleName: { type: String },
        cuttingChargePaise: { type: Number, default: 0 },
        unitPricePaise: { type: Number, required: true },
        quantity: { type: Number, required: true, min: 1 },
        lineTotalPaise: { type: Number, required: true },
        batchNumber: { type: String },
      },
    ],
    address: {
      label: String,
      recipientName: String,
      phone: String,
      line1: String,
      line2: String,
      landmark: String,
      city: String,
      state: String,
      pincode: String,
      lat: Number,
      lng: Number,
      /** PIN: the customer marked the place on the map. ADDRESS: looked up from the typed address. */
      locationSource: { type: String, enum: ['PIN', 'ADDRESS'] },
    },
    /** Live delivery, see modules/delivery/tracking.ts */
    tracking: {
      startedAt: Date,
      geocodeTried: Boolean,
      route: String,
      routeAt: Date,
      routeMeters: Number,
      routeSeconds: Number,
      distanceMeters: Number,
      etaAt: Date,
      nearbyNotifiedAt: Date,
    },
    deliveryDate: { type: String, required: true },
    deliverySlotId: { type: String },
    deliverySlotLabel: { type: String, required: true },
    deliveryZoneName: { type: String },
    isFishPrebook: { type: Boolean, default: false, index: true },
    riderId: { type: Schema.Types.ObjectId, ref: 'Rider', index: true },
    riderName: { type: String },
    deliveryOtp: { type: String },
    deliveryOtpAttempts: { type: Number, default: 0 },
    subtotalPaise: { type: Number, required: true },
    cuttingTotalPaise: { type: Number, default: 0 },
    deliveryFeePaise: { type: Number, default: 0 },
    packagingFeePaise: { type: Number, default: 0 },
    taxPaise: { type: Number, default: 0 },
    discountPaise: { type: Number, default: 0 },
    walletUsedPaise: { type: Number, default: 0 },
    totalPaise: { type: Number, required: true },
    couponCode: { type: String },
    customerNotes: { type: String },
    internalNotes: { type: String },
    /** Set when a website order arrives: staff should answer it in the admin popup before this time. */
    acceptBy: { type: Date },
    /** When and by whom the order was answered (accepted, held or rejected). */
    answeredAt: { type: Date },
    answeredByName: { type: String },
    prepMinutes: { type: Number },
    readyBy: { type: Date },
    codCollectedPaise: { type: Number, default: 0 },
    codHandedOver: { type: Boolean, default: false },
    statusHistory: [
      {
        status: { type: String, required: true },
        note: { type: String },
        actorName: { type: String },
        at: { type: Date, default: Date.now },
      },
    ],
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
orderSchema.index({ createdAt: -1 });
export const OrderModel = mongoose.model('Order', orderSchema);

const fishPreBookingSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderNumber: { type: String, required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    weightGrams: { type: Number, required: true },
    cuttingStyle: { type: String },
    deliveryDate: { type: String, required: true, index: true },
    slotLabel: { type: String, required: true },
    supplyStatus: { type: String, enum: ['RESERVED', 'CONFIRMED_SUPPLY', 'PREPARED', 'SUPPLY_SHORTAGE', 'CANCELLED'], default: 'RESERVED' },
    customerNotifiedAt: { type: Date },
  },
  { timestamps: true }
);
export const FishPreBookingModel = mongoose.model('FishPreBooking', fishPreBookingSchema);

const paymentSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderNumber: { type: String, required: true },
    provider: { type: String, enum: ['RAZORPAY', 'COD', 'CASH', 'WALLET'], required: true },
    providerOrderId: { type: String, sparse: true, unique: true },
    providerPaymentId: { type: String, sparse: true, unique: true },
    amountPaise: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    method: { type: String },
    status: { type: String, enum: ['CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED'], default: 'CREATED', index: true },
    signatureVerified: { type: Boolean, default: false },
    webhookVerified: { type: Boolean, default: false },
    rawMeta: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);
export const PaymentModel = mongoose.model('Payment', paymentSchema);

const refundSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
    providerRefundId: { type: String, sparse: true, unique: true },
    amountPaise: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true },
    status: { type: String, enum: ['PENDING_APPROVAL', 'INITIATED', 'PROCESSED', 'FAILED', 'REJECTED'], default: 'INITIATED' },
    initiatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const RefundModel = mongoose.model('Refund', refundSchema);

const invoiceSchema = new Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    customerName: { type: String, required: true },
    subtotalPaise: { type: Number, required: true },
    taxPaise: { type: Number, default: 0 },
    totalPaise: { type: Number, required: true },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
export const InvoiceModel = mongoose.model('Invoice', invoiceSchema);

const posShiftSchema = new Schema(
  {
    operatorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    operatorName: { type: String, required: true },
    openedAt: { type: Date, default: Date.now },
    closedAt: { type: Date },
    openingCashPaise: { type: Number, default: 0 },
    expectedCashPaise: { type: Number, default: 0 },
    actualCashPaise: { type: Number },
    onlineTotalPaise: { type: Number, default: 0 },
    orderCount: { type: Number, default: 0 },
    status: { type: String, enum: ['OPEN', 'CLOSED'], default: 'OPEN' },
  },
  { timestamps: true }
);
export const PosShiftModel = mongoose.model('PosShift', posShiftSchema);

const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true },
    discountType: { type: String, enum: ['PERCENTAGE', 'FIXED', 'FREE_DELIVERY'], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minOrderPaise: { type: Number, default: 0 },
    maxDiscountPaise: { type: Number },
    usageLimit: { type: Number },
    usedCount: { type: Number, default: 0 },
    perUserLimit: { type: Number, default: 1 },
    firstOrderOnly: { type: Boolean, default: false },
    eligibleCategoryIds: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
    eligibleZones: { type: [String], default: [] },
    startsAt: { type: Date },
    expiresAt: { type: Date },
    isActive: { type: Boolean, default: true },
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const CouponModel = mongoose.model('Coupon', couponSchema);

const walletTransactionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['CREDIT', 'DEBIT'], required: true },
    source: { type: String, enum: ['REFERRAL', 'FIRST_ORDER', 'PROMO', 'ORDER_REDEMPTION', 'REFUND_CREDIT', 'ADMIN_ADJUSTMENT'], required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    balanceAfterPaise: { type: Number, required: true },
    referenceId: { type: String, sparse: true },
    note: { type: String },
    expiresAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
export const WalletTransactionModel = mongoose.model('WalletTransaction', walletTransactionSchema);

const referralSchema = new Schema(
  {
    referrerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    refereeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    codeUsed: { type: String, required: true },
    rewardPaise: { type: Number, default: 10000 },
    status: { type: String, enum: ['PENDING_FIRST_ORDER', 'REWARDED', 'REJECTED'], default: 'PENDING_FIRST_ORDER' },
    rewardedAt: { type: Date },
  },
  { timestamps: true }
);
export const ReferralModel = mongoose.model('Referral', referralSchema);

const membershipPlanSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    pricePaise: { type: Number, required: true },
    durationDays: { type: Number, required: true },
    freeDeliveryMinPaise: { type: Number, default: 0 },
    extraDiscountPercent: { type: Number, default: 0 },
    prioritySlots: { type: Boolean, default: true },
    benefits: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const MembershipPlanModel = mongoose.model('MembershipPlan', membershipPlanSchema);
