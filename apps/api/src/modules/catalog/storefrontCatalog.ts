import { Router } from 'express';
import { CouponModel, DeliveryZoneModel, ProductModel } from '../../database/models/index.js';
import { asyncHandler } from '../../middlewares/errorHandler.js';
import { isSeafoodItemLike } from '../operations/seafoodPolicy.js';
import { productCategory } from './websiteCategories.js';

/**
 * The website catalog, built from what the admin panel saves. The website shows it and
 * `quoteStorefrontCart` charges from it, so both always use the same prices.
 * Amounts are whole rupees, the way the website and the admin panel show them.
 */

export interface StorefrontPack {
  sku: string;
  label: string;
  grams: number;
  price: number;
  regularPrice: number | null;
  available: number;
}

export interface StorefrontCut {
  label: string;
  surcharge: number;
}

export interface StorefrontProduct {
  /** Website id: the old one ("p1") where the product had one, else the slug. */
  id: string;
  productId: string;
  slug: string;
  sku: string;
  name: string;
  aliases: string[];
  category: string;
  /** Slugs of the admin category and subcategory. */
  categorySlug: string;
  subcategorySlug: string;
  /** The pack shown on product cards; `price` and `unit` are its price and size. */
  price: number;
  regularPrice: number | null;
  unit: string;
  img: string;
  desc: string;
  /** Texts and photos for the product page. Empty when the admin left them empty. */
  description: string;
  gallery: string[];
  /** Photo at the bottom of the product page. Empty: the website chooses one. */
  detailPhoto: string;
  highlights: string[];
  nutrition: string[];
  provenance: string;
  preparation: string;
  badges: string[];
  rating: number;
  reviewCount: number;
  inStock: boolean;
  fulfilmentType: 'seafood_prebook' | 'same_day_meat';
  packs: StorefrontPack[];
  cuts: StorefrontCut[];
}

export interface StorefrontCoupon {
  code: string;
  title: string;
  type: 'percent' | 'fixed' | 'free_delivery';
  value: number;
  cap: number | null;
  minOrder: number;
}

export interface StorefrontZone {
  id: string;
  name: string;
  deliveryFee: number;
  freeAbove: number;
  minOrder: number;
  pincodes: string[];
}

export interface StorefrontCatalog {
  products: StorefrontProduct[];
  coupons: StorefrontCoupon[];
  zones: StorefrontZone[];
}

const rupees = (paise: number) => Math.round(paise / 100);

async function loadProducts(): Promise<StorefrontProduct[]> {
  const docs = await ProductModel.find({ status: { $in: ['ACTIVE', 'OUT_OF_STOCK'] }, deletedAt: null })
    .select(
      'name slug sku status categoryId subcategoryId shortDescription description gallery detailPhoto highlights nutrition provenance preparation primaryImage variants cuttingRules storefront isBestSeller isNewArrival isFishPrebookEligible ratingAvg ratingCount'
    )
    .populate<{ categoryId: { slug: string } | null }>('categoryId', 'slug')
    .populate<{ subcategoryId: { slug: string } | null }>('subcategoryId', 'slug')
    .sort({ isBestSeller: -1, sortPriority: 1, createdAt: 1, _id: 1 })
    .lean();

  return docs.flatMap((doc) => {
    const packs = doc.variants
      .map((v) => {
        const price = rupees(v.discountPricePaise || v.sellingPricePaise);
        const mrp = rupees(v.mrpPaise);
        return {
          sku: v.sku,
          label: v.label,
          grams: v.weightGrams,
          price,
          regularPrice: mrp > price ? mrp : null,
          available: doc.status === 'ACTIVE' ? Math.max(0, v.stockQty - v.reservedQty) : 0,
          isDefault: v.isDefault,
        };
      })
      // A pack without a price must never be sold for free.
      .filter((pack) => pack.price > 0);
    if (packs.length === 0) return [];

    const main = packs.find((p) => p.isDefault) || packs[0];
    const shown = main.available > 0 ? main : packs.find((p) => p.available > 0) || main;
    const slug = doc.categoryId?.slug || '';
    const category = productCategory(slug);

    return [
      {
        id: doc.storefront?.legacyId || doc.slug,
        productId: String(doc._id),
        slug: doc.slug,
        sku: doc.sku,
        name: doc.name,
        aliases: doc.storefront?.aliases || [],
        category,
        categorySlug: slug,
        subcategorySlug: doc.subcategoryId?.slug || '',
        price: shown.price,
        regularPrice: shown.regularPrice,
        unit: shown.label,
        img: doc.primaryImage?.url || '',
        desc: doc.shortDescription || '',
        description: doc.description || '',
        gallery: (doc.gallery || []).map((photo) => photo.url),
        detailPhoto: doc.detailPhoto || '',
        highlights: doc.highlights || [],
        nutrition: doc.nutrition || [],
        provenance: doc.provenance || '',
        preparation: doc.preparation || '',
        badges: doc.storefront?.badges?.length
          ? doc.storefront.badges
          : [...(doc.isBestSeller ? ['Top Seller'] : []), ...(doc.isNewArrival ? ['New'] : [])],
        rating: doc.ratingAvg || 0,
        reviewCount: doc.ratingCount || 0,
        inStock: packs.some((p) => p.available > 0),
        fulfilmentType: isSeafoodItemLike({ name: doc.name, category, isFishPrebookEligible: doc.isFishPrebookEligible })
          ? ('seafood_prebook' as const)
          : ('same_day_meat' as const),
        packs: packs.map(({ isDefault: _isDefault, ...pack }) => pack).sort((a, b) => a.price - b.price),
        cuts: doc.cuttingRules
          .filter((rule) => rule.isAvailable !== false)
          .map((rule) => ({ label: rule.name, surcharge: rupees(rule.extraChargePaise || 0) }))
          .sort((a, b) => a.surcharge - b.surcharge),
      },
    ];
  });
}

