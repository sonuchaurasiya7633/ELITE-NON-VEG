/**
 * What can be edited in each built-in section of the website. Only inputs that the website really shows are listed,
 * so nothing in the editor is without effect.
 *
 * text:   'title' | 'badge' | 'subtitle' | 'description' | 'image' | 'cta' (button text and link) | 'ctaLabel'
 * fields: extra texts of this section, saved under config.fields
 * items:  cards or steps. `inputs` as in `text`, plus 'body' | 'url' | 'icon' | 'alt' | 'value' | 'label'.
 *         `fixed` means that the design has exactly these entries.
 */
const HERO = ['badge', 'title', 'subtitle', 'image'];
const POLICY = { text: HERO, items: { name: 'paragraph', inputs: ['title', 'body'] } };

export const SECTION_FORMS = {
  // ---- Home
  hero_banner: { name: 'Big slider on top', text: [], items: { name: 'slide', inputs: ['title', 'subtitle', 'image', 'alt', 'url'] } },
  shop_by_category: { name: 'Category circles', text: ['badge', 'title'], note: 'The circles come from your categories. Change names, photos and order under Categories.' },
  todays_menu: { name: "Today's menu", text: ['title'], note: 'The products come from Products.' },
  best_sellers: { name: 'Best sellers', text: ['title'], note: 'Switch on "Best seller" for a product to show it first.' },
  special_offers: { name: 'Offer cards', text: ['badge', 'title', 'cta'], items: { name: 'offer', inputs: ['badge', 'title', 'subtitle', 'image', 'url'], fixed: true } },
  ready_to_cook: { name: 'Product tabs', text: ['title'], note: 'The products come from Products.' },
  recommended_products: { name: 'Recommended for you', text: ['badge', 'title', 'subtitle', 'cta'] },
  why_choose_elite: { name: 'Why choose us', text: ['badge', 'title'], items: { name: 'reason', inputs: ['title', 'subtitle', 'icon'] } },
  trust_ribbon: { name: 'Trust strip', text: ['title'], items: { name: 'point', inputs: ['title', 'subtitle', 'icon'] } },
  order_steps: { name: 'How to order (5 steps)', text: ['title'], items: { name: 'step', inputs: ['title', 'subtitle'], fixed: true } },
  how_to_order: { name: 'Freshness steps', text: ['badge'], fields: { headingMain: 'Heading' }, items: { name: 'step', inputs: ['title', 'desc', 'icon'], fixed: true } },
  fish_pre_booking: { name: 'Seafood pre-booking', text: ['badge', 'title', 'subtitle', 'cta'], fields: { countdownLabel: 'Text before the countdown' } },
  deals_coupons: { name: 'Coupons and occasions', text: ['badge', 'title', 'cta'], fields: { occasionsTitle: 'Heading of the occasion cards' }, note: 'The coupons come from Coupons.' },
  cms_highlights: { name: 'Campaign banners', text: ['badge', 'title', 'cta'], note: 'The banners are under Banners & Photos.' },
  hyderabad_delivery_coverage: { name: 'Delivery area check', text: ['title', 'subtitle', 'ctaLabel'] },
  join_delivery_team: { name: 'Join our delivery team', text: ['title', 'subtitle', 'ctaLabel'] },
  mobile_app_promo: { name: 'App section', text: ['badge', 'title', 'subtitle'] },
  explore_membership: {
    name: 'Membership section',
    text: ['badge', 'title', 'subtitle', 'cta'],
    fields: { pricePrefix: 'Text before the price' },
    items: { name: 'benefit', inputs: ['title', 'subtitle', 'icon'], fixed: true },
  },
  customer_reviews: { name: 'Customer words', text: ['title'], note: 'The texts are under FAQs & Testimonials.' },

  // ---- Other pages
  cart_header: { name: 'Top of the page', text: ['title', 'subtitle', 'cta'], fields: { emptyTitle: 'Empty cart: heading', emptySubtitle: 'Empty cart: text' } },
  checkout_header: { name: 'Top of the page', text: ['title', 'subtitle'] },
  about_hero: {
    name: 'About us',
    text: ['badge', 'title', 'image', 'description'],
    fields: { storyHeading: 'Heading of the story', farmHeading: 'Second heading', quoteText: 'Quote' },
    items: { name: 'number', inputs: ['value', 'label', 'icon'] },
  },
  contact_hero: {
    name: 'Contact page',
    text: HERO,
    fields: { sectionHeading: 'Heading', formHeading: 'Heading of the form' },
    note: 'Phone, address, email and hours are under Business Details.',
  },
  shipping_hero: POLICY,
  refund_hero: POLICY,
  terms_hero: POLICY,
  safety_hero: POLICY,
  privacy_hero: { text: HERO, items: { name: 'extra paragraph', inputs: ['title', 'body'] } },
  howto_hero: { text: [...HERO, 'cta'], items: { name: 'step', inputs: ['title', 'subtitle'] } },
  faq_hero: { text: HERO, note: 'The questions are under FAQs & Testimonials.' },
  blog_hero: { text: HERO, note: 'The articles are under Blog.' },
};
const PAGE_TOP = { name: 'Top of the page', text: HERO };
const CUSTOM = {
  text: ['badge', 'title', 'subtitle', 'description', 'image', 'cta', 'colour'],
  items: { name: 'card', inputs: ['title', 'subtitle', 'icon'] },
};

