import mongoose, { Schema } from 'mongoose';

const deliveryZoneSchema = new Schema(
  {
    city: { type: String, required: true, index: true },
    name: { type: String, required: true },
    pincodes: { type: [String], required: true, index: true },
    /** PINs the admin stopped for now. They are not in `pincodes`, so nothing is delivered there. */
    pausedPincodes: { type: [String], default: [] },
    fulfillmentHub: { type: String, default: 'Hyderabad Central Hub' },
    deliveryFeePaise: { type: Number, default: 3900, min: 0 },
    minOrderPaise: { type: Number, default: 19900, min: 0 },
    freeDeliveryAbovePaise: { type: Number, default: 59900, min: 0 },
    sameDayEnabled: { type: Boolean, default: true },
    nextDayEnabled: { type: Boolean, default: true },
    fishPrebookEnabled: { type: Boolean, default: true },
    codEnabled: { type: Boolean, default: true },
    codMaxOrderPaise: { type: Number, default: 250000 },
    dailyOrderCapacity: { type: Number, default: 150 },
    holidays: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const DeliveryZoneModel = mongoose.model('DeliveryZone', deliveryZoneSchema);

const deliverySlotSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    period: { type: String, enum: ['MORNING', 'AFTERNOON', 'EVENING', 'CUSTOM'], required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    cutoffTime: { type: String, required: true },
    maxCapacity: { type: Number, default: 40 },
    bookedCountByDate: { type: Map, of: Number, default: {} },
    eligibleZoneIds: [{ type: Schema.Types.ObjectId, ref: 'DeliveryZone' }],
    isFishPrebookSlot: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const DeliverySlotModel = mongoose.model('DeliverySlot', deliverySlotSchema);

const riderSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', unique: true, sparse: true },
    fullName: { type: String, required: true },
    phone: { type: String, required: true, unique: true },
    email: { type: String },
    city: { type: String, required: true },
    operatingZones: { type: [String], default: [] },
    vehicleType: { type: String, enum: ['BIKE', 'SCOOTER', 'EV_BIKE', 'VAN'], default: 'BIKE' },
    vehicleNumber: { type: String, required: true },
    drivingLicenceNumber: { type: String, default: '' },
    drivingLicenceDocUrl: { type: String, default: '' },
    aadhaarNumber: { type: String, default: '' },
    aadhaarDocUrl: { type: String, default: '' },
    profileImageUrl: { type: String, default: '' },
    kycStatus: { type: String, enum: ['PENDING', 'VERIFIED', 'REJECTED'], default: 'PENDING' },
    isAvailable: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    lastLocation: {
      lat: Number,
      lng: Number,
      heading: Number,
      speed: Number,
      accuracy: Number,
      updatedAt: Date,
    },
    /** The delivery the rider is driving to now. */
    currentOrderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    stats: {
      totalDeliveries: { type: Number, default: 0 },
      onTimeDeliveries: { type: Number, default: 0 },
      failedDeliveries: { type: Number, default: 0 },
      pendingCodPaise: { type: Number, default: 0 },
    },
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const RiderModel = mongoose.model('Rider', riderSchema);

const riderApplicationSchema = new Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true, index: true },
    email: { type: String },
    city: { type: String, required: true },
    pincode: { type: String, required: true },
    address: { type: String, required: true },
    preferredZone: { type: String, default: '' },
    profileImageUrl: { type: String, default: '' },
    aadhaarNumber: { type: String, default: '' },
    aadhaarDocUrl: { type: String, default: '' },
    vehicleType: { type: String, enum: ['BIKE', 'SCOOTER', 'EV_BIKE', 'VAN'], default: 'BIKE' },
    hasOwnBike: { type: Boolean, default: true },
    vehicleNumber: { type: String, required: true },
    drivingLicenceNumber: { type: String, required: true },
    drivingLicenceDocUrl: { type: String, default: '' },
    kycDocumentRefs: { type: [String], default: [] },
    availability: { type: String, default: 'FULL_TIME' },
    status: { type: String, enum: ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'], default: 'PENDING', index: true },
    reviewNote: { type: String },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const RiderApplicationModel = mongoose.model('RiderApplication', riderApplicationSchema);

const vendorSchema = new Schema(
  {
    name: { type: String, required: true },
    type: { type: String, enum: ['SUPPLIER', 'VENDOR', 'FARM', 'FISHERY'], default: 'SUPPLIER' },
    contactName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String },
    city: { type: String, default: 'Hyderabad' },
    fssaiLicense: { type: String },
    suppliedCategories: { type: [String], default: [] },
    outstandingBalancePaise: { type: Number, default: 0 },
    qualityScore: { type: Number, default: 95, min: 0, max: 100 },
    isActive: { type: Boolean, default: true },
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const VendorModel = mongoose.model('Vendor', vendorSchema);

const purchaseOrderSchema = new Schema(
  {
    poNumber: { type: String, required: true, unique: true },
    vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
    vendorName: { type: String, required: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product' },
        productName: String,
        variantSku: String,
        orderedQty: Number,
        receivedQty: { type: Number, default: 0 },
        unitCostPaise: Number,
      },
    ],
    totalCostPaise: { type: Number, required: true },
    status: { type: String, enum: ['DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'], default: 'ORDERED' },
    paymentStatus: { type: String, enum: ['UNPAID', 'PARTIAL', 'PAID'], default: 'UNPAID' },
    expectedAt: { type: Date },
    receivedAt: { type: Date },
  },
  { timestamps: true }
);
export const PurchaseOrderModel = mongoose.model('PurchaseOrder', purchaseOrderSchema);

const leadSchema = new Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true, index: true },
    email: { type: String },
    source: {
      type: String,
      enum: ['WEBSITE', 'MOBILE_APP', 'WHATSAPP', 'PHONE', 'CONTACT_FORM', 'CAMPAIGN', 'GUEST_CHECKOUT', 'BULK_ENQUIRY'],
      default: 'WEBSITE',
      index: true,
    },
    stage: {
      type: String,
      enum: ['NEW_LEAD', 'DROP_OFF', 'CONTACTED', 'FOLLOW_UP_SCHEDULED', 'INTERESTED', 'CONVERTED', 'LOST', 'CLOSED'],
      default: 'NEW_LEAD',
      index: true,
    },
    interestedProducts: { type: [String], default: [] },
    cartValuePaise: { type: Number, default: 0 },
    preferredDeliveryDate: { type: String },
    lastCheckoutStep: { type: String },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedToName: { type: String },
    nextFollowUpAt: { type: Date },
    notes: { type: String, default: '' },
    activities: [
      {
        channel: String,
        summary: String,
        actorName: String,
        at: { type: Date, default: Date.now },
      },
    ],
    convertedOrderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const LeadModel = mongoose.model('Lead', leadSchema);

const crmTaskSchema = new Schema(
  {
    title: { type: String, required: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
    customerId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedToName: { type: String },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'], default: 'MEDIUM' },
    dueAt: { type: Date },
    status: { type: String, enum: ['OPEN', 'IN_PROGRESS', 'DONE', 'CANCELLED'], default: 'OPEN', index: true },
    notes: { type: String },
  },
  { timestamps: true }
);
export const CrmTaskModel = mongoose.model('CrmTask', crmTaskSchema);

const crmNoteSchema = new Schema(
  {
    /** "user:<id>" for an account, "phone:<number>" for a guest. */
    customerKey: { type: String, required: true, index: true },
    text: { type: String, required: true, maxlength: 1000 },
    /** Set when the note finishes a suggested follow-up, so it is not suggested again. */
    actionId: { type: String, index: true },
    actorName: { type: String },
  },
  { timestamps: true }
);
export const CrmNoteModel = mongoose.model('CrmNote', crmNoteSchema);

const reviewSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    productName: { type: String },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    customerName: { type: String, required: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    isVerifiedPurchase: { type: Boolean, default: false },
    rating: { type: Number, required: true, min: 1, max: 5 },
    deliveryRating: { type: Number, min: 1, max: 5 },
    title: { type: String },
    comment: { type: String, required: true },
    images: { type: [String], default: [] },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED', 'REPORTED'], default: 'PENDING', index: true },
    adminResponse: { type: String },
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const ReviewModel = mongoose.model('Review', reviewSchema);

const supportTicketSchema = new Schema(
  {
    ticketNumber: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    category: {
      type: String,
      enum: ['ORDER', 'QUALITY', 'DELIVERY', 'PAYMENT', 'REFUND', 'GENERAL'],
      default: 'GENERAL',
    },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'], default: 'MEDIUM' },
    status: { type: String, enum: ['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED'], default: 'OPEN', index: true },
    subject: { type: String, required: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    messages: [
      {
        senderRole: String,
        senderName: String,
        body: String,
        isInternal: { type: Boolean, default: false },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);
export const SupportTicketModel = mongoose.model('SupportTicket', supportTicketSchema);

const bulkEnquirySchema = new Schema(
  {
    businessName: { type: String, required: true },
    contactName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String },
    city: { type: String, required: true },
    pincode: { type: String },
    estimatedOrderKg: { type: Number, required: true },
    categories: { type: [String], default: [] },
    frequency: { type: String, default: 'ONE_TIME' },
    notes: { type: String },
    status: { type: String, enum: ['NEW', 'QUOTED', 'NEGOTIATING', 'CONVERTED', 'CLOSED'], default: 'NEW' },
  },
  { timestamps: true }
);
export const BulkEnquiryModel = mongoose.model('BulkEnquiry', bulkEnquirySchema);
