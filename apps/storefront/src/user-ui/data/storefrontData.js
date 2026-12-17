'use client';

// Text content for the website. Products, prices, packs, cut charges, stock, coupons and delivery zones are
// NOT here: they come from the admin panel through /api/v1/storefront/catalog (see StoreContext).

const CUT_NOTES = {
  'Curry Cut': 'Medium bone-in pieces for gravies',
  'Biryani Cut': 'Larger cuts ideal for dum biryani',
  Boneless: 'Hand-trimmed, zero-bone tender pieces',
  Skinless: 'Cleanly skinned & trimmed',
  'With Skin': 'Skin retained for crisp roasting',
  Steaks: 'Uniform tawa-fry steaks',
  Fillet: 'Boneless fillets, skin removed',
  'Cleaned & Deveined': 'Shell peeled and vein removed',
  Whole: 'Cleaned and kept whole',
  'Bengali Cutting': 'Traditional Bengali-style steaks / pieces',
  'No Tail': 'Tail removed & trimmed clean',
  'One-Third Cuts': 'Even 3-part portions for frying',
  'Head Remove': 'Head removed & gutted',
  'Lines / Scored': 'Scored cuts so masala absorbs deeper',
  'Whole fillets': 'Trimmed whole breast fillets',
  'Butterfly cut': 'Opened flat for grilling and stuffing',
  'Curry pieces': 'Boneless curry-size pieces',
  'Thin slices': 'Thin slices for quick cooking',
  'Stir-fry strips': 'Even strips for stir-fries',
  'Tikka cubes': 'Even cubes for tikka and skewers',
  'Small dice': 'Small dice for fillings and fried rice',
  'Keema (minced)': 'Freshly minced breast',
};

export const SEAFOOD_CATEGORIES = new Set(['fish', 'freshwater', 'prawns', 'crabs', 'seafood']);

/** Extra text for the product page, by website product id. */
export const PRODUCT_ENRICHMENTS = {
  p1: {
    provenance: 'Telangana pasture-raised young goat • Dawn batch',
    nutrition: ['Protein: 21g / 100g', 'Iron-rich bone marrow cuts', 'Zero hormones or tenderizers'],
    preparation: 'Trimmed into juicy bone-in biryani cuts after your order.',
    upsells: ['p11', 'p2'],
  },
  p2: {
    provenance: 'Antibiotic-free farm poultry • Cold-chain 0-4°C',
    nutrition: ['Protein: 23.5g / 100g', 'Low fat: 1.8g / 100g', '128 kcal / 100g'],
    preparation: 'Hand-trimmed boneless, skinless breast cut to your chosen style.',
    upsells: ['p10', 'p11'],
  },
  p3: {
    provenance: 'Daily coastal catch • Icing & vacuum packed',
    nutrition: ['Protein: 20g / 100g', 'Omega-3 fatty acids: 640mg', 'Vitamin D & B12'],
    preparation: 'Descaled and sliced into uniform center steaks.',
    upsells: ['p4', 'p11'],
  },
  p4: {
    provenance: 'Fresh coastal catch • Chilled sea prawns',
    nutrition: ['Protein: 24g / 100g', 'Low calories: 99 kcal', 'Selenium & Zinc rich'],
    preparation: 'Shell-peeled and deveined; choose tail-on or no-tail.',
    upsells: ['p3', 'p11'],
  },
  p5: {
    provenance: 'Telangana freshwater Korameenu • Live-source chilled',
    nutrition: ['Protein: 19.5g / 100g', 'Firm white flesh', 'Natural Omega-3'],
    preparation: 'Cleaned and cut in steaks or Bengali cutting.',
    upsells: ['p4', 'p12'],
  },
  p6: {
    provenance: 'Farm-raised Battay quail • Hygienically dressed',
    nutrition: ['Protein: 22g / 100g', 'Rich in Vitamin B6 & Iron'],
    preparation: 'Supplied dressed as a 4-bird pack.',
    upsells: ['p1', 'p11'],
  },
  p7: {
    provenance: 'Halal-certified dawn goat batch • Triple-washed',
    nutrition: ['High Iron & Vitamin A', 'Protein: 19g / 100g'],
    preparation: 'Cleaned and sanitized boti & liver mixed pack.',
    upsells: ['p1', 'p11'],
  },
  p8: {
    provenance: 'Free-range Natu Kodi • Traditional Telangana breed',
    nutrition: ['Protein: 22g / 100g', 'Lean free-range muscle'],
    preparation: 'Skin-on or skinless country fowl cut into curry pieces.',
    upsells: ['p12', 'p11'],
  },
  p9: {
    provenance: 'Freshwater & coastal mud crabs • Cleaned whole',
    nutrition: ['Protein: 18g / 100g', 'Calcium & Copper rich'],
    preparation: 'Shell cleaned and prepped for masala or pepper roast.',
    upsells: ['p4', 'p3'],
  },
  p10: {
    provenance: 'Ready-to-cook kitchen • Chef-marinated & panko-crusted',
    nutrition: ['Protein: 18g / 100g', 'Zero artificial preservatives'],
    preparation: '4-minute pan or air-fryer preparation.',
    upsells: ['p2', 'p12'],
  },
  p11: {
    provenance: 'Homemade Hyderabadi recipe • Cold-pressed gingelly oil',
    nutrition: ['No artificial preservatives', '250g sealed glass-safe jar'],
    preparation: 'Ready to serve with steamed rice, dal, or dosa.',
    upsells: ['p1', 'p10'],
  },
  p12: {
    provenance: 'Free-range brown hens • Daily farm collection',
    nutrition: ['Protein: 6.5g / egg', 'Golden yolk Omega-3'],
    preparation: 'Packed fresh in cushioned 6-egg cartons.',
    upsells: ['p2', 'p10'],
  },
};

