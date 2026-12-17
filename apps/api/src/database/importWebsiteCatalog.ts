/**
 * Copies the website's own products, cuts, coupons and delivery areas into the database, once.
 *
 *   pnpm --filter @elite/api catalog:import              shows what would be added, writes nothing
 *   pnpm --filter @elite/api catalog:import --apply      adds it
 *
 * It only adds: an existing product, cut, coupon or zone keeps its price, charge, fee and stock. The one exception is WEBSITE_PRICE_CHANGES.
 */
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  CategoryModel,
  CouponModel,
  CuttingStyleModel,
  DeliveryZoneModel,
  ProductModel,
  SystemSettingModel,
} from './models/index.js';
import {
  WEBSITE_ALIASES,
  WEBSITE_CATEGORIES,
  WEBSITE_COUPONS,
  WEBSITE_CUTS,
  WEBSITE_PRICE_CHANGES,
  WEBSITE_PRODUCTS,
  WEBSITE_ZONES,
  type WebsitePack,
  type WebsiteProduct,
} from './websiteCatalogData.js';

const IMPORT_MARKER = 'website_catalog_imported_at';
export const DEFAULT_IMPORT_STOCK = 25;

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const compact = (text: unknown) => String(text ?? '').replace(/\s+/g, '').toLowerCase();
const exactName = (name: string) => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

export interface ImportOptions {
  /** Without this nothing is written. */
  apply?: boolean;
  /** Run again after a finished import. */
  force?: boolean;
  /** Stock for each newly created pack. */
  stock?: number;
}

