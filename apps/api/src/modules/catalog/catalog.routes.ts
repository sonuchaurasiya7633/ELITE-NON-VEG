import { Router } from 'express';
import { z } from 'zod';
import { createProductSchema } from '@elite/validation';
import {
  ApprovalRequestModel,
  CategoryModel,
  CuttingStyleModel,
  InventoryBatchModel,
  InventoryMovementModel,
  ProductModel,
} from '../../database/models/index.js';
import { requireAuth, requirePermission } from '../../middlewares/auth.js';
import { recordAudit } from '../../middlewares/audit.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import { validateBody } from '../../middlewares/validate.js';
import { triggerAutomationEvent } from '../../queues/automationEngine.js';
import { moveAddress } from '../seo/redirects.js';

export const categoriesRouter = Router();
export const productsRouter = Router();
export const inventoryRouter = Router();

const SEARCH_SYNONYMS: Record<string, string[]> = {
  vanjaram: ['seer', 'king fish', 'surmai'],
  seer: ['vanjaram', 'surmai'],
  jhinga: ['prawns', 'shrimp'],
  prawns: ['shrimp', 'jhinga'],
  gosht: ['mutton', 'goat'],
  mutton: ['goat', 'gosht'],
  murg: ['chicken', 'poultry'],
  achaar: ['pickle', 'pickles'],
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const newProductSchema = createProductSchema.extend({
  subcategoryId: z.string().nullish(),
  nutrition: z.array(z.string()).default([]),
  provenance: z.string().default(''),
  preparation: z.string().default(''),
  seo: z.record(z.unknown()).optional(),
});

// ==================== CATEGORIES ====================
const CATEGORY_FIELDS = ['name', 'slug', 'parentId', 'description', 'imageUrl', 'imageAlt', 'displayOrder', 'isVisible', 'showOnHomepage', 'seo'];

/** The fields an admin may set, with a parent that keeps categories two levels deep. */
async function categoryInput(body: Record<string, unknown>, ownId?: string) {
  const input = Object.fromEntries(Object.entries(body).filter(([key]) => CATEGORY_FIELDS.includes(key)));
  if ('name' in input && !String(input.name || '').trim()) throw new AppError('Enter the category name', 400);
  if ('slug' in input) {
    input.slug = slugify(String(input.slug || ''));
    if (!input.slug) delete input.slug;
  }
  if ('parentId' in input) {
    input.parentId = input.parentId || null;
    if (input.parentId) {
      const parent = await CategoryModel.findById(input.parentId).lean();
      if (!parent || String(parent._id) === ownId) throw new AppError('Choose another main category', 400);
      if (parent.parentId) throw new AppError('A subcategory cannot hold other subcategories', 400);
      if (ownId && (await CategoryModel.exists({ parentId: ownId }))) {
        throw new AppError('This category has subcategories, so it must stay a main category', 400);
      }
    }
  }
  return input;
}

categoriesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const includeHidden = req.query.includeHidden === 'true';
    const filter: Record<string, unknown> = includeHidden ? {} : { isVisible: true };
    if (req.query.parentId === 'root') filter.parentId = null;
    else if (req.query.parentId) filter.parentId = req.query.parentId;

    const categories = await CategoryModel.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
    res.json({ success: true, data: categories });
  })
);

categoriesRouter.post(
  '/',
  requireAuth,
  requirePermission('categories:manage'),
  asyncHandler(async (req, res) => {
    const input = await categoryInput({ name: '', ...req.body });
    const base = (input.slug as string) || slugify(String(input.name));
    if (!base) throw new AppError('Use English letters or numbers in the category name or web address', 400);
    // "Curry Cuts" can exist under both Chicken and Mutton, so a taken address gets the parent's name in front.
    const parent = input.parentId ? await CategoryModel.findById(input.parentId).lean() : null;
    const isTaken = await CategoryModel.exists({ slug: base });
    const cat = await CategoryModel.create({ ...input, slug: isTaken && parent ? `${parent.slug}-${base}` : base });
    await recordAudit({ req, action: 'CATEGORY_CREATE', module: 'categories', entityId: String(cat._id), updatedValue: cat.name });
    res.status(201).json({ success: true, data: cat });
  })
);

categoriesRouter.post(
  '/reorder',
  requireAuth,
  requirePermission('categories:manage'),
  asyncHandler(async (req, res) => {
    const ids: string[] = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(String) : [];
    await Promise.all(ids.map((id, index) => CategoryModel.updateOne({ _id: id }, { displayOrder: index + 1 })));
    res.json({ success: true, message: 'Category order saved' });
  })
);