export function formFor(section) {
  if (section.isCustom) return CUSTOM;
  return { ...PAGE_TOP, ...SECTION_FORMS[section.key] };
}

/** Sections of the home page that the design keeps next to each other, in their built-in order. */
export const HOME_BLOCKS = [
  ['hero_banner'],
  ['shop_by_category'],
  ['todays_menu', 'best_sellers'],
  ['special_offers'],
  ['ready_to_cook'],
  ['recommended_products'],
  ['why_choose_elite', 'trust_ribbon', 'order_steps'],
  ['how_to_order', 'fish_pre_booking'],
  ['deals_coupons'],
  ['cms_highlights'],
  ['hyderabad_delivery_coverage', 'join_delivery_team'],
  ['mobile_app_promo'],
  ['explore_membership'],
  ['customer_reviews'],
];

/** Splits the sections of a page into the parts that can be moved. */
export function toBlocks(sections, { isHome, hasOwnOrder }) {
  if (!isHome) return sections.map((section) => [section]);
  const byKey = new Map(sections.map((section) => [section.key, section]));
  const blocks = HOME_BLOCKS.map((keys) => keys.map((key) => byKey.get(key)).filter(Boolean)).filter((block) => block.length > 0);
  const known = new Set(HOME_BLOCKS.flat());
  const added = sections.filter((section) => !known.has(section.key)).map((section) => [section]);
  if (!hasOwnOrder) {
    // Added sections stand above the campaign banners until somebody moves them.
    const at = blocks.findIndex((block) => block[0].key === 'cms_highlights');
    blocks.splice(at < 0 ? blocks.length : at, 0, ...added);
    return blocks;
  }
  return [...blocks, ...added].sort((a, b) => (a[0].displayOrder || 0) - (b[0].displayOrder || 0));
}

export const ICONS = [
  ['', 'No icon'],
  ['fa-scissors', 'Scissors'],
  ['fa-snowflake', 'Snowflake'],
  ['fa-truck-fast', 'Delivery'],
  ['fa-shield-halved', 'Shield'],
  ['fa-scale-balanced', 'Scale'],
  ['fa-check', 'Tick'],
  ['fa-ban', 'Nothing added'],
  ['fa-award', 'Award'],
  ['fa-clipboard-check', 'Checked'],
  ['fa-warehouse', 'Building'],
  ['fa-box-open', 'Box'],
  ['fa-clock', 'Clock'],
  ['fa-bolt', 'Fast'],
  ['fa-coins', 'Money'],
  ['fa-star', 'Star'],
  ['fa-leaf', 'Leaf'],
  ['fa-fish-fins', 'Fish'],
  ['fa-drumstick-bite', 'Chicken'],
  ['fa-utensils', 'Kitchen'],
  ['fa-phone', 'Phone'],
  ['fa-crown', 'Crown'],
];