// Configurable storefront category/service hold states (Sec 08)
// Kept clean so active shopping works out of the box, with 1 realistic Pre-book Only notice for Exotics/Seasonal catch
export const DEFAULT_SERVICE_HOLDS = [
  {
    id: 'hold-seafood-prebook',
    scope: 'category',
    target: 'fish',
    targetLabel: 'Freshwater & Seawater Fish',
    state: 'Pre-book Only',
    reason: 'Coastal catch arrives daily at dawn; fish orders are fulfilled in pre-booked Morning (07:00–12:00) or Evening (17:00–21:00) chilled slots.',
    expectedReturn: 'Daily Morning 07:00 AM',
    allowOrder: true,
    alternatives: [
      { label: 'Chicken Boneless & Curry Cuts (Same-Day)', category: 'chicken' },
      { label: 'Ready-to-Cook Starters (180-min delivery)', category: 'starters' },
    ],
  },
];

export const MEMBERSHIP_PLANS = [
  {
    id: 'prime-monthly',
    name: 'Elite Prime Monthly',
    price: 99,
    period: '1 Month',
    perks: ['Free delivery on orders ₹199+', 'Priority 7:00 AM seafood slot', '5% Wallet cashback on every order'],
  },
  {
    id: 'prime-quarterly',
    name: 'Elite Prime Quarterly',
    price: 249,
    period: '3 Months',
    badge: 'Most Popular',
    perks: ['Free express delivery (no minimum)', 'Free custom Bengali / Boneless cutting', '7% Wallet cashback + Birthday Mutton Biryani credit'],
  },
];

export const ORDER_KANBAN_STAGES = [
  { key: 'New', label: 'Order Placed', icon: 'fa-file-invoice' },
  { key: 'Confirmed', label: 'Confirmed', icon: 'fa-circle-check' },
  { key: 'Cutting/Preparing', label: 'Cutting & Sanitizing', icon: 'fa-utensils' },
  { key: 'Packed', label: 'Chilled Vacuum Pack', icon: 'fa-box-open' },
  { key: 'Rider Assigned', label: 'Rider Assigned', icon: 'fa-id-badge' },
  { key: 'Out for Delivery', label: 'Out for Delivery', icon: 'fa-motorcycle' },
  { key: 'Delivered', label: 'Delivered', icon: 'fa-house-circle-check' },
];