export async function importWebsiteCatalog({ apply = false, force = false, stock = DEFAULT_IMPORT_STOCK }: ImportOptions = {}) {
  const report: string[] = [];
  const marker = await SystemSettingModel.findOne({ key: IMPORT_MARKER }).lean();
  if (marker && !force) {
    return { alreadyImported: true, report: [`Already imported on ${String(marker.value)}. Nothing to do.`] };
  }

  // ---- Categories
  const categoryIds = new Map<string, unknown>();
  for (const category of await CategoryModel.find().select('slug').lean()) categoryIds.set(category.slug, category._id);
  for (const category of WEBSITE_CATEGORIES) {
    if (categoryIds.has(category.slug)) continue;
    report.push(`+ category  ${category.name}`);
    categoryIds.set(category.slug, apply ? (await CategoryModel.create(category))._id : null);
  }
  const missing = [...new Set(WEBSITE_PRODUCTS.map((p) => p.category))].filter((slug) => !categoryIds.has(slug));
  if (missing.length > 0) {
    throw new Error(`These categories are not in the admin catalog: ${missing.join(', ')}. Add them first.`);
  }

  // ---- Cutting styles
  const styles = new Map<string, { _id: unknown; name: string; defaultExtraChargePaise: number; defaultPrepMinutes: number }>();
  for (const style of await CuttingStyleModel.find().lean()) styles.set(compact(style.name), style);
  for (const cut of WEBSITE_CUTS) {
    if (styles.has(compact(cut.name))) continue;
    report.push(`+ cut       ${cut.name} (₹${cut.charge})`);
    const doc = {
      name: cut.name,
      slug: slugify(cut.name),
      applicableCategorySlugs: cut.categories,
      defaultExtraChargePaise: cut.charge * 100,
      defaultPrepMinutes: 10,
      instructions: cut.note,
    };
    styles.set(compact(cut.name), apply ? await CuttingStyleModel.create(doc) : { _id: null, ...doc });
  }
  const cuttingRules = (names: string[]) =>
    names.map((name) => {
      const style = styles.get(compact(name))!;
      return {
        cuttingStyleId: style._id,
        name: style.name,
        extraChargePaise: style.defaultExtraChargePaise,
        prepMinutes: style.defaultPrepMinutes,
        isAvailable: true,
      };
    });

  // ---- Products
  const variant = (sku: string, pack: WebsitePack, index: number, stockQty: number) => ({
    sku: `${sku}-${slugify(pack.label).toUpperCase()}`,
    label: pack.label,
    weightGrams: pack.grams,
    netWeightGrams: pack.grams,
    mrpPaise: (pack.mrp ?? pack.price) * 100,
    sellingPricePaise: pack.price * 100,
    stockQty,
    isDefault: index === 0,
  });

  const createProduct = async (spec: WebsiteProduct) => {
    const slug = (await ProductModel.exists({ slug: slugify(spec.name) })) ? `${slugify(spec.name)}-web` : slugify(spec.name);
    const sku = (await ProductModel.exists({ sku: spec.sku })) ? `${spec.sku}-WEB` : spec.sku;
    const stockQty = spec.outOfStock ? 0 : stock;
    report.push(
      `+ product   ${spec.name}: ${spec.packs.map((p) => `${p.label} ₹${p.price}`).join(', ')} (stock ${stockQty} each)`
    );
    if (!apply) return;
    await ProductModel.create({
      name: spec.name,
      slug,
      sku,
      categoryId: categoryIds.get(spec.category),
      shortDescription: spec.description,
      description: spec.description,
      status: 'ACTIVE',
      publishedAt: new Date(),
      isBestSeller: Boolean(spec.flags?.bestSeller),
      isNewArrival: Boolean(spec.flags?.newArrival),
      isReadyToCook: Boolean(spec.flags?.readyToCook),
      isFishPrebookEligible: Boolean(spec.flags?.seafood),
      primaryImage: { url: spec.image, alt: spec.name },
      variants: spec.packs.map((pack, i) => variant(sku, pack, i, stockQty)),
      cuttingRules: cuttingRules(spec.cuts),
      ratingAvg: spec.rating?.[0] ?? 0,
      ratingCount: spec.rating?.[1] ?? 0,
      storefront: { legacyId: spec.legacyId, aliases: spec.aliases ?? [], badges: spec.badges ?? [] },
    });
  };

  for (const spec of WEBSITE_PRODUCTS) {
    const linked = await ProductModel.findOne({ 'storefront.legacyId': spec.legacyId });
    if (linked && !force) continue;
    const product = linked || (await ProductModel.findOne({ name: exactName(spec.name), deletedAt: null }));
    if (!product) {
      await createProduct(spec);
      continue;
    }

    // Already in the admin catalog: keep its prices, only add pack sizes and cuts the website also sold.
    const base = product.variants.find((v) => v.isDefault) || product.variants[0];
    const sizes = new Set(product.variants.map((v) => v.weightGrams));
    const newPacks =
      base && base.weightGrams === spec.packs[0].grams
        ? spec.packs
            .filter((pack) => !sizes.has(pack.grams))
            .map((pack) => {
              const times = pack.price / spec.packs[0].price;
              return {
                ...pack,
                price: Math.round((base.sellingPricePaise * times) / 100),
                mrp: Math.round((base.mrpPaise * times) / 100),
              };
            })
        : [];
    const known = new Set(product.cuttingRules.map((rule) => compact(rule.name)));
    const newCuts = cuttingRules(spec.cuts.filter((name) => !known.has(compact(name))));
    report.push(
      `~ product   ${product.name}: keeps ₹${(base?.sellingPricePaise ?? 0) / 100}` +
        (newPacks.length ? `, new packs ${newPacks.map((p) => `${p.label} ₹${p.price}`).join(', ')} (stock ${stock} each)` : '') +
        (newCuts.length ? `, new cuts ${newCuts.map((c) => c.name).join(', ')}` : '')
    );
    if (!apply) continue;
    await ProductModel.updateOne(
      { _id: product._id },
      {
        $set: {
          storefront: {
            legacyId: spec.legacyId,
            aliases: spec.aliases ?? [],
            badges: spec.badges ?? [],
          },
        },
        $push: {
          variants: { $each: newPacks.map((pack) => variant(product.sku, pack, 1, stock)) },
          cuttingRules: { $each: newCuts },
        },
      },
      { runValidators: true }
    );
  }

  for (const { slug, name, aliases } of WEBSITE_ALIASES) {
    const product = await ProductModel.findOne({ deletedAt: null, $or: [{ slug }, { name: exactName(name) }] }).lean();
    if (!product) {
      report.push(`! not found ${name}: its homepage card will stay hidden`);
      continue;
    }
    if (aliases.every((alias) => product.storefront?.aliases?.includes(alias))) continue;
    report.push(`~ product   ${product.name}: homepage card linked`);
    if (apply) await ProductModel.updateOne({ _id: product._id }, { $addToSet: { 'storefront.aliases': { $each: aliases } } });
  }

  // ---- Prices the owner decided. The other packs of the product change by the same share.
  for (const { name, grams, price } of WEBSITE_PRICE_CHANGES) {
    const product = await ProductModel.findOne({ name: exactName(name), deletedAt: null });
    const base = product?.variants.find((v) => v.weightGrams === grams);
    if (!product || !base) {
      report.push(`! not found ${name}: set its price to ₹${price} in the admin panel`);
      continue;
    }
    const oldPaise = base.discountPricePaise || base.sellingPricePaise;
    if (oldPaise === price * 100) continue;
    const changes = product.variants.map((v) => {
      const from = v.discountPricePaise || v.sellingPricePaise;
      const to = Math.round((from * price) / oldPaise) * 100;
      v.sellingPricePaise = to;
      v.discountPricePaise = undefined;
      v.mrpPaise = Math.max(v.mrpPaise, to);
      return `${v.label} ₹${from / 100} -> ₹${to / 100}`;
    });
    report.push(`~ PRICE     ${product.name}: ${changes.join(', ')}`);
    if (apply) await product.save();
  }

  // ---- Coupons
  for (const coupon of WEBSITE_COUPONS) {
    if (await CouponModel.exists({ code: coupon.code })) continue;
    report.push(`+ coupon    ${coupon.code} (${coupon.title}, min ₹${coupon.minOrder})`);
    if (!apply) continue;
    await CouponModel.create({
      code: coupon.code,
      title: coupon.title,
      discountType: coupon.discountType,
      discountValue: coupon.percent,
      minOrderPaise: coupon.minOrder * 100,
      maxDiscountPaise: coupon.cap ? coupon.cap * 100 : undefined,
    });
  }

  // ---- Delivery zones: only PIN codes that no zone has yet
  const zones = await DeliveryZoneModel.find().select('name pincodes').lean();
  const taken = new Set(zones.flatMap((zone) => zone.pincodes));
  const zoneNames = new Set(zones.map((zone) => zone.name));
  for (const zone of WEBSITE_ZONES) {
    const pincodes = zone.pincodes.filter((pin) => !taken.has(pin));
    if (pincodes.length === 0) continue;
    const name = zoneNames.has(zone.name) ? `${zone.name} (Extended)` : zone.name;
    report.push(
      `+ zone      ${name}: ${pincodes.length} PINs, fee ₹${zone.deliveryFee}, min ₹${zone.minOrder}, free above ₹${zone.freeAbove}`
    );
    if (!apply) continue;
    await DeliveryZoneModel.create({
      city: 'Hyderabad',
      name,
      pincodes,
      deliveryFeePaise: zone.deliveryFee * 100,
      minOrderPaise: zone.minOrder * 100,
      freeDeliveryAbovePaise: zone.freeAbove * 100,
    });
  }

  if (apply) {
    await SystemSettingModel.updateOne(
      { key: IMPORT_MARKER },
      { $set: { category: 'CATALOG', value: new Date().toISOString() } },
      { upsert: true }
    );
  }
  return { alreadyImported: false, report };
}

async function runFromCommandLine() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const stockArg = args.find((arg) => arg.startsWith('--stock='));
  const stock = stockArg ? Number(stockArg.slice('--stock='.length)) : DEFAULT_IMPORT_STOCK;
  if (!Number.isInteger(stock) || stock < 0) throw new Error('--stock must be a whole number, for example --stock=40');

  // A preview must not touch the database at all, so Mongoose may not create collections or indexes.
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 8000 });
  console.log(`Database: ${mongoose.connection.name} on ${mongoose.connection.host}`);
  const { alreadyImported, report } = await importWebsiteCatalog({ apply, force: args.includes('--force'), stock });
  console.log(report.join('\n') || 'Everything is already there.');
  if (!alreadyImported) {
    console.log(apply ? '\nDone. The website now uses this catalog.' : '\nPreview only, nothing was saved. Run again with --apply to add this.');
  }
}

if (/importWebsiteCatalog\.(ts|js)$/.test(process.argv[1] || '')) {
  runFromCommandLine()
    .catch((err) => {
      console.error('[IMPORT ERROR]', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}
