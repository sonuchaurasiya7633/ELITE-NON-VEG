import mongoose, { Schema } from 'mongoose';
import { seoFields } from './seoFields.js';

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    imageAlt: { type: String, default: '' },
    displayOrder: { type: Number, default: 0, index: true },
    isVisible: { type: Boolean, default: true, index: true },
    showOnHomepage: { type: Boolean, default: true },
    seo: seoFields(),
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const CategoryModel = mongoose.model('Category', categorySchema);

const cuttingStyleSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    applicableCategorySlugs: { type: [String], default: ['all'] },
    defaultExtraChargePaise: { type: Number, default: 0, min: 0 },
    defaultPrepMinutes: { type: Number, default: 10, min: 0 },
    instructions: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const CuttingStyleModel = mongoose.model('CuttingStyle', cuttingStyleSchema);

const productVariantSubSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true },
    label: { type: String, required: true },
    weightGrams: { type: Number, required: true, min: 1 },
    grossWeightGrams: { type: Number },
    netWeightGrams: { type: Number },
    mrpPaise: { type: Number, required: true, min: 0 },
    sellingPricePaise: { type: Number, required: true, min: 0 },
    discountPricePaise: { type: Number, min: 0 },
    costPricePaise: { type: Number, min: 0 },
    stockQty: { type: Number, default: 0, min: 0 },
    reservedQty: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 10, min: 0 },
    minQty: { type: Number, default: 1, min: 1 },
    maxQty: { type: Number, default: 20, min: 1 },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, index: 'text' },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sku: { type: String, required: true, unique: true, trim: true },
    barcode: { type: String, sparse: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    subcategoryId: { type: Schema.Types.ObjectId, ref: 'Category', index: true },
    brand: { type: String, default: 'Elite Nonveg' },
    shortDescription: { type: String, default: '' },
    description: { type: String, default: '' },
    highlights: { type: [String], default: [] },
    /** Short facts shown on the product page, e.g. "Protein: 21g / 100g". */
    nutrition: { type: [String], default: [] },
    /** Where the product comes from and how it is prepared. One line each on the product page. */
    provenance: { type: String, default: '' },
    preparation: { type: String, default: '' },
    tags: { type: [String], default: [], index: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Vendor' },
    internalNotes: { type: String, default: '' },
    status: {
      type: String,
      enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'SCHEDULED', 'OUT_OF_STOCK', 'HIDDEN', 'ARCHIVED'],
      default: 'ACTIVE',
      index: true,
    },
    isFeatured: { type: Boolean, default: false, index: true },
    isFreshCatch: { type: Boolean, default: false, index: true },
    isFishPrebookEligible: { type: Boolean, default: false, index: true },
    isBestSeller: { type: Boolean, default: false, index: true },
    isNewArrival: { type: Boolean, default: false, index: true },
    isReadyToCook: { type: Boolean, default: false, index: true },
    sortPriority: { type: Number, default: 100 },
    taxPercent: { type: Number, default: 0, min: 0, max: 28 },
    primaryImage: {
      url: { type: String, required: true },
      alt: { type: String, default: '' },
      publicId: { type: String },
    },
    gallery: [
      {
        url: { type: String, required: true },
        alt: { type: String, default: '' },
        publicId: { type: String },
      },
    ],
    /** Photo at the bottom of the product page. Empty: the main photo. */
    detailPhoto: { type: String, default: '' },
    videoUrl: { type: String },
    variants: { type: [productVariantSubSchema], required: true },
    cuttingRules: [
      {
        cuttingStyleId: { type: Schema.Types.ObjectId, ref: 'CuttingStyle' },
        name: { type: String, required: true },
        extraChargePaise: { type: Number, default: 0, min: 0 },
        prepMinutes: { type: Number, default: 10, min: 0 },
        isAvailable: { type: Boolean, default: true },
        instructions: { type: String },
      },
    ],
    deliverySettings: {
      sameDay: { type: Boolean, default: true },
      nextDay: { type: Boolean, default: true },
      preBooking: { type: Boolean, default: false },
      prepMinutes: { type: Number, default: 20 },
      eligibleZones: { type: [String], default: [] },
      cutoffTime: { type: String },
      packagingInstructions: { type: String, default: 'Vacuum sealed food-grade cold pack' },
    },
    seo: { ...seoFields(), secondaryKeywords: { type: [String], default: [] }, ogTitle: { type: String, default: '' }, ogDescription: { type: String, default: '' } },
    automations: {
      lowStockAlert: { type: Boolean, default: true },
      outOfStockAutoHide: { type: Boolean, default: false },
      offerExpiryCheck: { type: Boolean, default: true },
      fishPrepReminder: { type: Boolean, default: false },
      aiSeoDraft: { type: Boolean, default: true },
      missingSeoAlert: { type: Boolean, default: true },
      missingAltAlert: { type: Boolean, default: true },
      priceChangeApproval: { type: Boolean, default: true },
      restockNotification: { type: Boolean, default: true },
      reviewRequest: { type: Boolean, default: true },
      crossSell: { type: Boolean, default: true },
      sitemapRefresh: { type: Boolean, default: true },
      shelfLifeAlert: { type: Boolean, default: true },
      repeatPurchaseReminder: { type: Boolean, default: false },
    },
    // Links this product to the website: its old website id, and names that saved carts may still use.
    storefront: {
      legacyId: { type: String },
      aliases: { type: [String], default: undefined },
      badges: { type: [String], default: undefined },
    },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    publishedAt: { type: Date },
    offerExpiresAt: { type: Date },
    deletedAt: { type: Date, default: null },
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
productSchema.index({ name: 'text', shortDescription: 'text', tags: 'text', sku: 'text' });
productSchema.index({ 'variants.sku': 1 });
export const ProductModel = mongoose.model('Product', productSchema);

const inventoryBatchSchema = new Schema(
  {
    batchNumber: { type: String, required: true, unique: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantSku: { type: String, required: true, index: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Vendor' },
    warehouse: { type: String, default: 'Hyderabad Central Hub' },
    receivedQty: { type: Number, required: true, min: 0 },
    remainingQty: { type: Number, required: true, min: 0 },
    damagedQty: { type: Number, default: 0, min: 0 },
    unitCostPaise: { type: Number, default: 0, min: 0 },
    processedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true, index: true },
    storageTempC: { type: Number, default: 2 },
    freshnessStatus: { type: String, enum: ['FRESH', 'EXPIRING_SOON', 'EXPIRED', 'DEPLETED'], default: 'FRESH' },
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const InventoryBatchModel = mongoose.model('InventoryBatch', inventoryBatchSchema);

const inventoryMovementSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantSku: { type: String, required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'InventoryBatch' },
    type: {
      type: String,
      enum: ['INCOMING', 'SALE', 'RESERVATION', 'RELEASE', 'ADJUSTMENT', 'WASTAGE', 'DAMAGE', 'TRANSFER', 'RETURN'],
      required: true,
    },
    deltaQty: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    referenceType: { type: String },
    referenceId: { type: String },
    reason: { type: String },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
export const InventoryMovementModel = mongoose.model('InventoryMovement', inventoryMovementSchema);

const stockReservationSchema = new Schema(
  {
    sessionId: { type: String, required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variantSku: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['ACTIVE', 'CONSUMED', 'RELEASED'], default: 'ACTIVE' },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);
export const StockReservationModel = mongoose.model('StockReservation', stockReservationSchema);
