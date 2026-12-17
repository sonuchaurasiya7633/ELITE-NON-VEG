import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter a valid 6-digit pincode');

export const requestOtpSchema = z
  .object({
    phone: phoneSchema.optional(),
    email: z.string().email().optional(),
    channel: z.enum(['SMS', 'WHATSAPP', 'EMAIL']).default('SMS'),
  })
  .refine((d) => Boolean(d.phone || d.email), {
    message: 'Either phone or email is required',
  });

export const verifyOtpSchema = z.object({
  identifier: z.string().min(3),
  code: z.string().length(6, 'OTP must be 6 digits'),
  name: z.string().min(2).max(80).optional(),
});

export const passkeySignupSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(80),
  phone: phoneSchema,
  thisDevice: z.boolean().default(false),
  /** Address the page is open on, e.g. https://elitenonveg.com */
  website: z.string().max(200).optional(),
});

/** The browser's answer to a passkey challenge. Its contents are checked by the WebAuthn library. */
export const passkeyResponseSchema = z.object({
  response: z
    .object({
      id: z.string().min(1).max(2000),
      response: z.object({ clientDataJSON: z.string().min(1) }).passthrough(),
    })
    .passthrough(),
});

export const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const addressSchema = z.object({
  label: z.string().min(1).max(40).default('Home'),
  recipientName: z.string().min(2).max(80),
  phone: phoneSchema,
  line1: z.string().min(3).max(200),
  line2: z.string().max(200).optional(),
  landmark: z.string().max(120).optional(),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80).default('Telangana'),
  pincode: pincodeSchema,
  isDefault: z.boolean().optional(),
});

export const productVariantSchema = z.object({
  sku: z.string().min(2).max(64),
  label: z.string().min(1).max(60),
  weightGrams: z.number().int().positive(),
  grossWeightGrams: z.number().int().positive().optional(),
  netWeightGrams: z.number().int().positive().optional(),
  mrpPaise: z.number().int().nonnegative(),
  sellingPricePaise: z.number().int().nonnegative(),
  discountPricePaise: z.number().int().nonnegative().optional(),
  costPricePaise: z.number().int().nonnegative().optional(),
  stockQty: z.number().int().nonnegative().default(0),
  lowStockThreshold: z.number().int().nonnegative().default(10),
  minQty: z.number().int().positive().default(1),
  maxQty: z.number().int().positive().default(20),
  isDefault: z.boolean().optional(),
});

export const createProductSchema = z.object({
  name: z.string().min(2).max(160),
  slug: z.string().min(2).max(180).optional(),
  sku: z.string().min(2).max(64),
  barcode: z.string().max(64).optional(),
  categoryId: z.string().min(1),
  subcategoryId: z.string().optional(),
  brand: z.string().default('Elite Nonveg'),
  shortDescription: z.string().max(400).default(''),
  description: z.string().default(''),
  highlights: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  status: z.enum(['DRAFT', 'ACTIVE', 'INACTIVE', 'SCHEDULED', 'OUT_OF_STOCK', 'HIDDEN', 'ARCHIVED']).default('ACTIVE'),
  isFeatured: z.boolean().default(false),
  isFreshCatch: z.boolean().default(false),
  isFishPrebookEligible: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isReadyToCook: z.boolean().default(false),
  taxPercent: z.number().min(0).max(28).default(0),
  primaryImage: z.object({
    url: z.string().min(1),
    alt: z.string().default(''),
    publicId: z.string().optional(),
  }),
  gallery: z
    .array(
      z.object({
        url: z.string().min(1),
        alt: z.string().default(''),
        publicId: z.string().optional(),
      })
    )
    .default([]),
  detailPhoto: z.string().max(1000).default(''),
  variants: z.array(productVariantSchema).min(1),
  cuttingRules: z
    .array(
      z.object({
        cuttingStyleId: z.string().min(1),
        name: z.string().min(1),
        extraChargePaise: z.number().int().nonnegative().default(0),
        prepMinutes: z.number().int().nonnegative().default(10),
        isAvailable: z.boolean().default(true),
        instructions: z.string().optional(),
      })
    )
    .default([]),
});