categoriesRouter.put(
  '/:id',
  requireAuth,
  requirePermission('categories:manage'),
  asyncHandler(async (req, res) => {
    // The address stays: delivery rules and saved links depend on it.
    const { slug: _slug, ...input } = await categoryInput(req.body || {}, String(req.params.id));
    const cat = await CategoryModel.findByIdAndUpdate(req.params.id, input, { new: true });
    if (!cat) throw new AppError('Category not found', 404);
    await recordAudit({ req, action: 'CATEGORY_UPDATE', module: 'categories', entityId: String(cat._id), updatedValue: cat.name });
    res.json({ success: true, data: cat });
  })
);

categoriesRouter.delete(
  '/:id',
  requireAuth,
  requirePermission('categories:manage'),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const [products, children] = await Promise.all([
      ProductModel.countDocuments({ $or: [{ categoryId: id }, { subcategoryId: id }], deletedAt: null }),
      CategoryModel.countDocuments({ parentId: id }),
    ]);
    if (products > 0) throw new AppError(`${products} product(s) are in this category. Move them to another category first.`, 409);
    if (children > 0) throw new AppError(`This category has ${children} subcategory(s). Delete or move them first.`, 409);
    await CategoryModel.findByIdAndDelete(id);
    await recordAudit({ req, action: 'CATEGORY_DELETE', module: 'categories', entityId: String(req.params.id) });
    res.json({ success: true, message: 'Category deleted' });
  })
);

// Cutting Styles Master
categoriesRouter.get(
  '/cutting-styles',
  asyncHandler(async (_req, res) => {
    const styles = await CuttingStyleModel.find({ isActive: true }).sort({ name: 1 }).lean();
    res.json({ success: true, data: styles });
  })
);

categoriesRouter.post(
  '/cutting-styles',
  requireAuth,
  requirePermission('categories:manage'),
  asyncHandler(async (req, res) => {
    const style = await CuttingStyleModel.create({
      ...req.body,
      slug: req.body.slug || slugify(req.body.name),
    });
    res.status(201).json({ success: true, data: style });
  })
);

// ==================== PRODUCTS & SMART SEARCH ====================
productsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const maxLimit = req.query.includeAll === 'true' ? 250 : 100;
    const limit = Math.min(maxLimit, Math.max(1, Number(req.query.limit || 24)));
    const filter: Record<string, unknown> = { deletedAt: null };

    if (req.query.includeAll !== 'true') {
      filter.status = 'ACTIVE';
    } else if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.category) {
      const cat = await CategoryModel.findOne({ slug: String(req.query.category) }).lean();
      if (cat) {
        const children = await CategoryModel.find({ parentId: cat._id }).select('_id').lean();
        const ids = [cat._id, ...children.map((c) => c._id)];
        filter.$or = [{ categoryId: { $in: ids } }, { subcategoryId: { $in: ids } }];
      } else {
        filter.categoryId = req.query.category;
      }
    }

    if (req.query.subcategory) filter.subcategoryId = req.query.subcategory;
    if (req.query.freshCatch === 'true') filter.isFreshCatch = true;
    if (req.query.prebook === 'true') filter.isFishPrebookEligible = true;
    if (req.query.bestSeller === 'true') filter.isBestSeller = true;
    if (req.query.newArrival === 'true') filter.isNewArrival = true;
    if (req.query.readyToCook === 'true') filter.isReadyToCook = true;
    if (req.query.featured === 'true') filter.isFeatured = true;
    if (req.query.sameDay === 'true') filter['deliverySettings.sameDay'] = true;
    if (req.query.tag) filter.tags = String(req.query.tag).toLowerCase();
    if (req.query.cut) filter['cuttingRules.name'] = new RegExp(String(req.query.cut), 'i');
    if (req.query.weight) filter['variants.weightGrams'] = Number(req.query.weight);

    if (req.query.minPrice || req.query.maxPrice) {
      const priceCond: Record<string, number> = {};
      if (req.query.minPrice) priceCond.$gte = Number(req.query.minPrice) * 100;
      if (req.query.maxPrice) priceCond.$lte = Number(req.query.maxPrice) * 100;
      filter['variants.sellingPricePaise'] = priceCond;
    }

    if (req.query.q) {
      const raw = String(req.query.q).trim().toLowerCase();
      const terms = [raw, ...(SEARCH_SYNONYMS[raw] || [])];
      const regex = new RegExp(terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i');
      filter.$and = [
        {
          $or: [{ name: regex }, { sku: regex }, { shortDescription: regex }, { tags: regex }],
        },
      ];
    }

    const sortMap: Record<string, Record<string, 1 | -1>> = {
      popular: { isBestSeller: -1, sortPriority: 1, createdAt: -1 },
      price_asc: { 'variants.0.sellingPricePaise': 1 },
      price_desc: { 'variants.0.sellingPricePaise': -1 },
      rating: { ratingAvg: -1 },
      newest: { createdAt: -1 },
    };
    const sort = sortMap[String(req.query.sort || 'popular')] || sortMap.popular;

    const [items, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('categoryId', 'name slug')
        .populate('subcategoryId', 'name slug')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })
);

