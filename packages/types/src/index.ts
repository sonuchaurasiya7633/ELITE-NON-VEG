export type RoleCode =
  | 'OWNER'
  | 'OPERATIONS'
  | 'SALES_CRM_GROWTH'
  | 'INVENTORY_MANAGER'
  | 'DELIVERY_MANAGER'
  | 'CONTENT_MANAGER'
  | 'FINANCE_MANAGER'
  | 'SUPPORT_EXECUTIVE'
  | 'RIDER'
  | 'CUSTOMER'
  | string;

export type PermissionKey =
  | 'dashboard:view'
  | 'orders:view'
  | 'orders:create'
  | 'orders:edit'
  | 'orders:status'
  | 'orders:cancel'
  | 'products:view'
  | 'products:create'
  | 'products:edit'
  | 'products:delete'
  | 'products:publish'
  | 'products:price_approve'
  | 'categories:manage'
  | 'inventory:view'
  | 'inventory:adjust'
  | 'customers:view'
  | 'customers:edit'
  | 'customers:export'
  | 'crm:view'
  | 'crm:manage'
  | 'delivery:view'
  | 'delivery:manage'
  | 'riders:manage'
  | 'vendors:manage'
  | 'marketing:view'
  | 'marketing:manage'
  | 'social:view'
  | 'social:manage'
  | 'social:publish'
  | 'payments:view'
  | 'payments:refund'
  | 'seo:view'
  | 'seo:manage'
  | 'analytics:view'
  | 'media:manage'
  | 'blogs:view'
  | 'blogs:manage'
  | 'blogs:publish'
  | 'cms:manage'
  | 'integrations:manage'
  | 'ai:use'
  | 'ai:configure'
  | 'automations:manage'
  | 'reviews:moderate'
  | 'support:manage'
  | 'users:manage'
  | 'roles:manage'
  | 'approvals:decide'
  | 'audit:view'
  | 'settings:manage'
  | '*';

export type OrderStatus =
  | 'PAYMENT_PENDING'
  | 'PRE_BOOKED'
  | 'NEW'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'PACKING'
  | 'READY_FOR_DISPATCH'
  | 'RIDER_ASSIGNED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'ON_HOLD'
  | 'DELIVERY_FAILED'
  | 'CANCELLED'
  | 'RETURN_REQUESTED'
  | 'REFUND_INITIATED'
  | 'REFUNDED';

export type PaymentStatus =
  | 'PENDING'
  | 'AUTHORIZED'
  | 'PAID'
  | 'FAILED'
  | 'COD_PENDING'
  | 'COD_COLLECTED'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED';

export type PaymentMethod = 'RAZORPAY' | 'UPI' | 'CARD' | 'NETBANKING' | 'WALLET' | 'COD' | 'CASH';

export type OrderChannel = 'WEBSITE' | 'MOBILE_APP' | 'WHATSAPP' | 'PHONE' | 'MANUAL';

export type LeadStage =
  | 'NEW_LEAD'
  | 'DROP_OFF'
  | 'CONTACTED'
  | 'FOLLOW_UP_SCHEDULED'
  | 'INTERESTED'
  | 'CONVERTED'
  | 'LOST'
  | 'CLOSED';

export type ProductStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'INACTIVE'
  | 'SCHEDULED'
  | 'OUT_OF_STOCK'
  | 'HIDDEN'
  | 'ARCHIVED';

export type IntegrationStatus =
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'TEST_MODE'
  | 'CONFIGURATION_REQUIRED'
  | 'ERROR';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
  errors?: Array<{ field?: string; message: string }>;
}

export interface AuthUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role: RoleCode;
  permissions: PermissionKey[];
  isVerified: boolean;
  avatarUrl?: string;
}

export interface ProductVariantDTO {
  _id?: string;
  sku: string;
  label: string;
  weightGrams: number;
  grossWeightGrams?: number;
  netWeightGrams?: number;
  mrpPaise: number;
  sellingPricePaise: number;
  discountPricePaise?: number;
  costPricePaise?: number;
  stockQty: number;
  reservedQty: number;
  lowStockThreshold: number;
  minQty: number;
  maxQty: number;
  isDefault?: boolean;
}

export interface CuttingRuleDTO {
  cuttingStyleId: string;
  name: string;
  extraChargePaise: number;
  prepMinutes: number;
  isAvailable: boolean;
  instructions?: string;
}

export interface ProductDTO {
  _id: string;
  name: string;
  slug: string;
  sku: string;
  barcode?: string;
  categoryId: string;
  categoryName?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  brand: string;
  shortDescription: string;
  description: string;
  highlights: string[];
  tags: string[];
  status: ProductStatus;
  isFeatured: boolean;
  isFreshCatch: boolean;
  isFishPrebookEligible: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isReadyToCook: boolean;
  primaryImage: { url: string; alt: string; publicId?: string };
  gallery: Array<{ url: string; alt: string; publicId?: string }>;
  videoUrl?: string;
  variants: ProductVariantDTO[];
  cuttingRules: CuttingRuleDTO[];
  taxPercent: number;
  deliverySettings: {
    sameDay: boolean;
    nextDay: boolean;
    preBooking: boolean;
    prepMinutes: number;
    cutoffTime?: string;
    packagingInstructions?: string;
  };
  seo: {
    title?: string;
    description?: string;
    primaryKeyword?: string;
    secondaryKeywords?: string[];
    canonicalUrl?: string;
    robots?: string;
    faqs?: Array<{ question: string; answer: string }>;
  };
  automations: {
    lowStockAlert: boolean;
    outOfStockAutoHide: boolean;
    offerExpiryCheck: boolean;
    fishPrepReminder: boolean;
    aiSeoDraft: boolean;
    missingSeoAlert: boolean;
    missingAltAlert: boolean;
    priceChangeApproval: boolean;
    restockNotification: boolean;
    reviewRequest: boolean;
    crossSell: boolean;
    sitemapRefresh: boolean;
    shelfLifeAlert: boolean;
    repeatPurchaseReminder: boolean;
  };
  ratingAvg: number;
  ratingCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItemDTO {
  productId: string;
  variantSku: string;
  productName: string;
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
}