export const AEO_FAQS = [
  {
    q: 'How fast does Elite Nonveg deliver in Hyderabad?',
    a: 'Chicken, mutton, eggs, ready-to-cook starters, and homemade pickles are delivered the same day within 180 minutes across primary Hyderabad zones (20–45 minutes in hub areas like Banjara Hills, Jubilee Hills, Madhapur, Gachibowli, Kondapur, Old City, and Secunderabad).',
  },
  {
    q: 'How does Seafood Pre-Booking work separately from same-day meat?',
    a: 'Freshwater fish, seawater fish, prawns, and crabs are pre-booked for dedicated Morning (07:00 AM – 12:00 PM) or Evening (05:00 PM – 09:00 PM) cold-chain slots so your catch is cleaned and sliced fresh right before dispatch.',
  },
  {
    q: 'Can I choose Bengali cutting, boneless, or deveined styles?',
    a: 'Yes. Compatible chicken, mutton, fish, prawn, and crab products let you select cutting styles such as Bengali cutting, boneless, curry cut, biryani cut, no tail, one-third cuts, with skin, skinless, head remove, lines, deveined, or center slices. Cutting options are hidden for eggs and pickles.',
  },
  {
    q: 'How does the First-Order 20% discount (NEW20) work?',
    a: 'Apply code NEW20 (or ELITE20) in your cart or checkout for 20% off your order value, capped at ₹200 per order.',
  },
  {
    q: 'Are your cuts 100% halal and antibiotic-free?',
    a: 'Yes. All poultry and mutton batches are halal-certified, antibiotic- and hormone-free, triple-washed, cut after you order, and vacuum-sealed at 0–4°C with zero chlorine or artificial preservatives.',
  },
  {
    q: 'What happens if an item or cut is temporarily out of stock?',
    a: 'Substitutions are never made automatically without your approval. If a category or cut is on temporary hold, we show the reason, expected return time, alternatives, and a Notify Me alert while keeping paid orders protected.',
  },
  {
    q: 'How can I track my live order?',
    a: 'Visit the Track Live Orders page (/orders) or click Check Order Status in your account. You can view real-time preparation, cold-chain packing, and rider dispatch updates.',
  },
  {
    q: 'How do I reach customer support for order help?',
    a: 'Call +91 98480 12345 (07:00 AM – 09:00 PM daily), message us on WhatsApp, email support@elitenonveg.com, or submit a request on the Contact Us (/contact) page.',
  },
  {
    q: 'What payment methods are accepted?',
    a: 'We accept UPI, Credit/Debit Cards, NetBanking, Wallets via Razorpay, Elite Wallet balance, and Cash on Delivery (COD) for serviceable Hyderabad PIN codes.',
  },
  {
    q: 'Can I cancel an order or request a refund?',
    a: 'Orders can be cancelled before custom cutting begins. If there is any quality, weight, or delivery issue, contact support within 2 hours of delivery for an instant replacement or full refund to your original payment method or Elite Wallet.',
  },
  {
    q: 'Do you accept bulk or party catering orders?',
    a: 'Yes! We supply custom-cut bulk chicken, mutton, prawns, and fish for weddings, parties, and events across Hyderabad. Reach out via the Contact Us (/contact) page with your event date and quantities.',
  },
];

export const VISUAL_DISH_PRESETS = [
  {
    id: 'biryani',
    label: 'Hyderabadi Dum Biryani',
    tags: ['mutton', 'chicken', 'biryani'],
    productIds: ['p1', 'p17', 'p13'],
    recommendedCut: 'Biryani Cut',
  },
  {
    id: 'tawa-fry',
    label: 'Tawa Fish Fry / Masala',
    tags: ['fish', 'vanjaram', 'pomfret', 'slice'],
    productIds: ['p3', 'p18', 'p5'],
    recommendedCut: 'Steaks',
  },
  {
    id: 'prawn-roast',
    label: 'Prawn Masala / Tempura',
    tags: ['prawns', 'seafood', 'deveined'],
    productIds: ['p4', 'p15', 'p9'],
    recommendedCut: 'Cleaned & Deveined',
  },
  {
    id: 'tikka-grill',
    label: 'Chicken Tikka & Skewers',
    tags: ['chicken', 'boneless', 'starters'],
    productIds: ['p2', 'p16', 'p10'],
    recommendedCut: 'Boneless',
  },
];

// The same rule as `isGroceryCategory` in the API: the category decides, never words in a product name.
const GROCERY_CATEGORY = /\b(grocery|groceries|pantry|pickles?|eggs?|masalas?|spices?|oils?|ghee|rice|atta|flours?|dals?|pulses|sauces?)\b/i;
export const isGroceryCategory = (product) => GROCERY_CATEGORY.test(product.categorySlug || product.category || '');