// GET /api/v1/products/suggestions?q=...
productsRouter.get(
  '/suggestions',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      const trending = await ProductModel.find({ status: 'ACTIVE', isBestSeller: true })
        .select('name slug primaryImage variants')
        .limit(6)
        .lean();
      res.json({ success: true, data: { suggestions: trending, trending: ['Chicken Biryani Cuts', 'Seer Fish', 'Tiger Prawns', 'Mutton Curry Cut', 'Chicken Pickle'] } });
      return;
    }
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const matches = await ProductModel.find({
      status: 'ACTIVE',
      deletedAt: null,
      $or: [{ name: regex }, { sku: regex }, { tags: regex }],
    })
      .select('name slug sku primaryImage variants')
      .limit(8)
      .lean();
    res.json({ success: true, data: { suggestions: matches } });
  })
);

// GET /api/v1/products/:slugOrId
productsRouter.get(
  '/:slugOrId',
  asyncHandler(async (req, res) => {
    const val = String(req.params.slugOrId);
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(val);
    const product = await ProductModel.findOne(isObjectId ? { _id: val } : { slug: val })
      .populate('categoryId', 'name slug')
      .populate('subcategoryId', 'name slug')
      .lean();
    if (!product) throw new AppError('Product not found', 404);

    const related = await ProductModel.find({
      _id: { $ne: product._id },
      categoryId: product.categoryId,
      status: 'ACTIVE',
      deletedAt: null,
    })
      .limit(4)
      .lean();

    res.json({ success: true, data: { product, related } });
  })
);

// POST /api/v1/products
productsRouter.post(
  '/',
  requireAuth,
  requirePermission('products:create'),
  validateBody(newProductSchema),
  asyncHandler(async (req, res) => {
    const base = slugify(req.body.slug || req.body.name) || slugify(req.body.sku);
    const slug = (await ProductModel.exists({ slug: base })) ? `${base}-${slugify(req.body.sku)}` : base;
    const product = await ProductModel.create({
      ...req.body,
      subcategoryId: req.body.subcategoryId || undefined,
      slug,
      publishedAt: req.body.status === 'ACTIVE' ? new Date() : undefined,
    });
    await recordAudit({ req, action: 'PRODUCT_CREATE', module: 'products', entityId: String(product._id), updatedValue: product.sku });
    if (product.status === 'ACTIVE') {
      await triggerAutomationEvent('PRODUCT_PUBLISHED', { entityId: String(product._id), summary: `Published ${product.name}` });
    }
    res.status(201).json({ success: true, data: product });
  })
);

// PUT /api/v1/products/:id
productsRouter.put(
  '/:id',
  requireAuth,
  requirePermission('products:edit'),
  asyncHandler(async (req, res) => {
    const existing = await ProductModel.findById(req.params.id);
    if (!existing) throw new AppError('Product not found', 404);

    // Check significant price change (> 20%) for non-Owner staff
    if (req.user!.roleCode !== 'OWNER' && Array.isArray(req.body.variants)) {
      const chargedPrice = (v: { sellingPricePaise?: number; discountPricePaise?: number | null }) =>
        Number(v.discountPricePaise || v.sellingPricePaise || 0);
      const change = existing.variants
        .map((old, i) => {
          // A pack whose SKU was renamed is still the pack in the same place.
          const next = req.body.variants.find((v: { sku?: string }) => v?.sku === old.sku) || req.body.variants[i];
          return { oldPrice: chargedPrice(old), newPrice: next ? chargedPrice(next) : 0 };
        })
        .find(({ oldPrice, newPrice }) => oldPrice > 0 && newPrice > 0 && Math.abs(newPrice - oldPrice) / oldPrice > 0.2);
      if (change) {
        const { oldPrice, newPrice } = change;
        const approval = await ApprovalRequestModel.create({
          type: 'PRICE_CHANGE',
          title: `Price change >20% on ${existing.name}`,
          entityId: String(existing._id),
          module: 'products',
          payload: { oldPrice, newPrice, body: req.body },
          requestedBy: req.user!.id,
          requestedByName: req.user!.name,
        });
        res.status(202).json({
          success: true,
          message: 'Significant price change queued for Owner approval',
          data: { approvalId: approval._id },
        });
        return;
      }
    }

    const update = { ...req.body };
    if ('slug' in update) {
      update.slug = slugify(String(update.slug || ''));
      if (!update.slug) delete update.slug;
    }
    const updated = await ProductModel.findByIdAndUpdate(req.params.id, update, { new: true });
    // Old links to the product keep working.
    if (updated && updated.slug !== existing.slug) await moveAddress(`/product/${existing.slug}`, `/product/${updated.slug}`);
    await recordAudit({ req, action: 'PRODUCT_UPDATE', module: 'products', entityId: String(req.params.id), updatedValue: updated?.sku });
    res.json({ success: true, data: updated });
  })
);