async function loadCoupons(now = new Date()): Promise<StorefrontCoupon[]> {
  const docs = await CouponModel.find({ isActive: true }).sort({ createdAt: 1, _id: 1 }).lean();
  return docs
    .filter(
      (c) =>
        (!c.startsAt || c.startsAt <= now) &&
        (!c.expiresAt || c.expiresAt > now) &&
        (!c.usageLimit || c.usedCount < c.usageLimit) &&
        // The website cannot check who the customer is, so coupons with these limits do not work there.
        !c.firstOrderOnly &&
        !c.eligibleCategoryIds?.length &&
        !c.eligibleZones?.length
    )
    .map((c) => ({
      code: c.code,
      title: c.title,
      type: c.discountType === 'PERCENTAGE' ? 'percent' : c.discountType === 'FIXED' ? 'fixed' : 'free_delivery',
      value: c.discountValue,
      cap: c.maxDiscountPaise ? rupees(c.maxDiscountPaise) : null,
      minOrder: rupees(c.minOrderPaise),
    }));
}

async function loadZones(): Promise<StorefrontZone[]> {
  const docs = await DeliveryZoneModel.find({ isActive: true }).sort({ createdAt: 1, _id: 1 }).lean();
  // A PIN code that is in two zones belongs to the older one.
  const taken = new Set<string>();
  return docs.map((zone) => ({
    id: String(zone._id),
    name: zone.name,
    deliveryFee: rupees(zone.deliveryFeePaise),
    freeAbove: rupees(zone.freeDeliveryAbovePaise),
    minOrder: rupees(zone.minOrderPaise),
    pincodes: zone.pincodes.filter((pin) => !taken.has(pin) && taken.add(pin)),
  }));
}

export async function loadStorefrontCatalog(): Promise<StorefrontCatalog> {
  const [products, coupons, zones] = await Promise.all([loadProducts(), loadCoupons(), loadZones()]);
  return { products, coupons, zones };
}

export const storefrontRouter = Router();

storefrontRouter.get(
  '/catalog',
  asyncHandler(async (_req, res) => {
    const catalog = await loadStorefrontCatalog();
    // Browsers may keep a copy but must ask every time, so a price change shows on the next load.
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      success: true,
      data: {
        ...catalog,
        products: catalog.products.map((product) => ({
          ...product,
          // Enough for the quantity limit; exact large stock numbers stay private.
          packs: product.packs.map((pack) => ({ ...pack, available: Math.min(pack.available, 100) })),
        })),
      },
    });
  })
);