export const cartItemInputSchema = z.object({
  productId: z.string().min(1),
  variantSku: z.string().min(1),
  cuttingStyleId: z.string().optional(),
  quantity: z.number().int().min(1).max(50),
});

export const checkoutSchema = z.object({
  customerName: z.string().min(2).max(80),
  customerPhone: phoneSchema,
  customerEmail: z.string().email().optional().or(z.literal('')),
  address: addressSchema,
  deliveryDate: z.string().min(8),
  deliverySlotId: z.string().min(1),
  paymentMethod: z.enum(['RAZORPAY', 'UPI', 'CARD', 'NETBANKING', 'WALLET', 'COD']),
  couponCode: z.string().max(40).optional(),
  useWalletPaise: z.number().int().nonnegative().default(0),
  notes: z.string().max(400).optional(),
  isFishPrebook: z.boolean().optional(),
  idempotencyKey: z.string().min(8).max(128).optional(),
});

export const riderApplicationSchema = z.object({
  fullName: z.string().min(2, 'Full name is required').max(100),
  phone: phoneSchema,
  email: z.string().email().optional().or(z.literal('')),
  city: z.string().min(2).max(80).default('Hyderabad'),
  pincode: pincodeSchema,
  address: z.string().min(5, 'Full address is required').max(300),
  preferredZone: z.string().max(120).optional().default(''),
  profileImageUrl: z.string().min(1, 'Profile photo is required').max(1200),
  aadhaarNumber: z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => /^\d{12}$/.test(v), 'Enter a valid 12-digit Aadhaar number'),
  aadhaarDocUrl: z.string().min(1, 'Aadhaar card document photo is required').max(1200),
  vehicleType: z.enum(['BIKE', 'SCOOTER', 'EV_BIKE', 'VAN']).default('BIKE'),
  hasOwnBike: z.boolean().default(true),
  vehicleNumber: z.string().min(4, 'Bike / vehicle number is required').max(20),
  drivingLicenceNumber: z.string().min(5, 'Driving licence number is required').max(32),
  drivingLicenceDocUrl: z.string().min(1, 'Driving licence document photo is required').max(1200),
  availability: z.enum(['FULL_TIME', 'PART_TIME', 'MORNING', 'EVENING', 'WEEKENDS']).default('FULL_TIME'),
});

export const bulkEnquirySchema = z.object({
  businessName: z.string().min(2).max(120),
  contactName: z.string().min(2).max(80),
  phone: phoneSchema,
  email: z.string().email().optional().or(z.literal('')),
  city: z.string().min(2).max(80),
  pincode: pincodeSchema.optional(),
  estimatedOrderKg: z.number().positive(),
  categories: z.array(z.string()).min(1),
  frequency: z.enum(['ONE_TIME', 'DAILY', 'WEEKLY', 'MONTHLY']).default('ONE_TIME'),
  notes: z.string().max(1000).optional(),
});

export const couponSchema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(32),
  title: z.string().min(2).max(120),
  discountType: z.enum(['PERCENTAGE', 'FIXED', 'FREE_DELIVERY']),
  discountValue: z.number().nonnegative(),
  minOrderPaise: z.number().int().nonnegative().default(0),
  maxDiscountPaise: z.number().int().nonnegative().optional(),
  usageLimit: z.number().int().positive().optional(),
  perUserLimit: z.number().int().positive().default(1),
  firstOrderOnly: z.boolean().default(false),
  startsAt: z.string().optional(),
  expiresAt: z.string().optional(),
  isActive: z.boolean().default(true),
});

export const reviewSchema = z.object({
  productId: z.string().min(1),
  orderId: z.string().optional(),
  rating: z.number().int().min(1).max(5),
  deliveryRating: z.number().int().min(1).max(5).optional(),
  title: z.string().max(120).optional(),
  comment: z.string().min(3).max(1000),
  images: z.array(z.string().url()).max(5).default([]),
});
