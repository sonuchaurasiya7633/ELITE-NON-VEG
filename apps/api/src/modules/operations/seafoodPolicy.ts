import { ProductModel, SystemSettingModel } from '../../database/models/index.js';

export const DEFAULT_SEAFOOD_CUTOFF_HOUR = 22; // 10:00 PM IST
export const DEFAULT_SEAFOOD_CUTOFF_MINUTE = 0;
export const SEAFOOD_DELIVERY_WINDOW_LABEL = 'Tomorrow Morning (8:00 AM – 12:00 PM)';

const SEAFOOD_PATTERN =
  /fish|seafood|sea[\s-]?food|prawn|shrimp|crab|squid|lobster|pomfret|seer|vanjaram|korameenu|rohu|catla|mackerel|salmon|basa|anchovy|king[\s-]?fish|surmai|murrel|tilapia/i;

export function isSeafoodItemLike(item: {
  isFishPrebookEligible?: boolean;
  fulfilmentType?: string;
  category?: string;
  productName?: string;
  name?: string;
  title?: string;
}): boolean {
  if (item.isFishPrebookEligible) return true;
  if (item.fulfilmentType === 'seafood_prebook') return true;
  const hay = `${item.category || ''} ${item.productName || ''} ${item.name || ''} ${item.title || ''}`;
  // A jar of fish or prawn pickle keeps for months: it is delivered like grocery, not with the morning catch.
  return SEAFOOD_PATTERN.test(hay) && !/\b(pickles?|achaar)\b/i.test(hay);
}

/** Returns current wall-clock components in Asia/Kolkata (UTC+05:30). */
export function getIstClock(now = new Date()): {
  hour: number;
  minute: number;
  todayIso: string;
  tomorrowIso: string;
  nextCycleIso: string;
} {
  const istMs = now.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  const hour = ist.getUTCHours();
  const minute = ist.getUTCMinutes();
  const fmt = (offsetDays: number) => {
    const d = new Date(istMs + offsetDays * 86400000);
    return d.toISOString().slice(0, 10);
  };
  return {
    hour,
    minute,
    todayIso: fmt(0),
    tomorrowIso: fmt(1),
    nextCycleIso: fmt(2),
  };
}

export async function getConfiguredSeafoodCutoff(): Promise<{ hour: number; minute: number; label: string }> {
  try {
    const setting = await SystemSettingModel.findOne({ key: 'fish_prebook_cutoff_time' }).lean();
    const raw = typeof setting?.value === 'string' ? setting.value.trim() : '';
    const m = /^(\d{1,2}):(\d{2})$/.exec(raw);
    if (m) {
      const hour = Math.min(23, Math.max(0, Number(m[1])));
      const minute = Math.min(59, Math.max(0, Number(m[2])));
      const h12 = hour % 12 || 12;
      const ampm = hour >= 12 ? 'PM' : 'AM';
      return {
        hour,
        minute,
        label: `${h12}:${String(minute).padStart(2, '0')} ${ampm}`,
      };
    }
  } catch {
    // fallback to default 10:00 PM
  }
  return { hour: DEFAULT_SEAFOOD_CUTOFF_HOUR, minute: DEFAULT_SEAFOOD_CUTOFF_MINUTE, label: '10:00 PM' };
}

export interface SeafoodOrderEvaluation {
  hasSeafood: boolean;
  beforeCutoff: boolean;
  cutoffLabel: string;
  allSeafoodAvailable: boolean;
  unavailableItems: string[];
  recommendedStatus: 'ACCEPTED' | 'ON_HOLD';
  holdReason: string | null;
  deliveryDate: string;
  deliverySlotLabel: string;
}