export function isSeafoodCategory(category) {
  return SEAFOOD_CATEGORIES.has(String(category || '').toLowerCase());
}

const compact = (value) => String(value || '').replace(/\s+/g, '').toLowerCase();

/** Cuts the admin allows for this product, cheapest first. There is always a free choice. */
export function getCompatibleCutsForProduct(product) {
  const cuts = (product?.cuts || []).map((cut) => ({ ...cut, id: compact(cut.label), note: CUT_NOTES[cut.label] || '' }));
  if (cuts.length > 0 && cuts[0].surcharge > 0) {
    cuts.unshift({ id: 'standardcut', label: 'Standard cut', surcharge: 0, note: 'Cleaned and cut the usual way' });
  }
  return cuts;
}

/** Pack sizes from the admin catalog, cheapest first. */
export function getWeightVariantsForProduct(product) {
  return (product?.packs || []).map((pack) => ({ ...pack, id: pack.sku, inStock: pack.available > 0 }));
}

export function computeDiscount(subtotal, couponCode, coupons = []) {
  const code = String(couponCode || '').trim().toUpperCase();
  const coupon = coupons.find((c) => c.code === code);
  if (!coupon || subtotal <= 0 || subtotal < coupon.minOrder) return { discount: 0, freeDelivery: false, coupon: null };
  if (coupon.type === 'free_delivery') return { discount: 0, freeDelivery: true, coupon };
  const amount =
    coupon.type === 'percent'
      ? Math.min(Math.round((subtotal * coupon.value) / 100), coupon.cap ?? Infinity)
      : Math.round(coupon.value);
  return { discount: Math.min(amount, subtotal), freeDelivery: false, coupon };
}

/** Delivery time, minimum order and free delivery limit of a zone, in one line. */
export function describeZoneTerms(zone) {
  return [
    zone.tier,
    zone.eta && `Delivery in ${zone.eta}`,
    zone.minOrder > 0 && `Min order ₹${zone.minOrder}`,
    zone.freeAbove > 0 && `Free delivery ≥ ₹${zone.freeAbove}`,
  ].filter(Boolean).join(' • ');
}

/** One line that says what a coupon gives. */
export function describeCoupon(coupon) {
  const min = coupon.minOrder > 0 ? ` on orders above ₹${coupon.minOrder}` : '';
  if (coupon.type === 'free_delivery') return `Free delivery${min}`;
  if (coupon.type === 'fixed') return `₹${coupon.value} off${min}`;
  return `${coupon.value}% off${coupon.cap ? ` up to ₹${coupon.cap}` : ''}${min}`;
}

// Cut names that carts saved before December 2026 may still hold.
const OLD_CUT_NAMES = {
  'normal/currycut': 'currycut',
  normalcut: 'currycut',
  'centerslices/steaks': 'steaks',
  'deveined&cleaned': 'cleaned&deveined',
  bengalicut: 'bengalicutting',
  headremoved: 'headremove',
};

/** The cart line at today's price, or null when that product, pack or cut is not sold any more. */
export function refreshCartLine(line, products) {
  const name = String(line.name || '').trim().toLowerCase();
  const product =
    products.find((p) => p.id === line.id || p.productId === line.id) ||
    products.find((p) => p.name.toLowerCase() === name) ||
    products.find((p) => p.aliases?.some((alias) => alias.toLowerCase() === name));
  if (!product) return null;

  const pack = product.packs.find((p) => compact(p.label) === compact(line.weight || product.unit));
  if (!pack) return null;

  let cut = null;
  const wanted = compact(line.cut);
  if (wanted && wanted !== 'standardcut') {
    cut = product.cuts.find((c) => compact(c.label) === (OLD_CUT_NAMES[wanted] || wanted));
    if (!cut) return null;
  }
  return {
    ...line,
    id: product.id,
    sku: pack.sku,
    name: product.name,
    category: product.category,
    fulfilmentType: product.fulfilmentType,
    weight: pack.label,
    cut: cut?.label || null,
    cutSurcharge: cut?.surcharge || 0,
    price: pack.price + (cut?.surcharge || 0),
  };
}
