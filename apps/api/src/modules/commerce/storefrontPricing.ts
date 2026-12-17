import { AppError } from '../../middlewares/errorHandler.js';
import {
  loadStorefrontCatalog,
  type StorefrontCatalog,
  type StorefrontProduct,
  type StorefrontZone,
} from '../catalog/storefrontCatalog.js';

const MAX_LINES = 60;
const MAX_QTY = 100;

/** A cart line as the browser sends it. A price in it is never read. */
export interface StorefrontCartItemInput {
  id?: unknown;
  name?: unknown;
  title?: unknown;
  weight?: unknown;
  cut?: unknown;
  qty?: unknown;
}

export interface StorefrontQuoteLine {
  productId: string;
  sku: string;
  name: string;
  category: string;
  isSeafood: boolean;
  weightLabel: string;
  weightGrams: number;
  cut: string | null;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
}

export interface StorefrontQuote {
  lines: StorefrontQuoteLine[];
  zone: StorefrontZone;
  couponCode: string | null;
  subtotalPaise: number;
  discountPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
}

const normalize = (value: unknown): string => String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
/** "500 g" and "500g" are the same pack. */
const compact = (value: unknown): string => normalize(value).replace(/\s+/g, '');

function findProduct(products: StorefrontProduct[], item: StorefrontCartItemInput, name: string) {
  const id = String(item.id ?? '');
  const wanted = normalize(name);
  return (
    products.find((p) => p.id === id || p.productId === id || p.slug === id) ||
    (wanted &&
      (products.find((p) => normalize(p.name) === wanted) ||
        products.find((p) => p.aliases.some((alias) => normalize(alias) === wanted)))) ||
    null
  );
}

function quoteLine(catalog: StorefrontCatalog, item: StorefrontCartItemInput): StorefrontQuoteLine {
  const requestedName = String(item.name || item.title || '').trim();
  const quantity = Number(item.qty ?? 1);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
    throw new AppError(`Invalid quantity for ${requestedName || 'cart item'}`, 400);
  }

  const product = findProduct(catalog.products, item, requestedName);
  if (!product) {
    throw new AppError(
      `${requestedName || 'An item in your cart'} is no longer available. Please remove it and add it again from the shop.`,
      400
    );
  }

  const requestedPack = compact(item.weight) || compact(product.unit);
  const pack = product.packs.find((p) => compact(p.label) === requestedPack);
  if (!pack) throw new AppError(`Pack size "${String(item.weight)}" is not available for ${product.name}`, 400);

  const requestedCut = normalize(item.cut);
  const wantsCut = requestedCut && requestedCut !== 'standard cut';
  const cut = wantsCut ? product.cuts.find((c) => normalize(c.label) === requestedCut) : null;
  if (wantsCut && !cut) {
    throw new AppError(`Cutting style "${String(item.cut)}" is not available for ${product.name}`, 400);
  }

  const unitPricePaise = (pack.price + (cut?.surcharge ?? 0)) * 100;
  return {
    productId: product.productId,
    sku: pack.sku,
    name: product.name,
    category: product.category,
    isSeafood: product.fulfilmentType === 'seafood_prebook',
    weightLabel: pack.label,
    weightGrams: pack.grams,
    cut: cut?.label ?? null,
    unitPricePaise,
    quantity,
    lineTotalPaise: unitPricePaise * quantity,
  };
}

/** Seafood may be ordered without stock: the seafood policy puts that order on hold until the catch is confirmed. */
function checkStock(catalog: StorefrontCatalog, lines: StorefrontQuoteLine[]) {
  const wanted = new Map<string, number>();
  for (const line of lines) {
    if (line.isSeafood) continue;
    const key = `${line.productId}/${line.sku}`;
    const total = (wanted.get(key) || 0) + line.quantity;
    wanted.set(key, total);
    const product = catalog.products.find((p) => p.productId === line.productId)!;
    const available = product.packs.find((p) => p.sku === line.sku)!.available;
    if (total > available) {
      throw new AppError(
        available > 0
          ? `Only ${available} packs of ${line.name} (${line.weightLabel}) are left. Please reduce the quantity.`
          : `${line.name} (${line.weightLabel}) is out of stock. Please remove it from your cart.`,
        400
      );
    }
  }
}

/** A customer who takes the order home from the shop: no delivery fee, no minimum order. */
const SHOP_COUNTER: StorefrontZone = { id: '', name: 'Shop counter', deliveryFee: 0, freeAbove: 0, minOrder: 0, pincodes: [] };

/** Prices a website cart from the given catalog only. */
export function priceStorefrontCart(
  catalog: StorefrontCatalog,
  input: { items: unknown; pincode: unknown; coupon?: unknown; isPickup?: boolean }
): StorefrontQuote {
  const rawItems = Array.isArray(input.items) ? (input.items as StorefrontCartItemInput[]) : [];
  if (rawItems.length === 0) throw new AppError('Your cart is empty', 400);
  if (rawItems.length > MAX_LINES) throw new AppError('Too many items in one order', 400);

  const pincode = String(input.pincode ?? '').trim();
  const zone = input.isPickup ? SHOP_COUNTER : catalog.zones.find((z) => z.pincodes.includes(pincode));
  if (!zone) throw new AppError('Sorry, we do not deliver to this PIN code yet', 400);

  const lines = rawItems.map((item) => quoteLine(catalog, item || {}));
  checkStock(catalog, lines);
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotalPaise, 0) / 100;
  if (subtotal < zone.minOrder) {
    throw new AppError(`Minimum order for ${zone.name} is ₹${zone.minOrder}`, 400);
  }

  const requestedCoupon = String(input.coupon || '').trim().toUpperCase();
  const coupon = catalog.coupons.find((c) => c.code === requestedCoupon && subtotal >= c.minOrder) || null;

  // Coupon amounts round to whole rupees, exactly as the cart shows them.
  let discount = 0;
  if (coupon?.type === 'percent') discount = Math.min(Math.round((subtotal * coupon.value) / 100), coupon.cap ?? Infinity);
  if (coupon?.type === 'fixed') discount = Math.round(coupon.value);
  discount = Math.min(discount, subtotal);
  const deliveryFee = coupon?.type === 'free_delivery' || subtotal >= zone.freeAbove ? 0 : zone.deliveryFee;

  return {
    lines,
    zone,
    couponCode: coupon?.code || null,
    subtotalPaise: subtotal * 100,
    discountPaise: discount * 100,
    deliveryFeePaise: deliveryFee * 100,
    totalPaise: (subtotal - discount + deliveryFee) * 100,
  };
}

/** Prices a website cart from the live admin catalog. */
export async function quoteStorefrontCart(input: { items: unknown; pincode: unknown; coupon?: unknown; isPickup?: boolean }) {
  return priceStorefrontCart(await loadStorefrontCatalog(), input);
}