export async function evaluateSeafoodOrderPolicy(
  rawItems: Array<{
    productId?: unknown;
    productName?: string;
    name?: string;
    title?: string;
    category?: string;
    variantSku?: string;
    sku?: string;
    quantity?: number;
    qty?: number;
    isFishPrebookEligible?: boolean;
    fulfilmentType?: string;
  }>,
  now = new Date()
): Promise<SeafoodOrderEvaluation> {
  const seafoodItems = rawItems.filter((it) => isSeafoodItemLike(it));
  const ist = getIstClock(now);
  const cutoff = await getConfiguredSeafoodCutoff();

  if (seafoodItems.length === 0) {
    return {
      hasSeafood: false,
      beforeCutoff: true,
      cutoffLabel: cutoff.label,
      allSeafoodAvailable: true,
      unavailableItems: [],
      recommendedStatus: 'ACCEPTED',
      holdReason: null,
      deliveryDate: ist.todayIso,
      deliverySlotLabel: 'Same-Day Express (Within 180 mins)',
    };
  }

  const beforeCutoff =
    ist.hour < cutoff.hour || (ist.hour === cutoff.hour && ist.minute < cutoff.minute);

  const unavailableItems: string[] = [];

  for (const item of seafoodItems) {
    const label = String(item.productName || item.name || item.title || 'Seafood Item').trim();
    const requestedQty = Math.max(1, Number(item.quantity ?? item.qty ?? 1));
    const sku = String(item.variantSku || item.sku || '').trim();

    let product: any = null;
    if (item.productId) {
      try {
        product = await ProductModel.findById(item.productId).lean();
      } catch {
        product = null;
      }
    }
    if (!product && sku && sku !== 'EL-WEB-ITEM') {
      product = await ProductModel.findOne({ 'variants.sku': sku }).lean();
    }
    if (!product && label) {
      const escapedFull = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      product = await ProductModel.findOne({ name: new RegExp(`^${escapedFull}$`, 'i') }).lean();
      if (!product) {
        const baseName = label.split('(')[0].trim();
        if (baseName) {
          const escapedBase = baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          product = await ProductModel.findOne({ name: new RegExp(escapedBase, 'i') }).lean();
        }
      }
    }

    if (!product) {
      unavailableItems.push(`${label} (not found in backend stock)`);
      continue;
    }

    if (product.isActive === false || product.status === 'OUT_OF_STOCK' || product.status === 'DISCONTINUED') {
      unavailableItems.push(`${label} (currently unavailable)`);
      continue;
    }

    const variants = Array.isArray(product.variants) ? product.variants : [];
    const matchedVariant = sku ? variants.find((v: any) => v.sku === sku) : null;
    const availableQty = matchedVariant
      ? Number(matchedVariant.stockQty ?? 0)
      : variants.reduce((sum: number, v: any) => sum + Number(v.stockQty ?? 0), 0);

    if (variants.length > 0 && availableQty < requestedQty) {
      unavailableItems.push(`${label} (out of stock)`);
    }
  }

  const allSeafoodAvailable = unavailableItems.length === 0;

  if (!beforeCutoff) {
    return {
      hasSeafood: true,
      beforeCutoff: false,
      cutoffLabel: cutoff.label,
      allSeafoodAvailable,
      unavailableItems,
      recommendedStatus: 'ON_HOLD',
      holdReason: `Seafood order placed after daily ${cutoff.label} cutoff — placed ON HOLD for next available 8:00 AM – 12:00 PM morning delivery.`,
      deliveryDate: ist.nextCycleIso,
      deliverySlotLabel: 'Next Morning Cycle (8:00 AM – 12:00 PM · Held After 10 PM Cutoff)',
    };
  }

  if (!allSeafoodAvailable) {
    return {
      hasSeafood: true,
      beforeCutoff: true,
      cutoffLabel: cutoff.label,
      allSeafoodAvailable: false,
      unavailableItems,
      recommendedStatus: 'ON_HOLD',
      holdReason: `Seafood product currently unavailable in backend stock (${unavailableItems.join(', ')}) — order placed ON HOLD pending catch confirmation.`,
      deliveryDate: ist.tomorrowIso,
      deliverySlotLabel: `${SEAFOOD_DELIVERY_WINDOW_LABEL} · On Hold (Stock Check)`,
    };
  }

  return {
    hasSeafood: true,
    beforeCutoff: true,
    cutoffLabel: cutoff.label,
    allSeafoodAvailable: true,
    unavailableItems: [],
    recommendedStatus: 'ACCEPTED',
    holdReason: null,
    deliveryDate: ist.tomorrowIso,
    deliverySlotLabel: SEAFOOD_DELIVERY_WINDOW_LABEL,
  };
}