// DELETE /api/v1/products/:id (soft delete)
productsRouter.delete(
  '/:id',
  requireAuth,
  requirePermission('products:delete'),
  asyncHandler(async (req, res) => {
    await ProductModel.findByIdAndUpdate(req.params.id, { deletedAt: new Date(), status: 'ARCHIVED' });
    await recordAudit({ req, action: 'PRODUCT_DELETE', module: 'products', entityId: String(req.params.id) });
    res.json({ success: true, message: 'Product archived' });
  })
);

// ==================== INVENTORY & BATCHES ====================
inventoryRouter.get(
  '/overview',
  requireAuth,
  requirePermission('inventory:view'),
  asyncHandler(async (_req, res) => {
    const products = await ProductModel.find({ deletedAt: null }).select('name sku status variants').lean();
    const lowStock: Array<{ productId: string; name: string; sku: string; label: string; stockQty: number; threshold: number }> = [];
    for (const p of products) {
      for (const v of p.variants) {
        if (v.stockQty <= v.lowStockThreshold) {
          lowStock.push({
            productId: String(p._id),
            name: p.name,
            sku: v.sku,
            label: v.label,
            stockQty: v.stockQty,
            threshold: v.lowStockThreshold,
          });
        }
      }
    }
    const soon = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const expiringBatches = await InventoryBatchModel.find({ remainingQty: { $gt: 0 }, expiresAt: { $lte: soon } })
      .populate('productId', 'name sku')
      .sort({ expiresAt: 1 })
      .lean();
    const recentMovements = await InventoryMovementModel.find()
      .populate('productId', 'name sku')
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    res.json({ success: true, data: { lowStock, expiringBatches, recentMovements } });
  })
);

inventoryRouter.get(
  '/batches',
  requireAuth,
  requirePermission('inventory:view'),
  asyncHandler(async (_req, res) => {
    const batches = await InventoryBatchModel.find().populate('productId', 'name sku').sort({ expiresAt: 1 }).lean();
    res.json({ success: true, data: batches });
  })
);

inventoryRouter.post(
  '/adjust',
  requireAuth,
  requirePermission('inventory:adjust'),
  asyncHandler(async (req, res) => {
    const { productId, variantSku, deltaQty, type = 'ADJUSTMENT', reason } = req.body;
    const product = await ProductModel.findById(productId);
    if (!product) throw new AppError('Product not found', 404);
    const variant = product.variants.find((v) => v.sku === variantSku);
    if (!variant) throw new AppError('Variant SKU not found', 404);

    const nextStock = variant.stockQty + Number(deltaQty);
    if (nextStock < 0) throw new AppError('Stock cannot go negative', 400);

    variant.stockQty = nextStock;
    await product.save();

    const movement = await InventoryMovementModel.create({
      productId: product._id,
      variantSku,
      type,
      deltaQty: Number(deltaQty),
      balanceAfter: nextStock,
      reason: reason || 'Manual stock adjustment',
      actorId: req.user!.id,
    });

    if (nextStock <= variant.lowStockThreshold) {
      await triggerAutomationEvent('LOW_STOCK', {
        entityId: String(product._id),
        summary: `Low stock alert: ${product.name} (${variant.label}) has ${nextStock} units left`,
      });
    }

    await recordAudit({
      req,
      action: 'INVENTORY_ADJUST',
      module: 'inventory',
      entityId: String(product._id),
      updatedValue: { variantSku, deltaQty, balanceAfter: nextStock },
    });

    res.json({ success: true, data: { variant, movement } });
  })
);
