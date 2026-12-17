import { z } from 'zod';
import { CMS_PAGE_SECTIONS, CMS_USER_PAGES } from '../../database/seedCmsPages.js';
import { CmsSectionModel, NavigationMenuModel, SystemSettingModel } from '../../database/models/index.js';

/** A link a customer may click: a page of the website, another website, a phone number or an email address. */
export const isSafeLink = (link: string) => /^(\/(?!\/)|https?:\/\/|tel:|mailto:|#)/i.test(link);
const optionalLink = z
  .string()
  .trim()
  .max(300)
  .refine((v) => !v || isSafeLink(v), 'The link must start with / or https://')
  .default('');
const line = (max: number) => z.string().trim().max(max).default('');

// ==================== BUSINESS DETAILS ====================
const SITE_INFO_KEY = 'site_info';

/** Business details that appear in many places of the website: header, footer, contact page and search results. */
export const siteInfoSchema = z.object({
  name: z.string().trim().min(2, 'Enter the business name').max(80),
  phone: line(30),
  whatsapp: line(30),
  email: line(120),
  ordersEmail: line(120),
  address: line(300),
  hours: line(120),
  footerAbout: line(600),
  newsletterHeading: line(120),
  copyright: line(200),
  facebook: optionalLink,
  instagram: optionalLink,
  x: optionalLink,
  youtube: optionalLink,
  announcementOn: z.boolean().default(false),
  announcementText: line(200),
  announcementUrl: optionalLink,
});
export type SiteInfo = z.infer<typeof siteInfoSchema>;

const SITE_INFO_DEFAULTS: SiteInfo = {
  name: 'Elite Nonveg',
  phone: '+91 947 004 0004',
  whatsapp: '+91 88865 22260',
  email: 'support@elitenonveg.com',
  ordersEmail: 'orders@elitenonveg.com',
  address: 'Plot No 12, Road No 36, Jubilee Hills, Hyderabad, Telangana 500033',
  hours: 'Daily 6:30 AM – 10:30 PM IST',
  footerAbout: '',
  newsletterHeading: 'Subscribe To Our Newsletter',
  copyright: '© 2026 Elite Non-Veg. All rights reserved.',
  facebook: '',
  instagram: '',
  x: '',
  youtube: '',
  announcementOn: false,
  announcementText: '',
  announcementUrl: '',
};

export async function loadSiteInfo(): Promise<SiteInfo> {
  const saved = await SystemSettingModel.findOne({ key: SITE_INFO_KEY }).lean();
  if (saved) return { ...SITE_INFO_DEFAULTS, ...(saved.value as Partial<SiteInfo>) };

  // Not saved yet: use what was typed into the old footer section.
  const footer = await CmsSectionModel.findOne({ key: 'global_footer' }).select('subtitle config.fields').lean();
  const fields = ((footer?.config as { fields?: Partial<SiteInfo> } | undefined)?.fields || {}) as Partial<SiteInfo>;
  const known = Object.fromEntries(Object.entries(fields).filter(([key, value]) => key in SITE_INFO_DEFAULTS && value));
  return { ...SITE_INFO_DEFAULTS, ...known, footerAbout: footer?.subtitle || '' };
}

export async function saveSiteInfo(value: SiteInfo, userId: string): Promise<SiteInfo> {
  await SystemSettingModel.findOneAndUpdate(
    { key: SITE_INFO_KEY },
    { key: SITE_INFO_KEY, category: 'GENERAL', value, updatedBy: userId },
    { upsert: true }
  );
  return value;
}

// ==================== MENUS ====================
export interface MenuLink {
  label: string;
  url: string;
  icon?: string;
  badge?: string;
}

/**
 * The link lists of the website until an admin changes them. The records HEADER, FOOTER_QUICK, FOOTER_POLICIES and
 * MOBILE in older databases were never shown and hold addresses that do not exist, so they are not used.
 */
export const SITE_MENUS: Record<string, { title: string; links: MenuLink[] }> = {
  SITE_MOBILE: {
    title: 'Phone menu',
    links: [
      { label: 'Home', url: '/', icon: 'fa-house' },
      { label: 'Elite Membership', url: '/membership', icon: 'fa-crown', badge: 'VIP' },
      { label: 'Bulk & B2B Orders', url: '/bulk-orders', icon: 'fa-boxes-stacked' },
      { label: 'Kitchen & Cut Blog', url: '/blog', icon: 'fa-book-open' },
      { label: 'Food Safety & Hygiene', url: '/food-safety', icon: 'fa-shield-halved' },
      { label: 'About Elite Nonveg', url: '/about', icon: 'fa-circle-info' },
      { label: 'Support Tickets', url: '/support', icon: 'fa-ticket', badge: '24/7' },
      { label: 'FAQ & Help Center', url: '/faq', icon: 'fa-circle-question' },
      { label: 'Contact Us', url: '/contact', icon: 'fa-headset' },
      { label: 'Join Our Delivery Team', url: '/careers', icon: 'fa-motorcycle' },
    ],
  },
  SITE_FOOTER_LINKS: {
    title: 'Our Links',
    links: [
      { label: 'Home', url: '/', icon: 'fa-house' },
      { label: 'Explore Categories', url: '/shop', icon: 'fa-layer-group' },
      { label: 'Offers & Coupons', url: '/offers', icon: 'fa-tags' },
      { label: 'Explore Membership', url: '/membership', icon: 'fa-crown' },
      { label: 'Track Live Orders', url: '/orders', icon: 'fa-truck-fast' },
      { label: 'Kitchen & Cut Blog', url: '/blog', icon: 'fa-book-open' },
      { label: 'Bulk & B2B Orders', url: '/bulk-orders', icon: 'fa-boxes-stacked' },
    ],
  },
  SITE_FOOTER_SERVICES: {
    title: 'Our Services',
    links: [
      { label: 'Fresh Meat & Seafood', url: '/shop/chicken', icon: 'fa-drumstick-bite' },
      { label: 'Ready-to-Cook & Pickles', url: '/shop/pickles', icon: 'fa-jar' },
      { label: 'My Account', url: '/account', icon: 'fa-user' },
      { label: 'Sign In / Create Account', url: '/login', icon: 'fa-right-to-bracket' },
      { label: 'Shopping Cart & Checkout', url: '/cart', icon: 'fa-bag-shopping' },
      { label: 'Elite Wallet & Referrals', url: '/wallet', icon: 'fa-wallet' },
      { label: 'Check Delivery Coverage', url: '/delivery-zones', icon: 'fa-map-location-dot' },
      { label: 'How to Order', url: '/how-to-order', icon: 'fa-list-check' },
      { label: 'Food Safety & Hygiene', url: '/food-safety', icon: 'fa-shield-halved' },
    ],
  },
  SITE_FOOTER_HELP: {
    title: 'Help Center',
    links: [
      { label: 'Support Tickets', url: '/support', icon: 'fa-ticket' },
      { label: 'FAQ & Support', url: '/faq', icon: 'fa-circle-question' },
      { label: 'Shipping & Delivery Policy', url: '/shipping-policy', icon: 'fa-truck' },
      { label: 'Cancellation & Refund', url: '/refund-policy', icon: 'fa-rotate-left' },
      { label: 'Privacy Policy', url: '/privacy', icon: 'fa-user-shield' },
      { label: 'Terms & Conditions', url: '/terms', icon: 'fa-file-contract' },
      { label: 'Join Our Delivery Team', url: '/careers', icon: 'fa-motorcycle' },
      { label: 'Sitemap', url: '/sitemap', icon: 'fa-sitemap' },
    ],
  },
};

const menuSchema = z.object({
  title: z.string().trim().min(1, 'Enter the heading of the menu').max(60),
  links: z
    .array(
      z.object({
        label: z.string().trim().min(1, 'Every link needs a name').max(60),
        url: z.string().trim().max(300).refine(isSafeLink, 'An address must start with / or https://'),
        icon: z.string().trim().regex(/^[a-z0-9-]*$/).max(40).optional(),
        badge: z.string().trim().max(20).optional(),
      })
    )
    .max(20),
});

export async function loadSiteMenus(): Promise<typeof SITE_MENUS> {
  const saved = await NavigationMenuModel.find({ location: { $in: Object.keys(SITE_MENUS) } }).lean();
  const menus = { ...SITE_MENUS };
  for (const menu of saved) {
    menus[menu.location] = {
      title: menu.title || SITE_MENUS[menu.location].title,
      links: menu.items.map(({ label, url, icon, badge }) => ({ label, url, icon: icon || undefined, badge: badge || undefined })),
    };
  }
  return menus;
}

export async function saveSiteMenu(location: string, body: unknown) {
  const { title, links } = menuSchema.parse(body);
  await NavigationMenuModel.findOneAndUpdate({ location }, { location, title, items: links }, { upsert: true });
  return { title, links };
}

// ==================== PAGES & SECTIONS ====================
export const BUILTIN_PAGE_SLUGS = new Set(CMS_USER_PAGES.map((page) => page.slug));
export const BUILTIN_SECTION_KEYS = new Set(CMS_PAGE_SECTIONS.map((section) => section.key));

/** Sections in older databases that no part of the website shows. The admin panel does not list them. */
export const UNUSED_SECTION_KEYS = [
  'fresh_catch',
  'trending_products',
  'new_arrivals',
  'hygiene_promise',
  'testimonials_blogs',
  'shop_quality_strip',
  'product_freshness_bar',
  'login_hero',
  'from_our_menu',
  // Replaced by the business details
  'global_header',
  'global_footer',
];
const UNUSED = new Set(UNUSED_SECTION_KEYS);

type SectionItem = Record<string, string>;

/**
 * The cards and steps the website shows until an admin edits them. The website used to have these texts in its own
 * code, so a section whose `itemsLive` flag is not set must show them, whatever else the database holds.
 */
export const DEFAULT_SECTION_ITEMS: Record<string, SectionItem[]> = {
  hero_banner: [
    { title: 'Tender, Farm-Fresh Cuts', subtitle: 'Processed with Strict Hygiene', image: '/assets/images/hero-mutton.png', alt: 'Fresh mutton cuts on a serving platter', url: '/shop/mutton' },
    { title: 'Ocean-Fresh Jumbo Prawns', subtitle: 'Cleaned & Vacuum-Sealed Fresh', image: '/assets/images/hero-prawns.png', alt: 'Fresh prawns served with lemon and herbs', url: '/shop/prawns' },
    { title: 'Antibiotic-Free Farm Chicken', subtitle: 'Cut Fresh After You Order', image: '/assets/images/hero-chicken.png', alt: 'Fresh chicken cuts served with herbs and lemon', url: '/shop/chicken' },
    { title: 'Daily Coastal Fish Catch', subtitle: 'Gutted & Chilled at 0–4°C', image: '/assets/images/hero-fish.png', alt: 'Fresh fish cuts served with herbs and lemon', url: '/shop/fish' },
    { title: 'Authentic Hyderabadi Pickles', subtitle: 'Homestyle & Preservative-Free', image: '/assets/images/hero-pickles.png', alt: 'Assorted chicken, mutton, fish and prawn pickles', url: '/shop/pickles' },
    { title: 'Premium Black Pomfret', subtitle: 'Filleted & Cold-Chain Packed', image: '/assets/images/hero-black-fish.png', alt: 'Premium Black Pomfret, filleted and cold-packed', url: '/shop/fish' },
    { title: 'Chef-Crafted Ready-to-Cook', subtitle: 'Marinated for Instant Cooking', image: '/assets/images/hero-ready-to-cook.png', alt: 'Marinated ready-to-cook chicken pieces', url: '/shop/starters' },
    { title: 'Fresh Seer & Sare Steaks', subtitle: 'Zero-Compromise Coastal Taste', image: '/assets/images/hero-sarefish.png', alt: 'Whole fresh sare fish with fish cuts and lemon', url: '/shop/fish' },
  ],
  special_offers: [
    { badge: 'EVERY SUNDAY SPECIAL', title: 'PREMIUM SEAFOOD', subtitle: 'Sea Fish • Jumbo Prawns • Blue Crabs • Lobsters', image: '/assets/images/sunday-seafood-plate.png?v=3', url: '/shop/seafood' },
    { badge: 'TODAY SPECIAL', title: 'TENDER MUTTON', subtitle: '40% OFF', image: '/assets/images/tender-mutton-cutout.png', url: '/shop/mutton' },
    { badge: 'WEEKEND SPECIAL', title: 'CHICKEN BONELESS & CUTS', subtitle: '', image: '/assets/images/raw-chicken-board.png', url: '/shop/chicken' },
    { badge: 'FOR LIMITED TIME ONLY', title: '35% Offer', subtitle: '', image: '/assets/images/promo-products-cutouts.png', url: '/shop/combos' },
  ],
  why_choose_elite: [
    { icon: 'fa-scale-balanced', title: 'Pay only for the meat you eat', subtitle: '' },
    { icon: 'fa-shield-halved', title: 'Raised without antibiotics or hormones', subtitle: '' },
    { icon: 'fa-check', title: 'Fresh, tender and halal', subtitle: 'We prepare your chosen cut after you order.' },
    { icon: 'fa-ban', title: 'No artificial preservatives or flavours', subtitle: 'We don’t use chlorine or nitrites to extend shelf life, add weight or mask odours.' },
    { icon: 'fa-warehouse', title: 'Well-maintained slaughterhouses', subtitle: '' },
    { icon: 'fa-award', title: 'Carefully selected breeds', subtitle: 'We select breeds for flavour and tenderness.' },
    { icon: 'fa-clipboard-check', title: 'Strict quality checks', subtitle: 'We discard any product that falls short of our standards.' },
  ],
  trust_ribbon: [
    { icon: 'fa-shield-halved', title: '100% Farm Fresh', subtitle: 'Direct biosecure sourcing' },
    { icon: 'fa-ban', title: 'No Antibiotic Residue', subtitle: 'Zero hormones or formalin' },
    { icon: 'fa-box-open', title: 'Hygienic Vacuum Pack', subtitle: 'Chilled 0°C - 4°C freshness' },
    { icon: 'fa-clock', title: 'Fresh Cut After Order', subtitle: 'Never pre-cut or frozen' },
  ],
  order_steps: [
    { title: 'Choose your items', subtitle: 'Select your cuts and quantity, then add them to your cart.' },
    { title: 'Place your order', subtitle: 'Enter your Hyderabad address and confirm. For seafood, pre-book a delivery slot.' },
    { title: 'We prepare and pack', subtitle: 'We cut fresh meat to your preference and pack your order for delivery.' },
    { title: 'Out for delivery', subtitle: 'Seafood arrives in your booked slot. Other products arrive within 180 minutes.' },
    { title: 'Receive your order', subtitle: 'Collect your pack at the door and check the items against your order.' },
  ],
  safety_hero: [
    { title: '100% Halal & FSSAI Certified', body: 'Every batch is sourced from audited, hygienic farms and coastal catches.' },
    { title: 'Zero Chemicals or Preservatives', body: 'No chlorine, nitrites, antibiotics, or artificial tenderizers.' },
    { title: 'Cut After You Order', body: 'Never pre-frozen; trimmed fresh to your chosen cutting style.' },
    { title: '0–4°C Vacuum Packaging', body: 'Triple-washed and sealed in food-grade chilled pouches.' },
  ],
  howto_hero: [
    { title: 'Set Hyderabad PIN', subtitle: 'Verify your 6-digit PIN (500001–500115) for live delivery slots.' },
    { title: 'Pick Fresh Cuts', subtitle: 'Browse Chicken, Mutton, Fish, Prawns, Crabs, Starters, Pickles & Eggs.' },
    { title: 'Choose Cutting Style', subtitle: 'Select Bengali cut, Biryani cut, Boneless, Steaks, or Keema.' },
    { title: 'Checkout & Track', subtitle: 'Pay via UPI, Card, Wallet, or COD and track live rider delivery.' },
  ],
  terms_hero: [
    { title: '1. Batch Hygiene & Custom Cuts', body: 'All meat and poultry products are cut after order confirmation from daily halal dawn batches and sealed at 0–4°C.' },
    { title: '2. Fulfilment Separation', body: 'Chicken, mutton, starters, eggs, and pickles ship via Same-Day Hyderabad delivery (within 180 minutes). Fish, prawns, and crabs are accepted before 10:00 PM daily for tomorrow morning delivery between 8:00 AM – 12:00 PM (auto-accepted if available in backend stock, otherwise placed on hold).' },
    { title: '3. Temporary Holds & Substitutions', body: 'Substitutions are never performed without explicit customer approval. Paid orders impacted by unexpected outages are fulfilled, rescheduled, or refunded in full.' },
  ],
};

interface RawSection {
  key: string;
  pageSlug?: string | null;
  isVisible?: boolean | null;
  startsAt?: Date | null;
  expiresAt?: Date | null;
  displayOrder?: number;
  config?: unknown;
}

/** A section as the website and the admin editor use it. */
export function presentSection<T extends RawSection>(section: T) {
  const config = (section.config || {}) as { items?: SectionItem[]; itemsLive?: boolean };
  const defaults = DEFAULT_SECTION_ITEMS[section.key];
  return {
    ...section,
    pageSlug: (section.pageSlug || 'home').toLowerCase(),
    /** Added by an admin. The website draws these with one common design. */
    isCustom: !BUILTIN_SECTION_KEYS.has(section.key) && !UNUSED.has(section.key),
    config: defaults && !config.itemsLive ? { ...config, items: defaults } : config,
  };
}

export const isSectionUsed = (key: string) => !UNUSED.has(key);

export function isInSchedule(item: { startsAt?: Date | null; expiresAt?: Date | null }, now = new Date()) {
  return (!item.startsAt || item.startsAt <= now) && (!item.expiresAt || item.expiresAt > now);
}
