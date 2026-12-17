import { CmsPageModel, CmsSectionModel } from './models/index.js';

export interface CmsPageSeed {
  slug: string;
  title: string;
  routePath: string;
  icon: string;
  pageOrder: number;
  pageType: 'STOREFRONT' | 'POLICY' | 'STATIC' | 'LANDING';
  content: string;
  seo: { title: string; description: string };
}

export interface CmsSectionSeed {
  key: string;
  pageSlug: string;
  sectionType: string;
  title: string;
  subtitle?: string;
  displayOrder: number;
  isVisible?: boolean;
  backgroundColor?: string;
  layout?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  config?: {
    badge?: string;
    description?: string;
    secondaryCtaLabel?: string;
    secondaryCtaUrl?: string;
    imageUrl?: string;
    mobileImageUrl?: string;
    textColor?: string;
    items?: Array<Record<string, unknown>>;
    fields?: Record<string, string>;
    [extra: string]: unknown;
  };
}

export const CMS_USER_PAGES: CmsPageSeed[] = [
  { slug: 'home', title: 'Home Page', routePath: '/', icon: 'Home', pageOrder: 1, pageType: 'STOREFRONT', content: 'Main Elite Nonveg storefront homepage with hero, categories, menu, best sellers, showcase tabs, pre-booking, offers, app, membership, coverage, and reviews.', seo: { title: 'Elite Nonveg — Fresh-Cut Meat, Coastal Fish, Prawns & Pickles', description: 'Order fresh-cut chicken, tender goat mutton, coastal Vanjaram steaks, prawns, ready-to-cook marinades & Andhra pickles delivered chilled (0-4°C) across Hyderabad.' } },
  { slug: 'shop', title: 'Shop & Categories', routePath: '/shop', icon: 'ShoppingBag', pageOrder: 2, pageType: 'STOREFRONT', content: 'Catalog & category filter page with smart search, cut filters, fulfilment toggles, and pack weights.', seo: { title: 'Shop Fresh Cuts & Seafood | Elite Nonveg Hyderabad', description: 'Browse fresh-cut chicken, goat mutton, coastal fish, prawns, crabs, ready-to-cook starters & pickles.' } },
  { slug: 'product', title: 'Product Detail', routePath: '/product', icon: 'Package', pageOrder: 3, pageType: 'STOREFRONT', content: 'Product detail page template with weight packs, custom cuts, nutrition info, cold-chain promises, and related cuts.', seo: { title: 'Product Details & Fresh Cut Options | Elite Nonveg', description: 'Choose exact pack weights and custom butcher cuts delivered hygienically chilled.' } },
  { slug: 'offers', title: 'Offers & Wallet', routePath: '/offers', icon: 'Tag', pageOrder: 4, pageType: 'STOREFRONT', content: 'Instant coupon showcase, Elite Wallet balance & top-up, referral rewards, and Prime preview.', seo: { title: 'Offers, Coupons & Elite Wallet | Elite Nonveg', description: 'Apply coupon codes like NEW20, SEAFOOD15, FREEDEL and earn cashback.' } },
  { slug: 'membership', title: 'Elite Membership', routePath: '/membership', icon: 'Crown', pageOrder: 5, pageType: 'STOREFRONT', content: 'Elite Prime Membership plans, free delivery, zero cut fee, 7 AM priority fish slots, and cashback perks.', seo: { title: 'Elite Prime Membership | Elite Nonveg Hyderabad', description: 'Unlock free express delivery, priority morning seafood slots, and up to 7% wallet cashback.' } },
  { slug: 'cart', title: 'Shopping Cart', routePath: '/cart', icon: 'ShoppingCart', pageOrder: 6, pageType: 'STOREFRONT', content: 'Shopping cart page with free-delivery tracker, custom cut review, and empty cart prompt.', seo: { title: 'Your Cart | Elite Nonveg', description: 'Review your fresh-cut meat and seafood items before express checkout.' } },
  { slug: 'checkout', title: 'Checkout', routePath: '/checkout', icon: 'CreditCard', pageOrder: 7, pageType: 'STOREFRONT', content: 'Hyderabad delivery address, slot selection with 10 PM daily seafood cutoff notice, and Razorpay / COD checkout.', seo: { title: 'Fast Checkout | Elite Nonveg', description: 'Complete your order via Razorpay UPI/Card or Cash on Delivery.' } },
  { slug: 'orders', title: 'Orders & Live Tracking', routePath: '/orders', icon: 'Truck', pageOrder: 8, pageType: 'STOREFRONT', content: 'Live order status tracker, OTP verification badge, pre-booking status, and invoice summary.', seo: { title: 'Track Your Order | Elite Nonveg', description: 'Track fresh cut preparation, dispatch, and OTP handover live.' } },
  { slug: 'account', title: 'Customer Account', routePath: '/account', icon: 'User', pageOrder: 9, pageType: 'STOREFRONT', content: 'Customer dashboard with profile details, loyalty points, Elite Wallet, saved addresses, and communication preferences.', seo: { title: 'My Account & Loyalty | Elite Nonveg', description: 'Manage saved Hyderabad addresses, loyalty wallet, and privacy preferences.' } },
  { slug: 'login', title: 'Login & Signup', routePath: '/login', icon: 'KeyRound', pageOrder: 10, pageType: 'STOREFRONT', content: 'Fingerprint sign-in and new customer account creation page.', seo: { title: 'Sign In or Create Account | Elite Nonveg', description: 'Quick fingerprint login to track orders and earn Elite loyalty rewards.' } },
  { slug: 'delivery-zones', title: 'Delivery Zones', routePath: '/delivery-zones', icon: 'MapPin', pageOrder: 11, pageType: 'STOREFRONT', content: 'Hyderabad PIN code serviceability checker, Primary & Extended delivery hubs, ETA & minimums.', seo: { title: 'Hyderabad Delivery Zones & PIN Checker | Elite Nonveg', description: 'Check 90-180 min express meat delivery availability in your Hyderabad PIN code.' } },
  { slug: 'about', title: 'About Us', routePath: '/about', icon: 'Info', pageOrder: 12, pageType: 'STOREFRONT', content: 'Our Hyderabad story since 2015, farm-to-table sourcing, cold-chain hygiene, and butcher promise.', seo: { title: 'About Elite Nonveg — Hyderabad Heritage Since 2015', description: '100% chemical-free seafood and farm-fresh antibiotic-free meats delivered at 0-4°C.' } },
  { slug: 'contact', title: 'Contact Us', routePath: '/contact', icon: 'Phone', pageOrder: 13, pageType: 'STOREFRONT', content: 'Customer support phone, WhatsApp helpline, kitchen hub address, working hours, and contact message form.', seo: { title: 'Contact Us | Elite Nonveg Hyderabad', description: 'Reach our Hyderabad customer care team via phone, WhatsApp, or email.' } },
  { slug: 'bulk-orders', title: 'Bulk & B2B Orders', routePath: '/bulk-orders', icon: 'Boxes', pageOrder: 14, pageType: 'STOREFRONT', content: 'Wholesale bulk cuts for events/HoReCa and supplier onboarding enquiries.', seo: { title: 'Bulk Catering & B2B Meat Supply | Elite Nonveg', description: 'Order bulk chicken, mutton & seafood for weddings, parties, hotels, and restaurants.' } },
  { slug: 'blog', title: 'Blog & Kitchen Guides', routePath: '/blog', icon: 'BookOpen', pageOrder: 15, pageType: 'STOREFRONT', content: 'Cooking tips, Hyderabadi recipes, seafood buying guides, and hygiene explainers.', seo: { title: 'Recipes & Fresh Meat Guides | Elite Nonveg Blog', description: 'Expert cooking tips, biryani cut guides, and coastal fish recipes.' } },
  { slug: 'support', title: 'Support Tickets', routePath: '/support', icon: 'LifeBuoy', pageOrder: 16, pageType: 'STOREFRONT', content: '2-way customer support ticket desk linked with Admin Support Portal.', seo: { title: 'Customer Support Desk | Elite Nonveg', description: 'Raise or track a support ticket for order, delivery, or freshness queries.' } },
  { slug: 'careers', title: 'Careers & Fleet', routePath: '/careers', icon: 'Briefcase', pageOrder: 17, pageType: 'STOREFRONT', content: 'Delivery fleet partner hiring, butcher roles, and operations opportunities across Hyderabad.', seo: { title: 'Careers & Delivery Partner Fleet | Elite Nonveg', description: 'Join our Ather EV delivery fleet or cold-chain processing team in Hyderabad.' } },
  { slug: 'how-to-order', title: 'How to Order Guide', routePath: '/how-to-order', icon: 'ListChecks', pageOrder: 18, pageType: 'STOREFRONT', content: 'Step-by-step customer guide for express meat orders and 10 PM coastal seafood pre-booking.', seo: { title: 'How to Order | Elite Nonveg', description: 'Pick cut & weight, fresh butcher prep, and OTP-verified doorstep delivery.' } },
  { slug: 'food-safety', title: 'Food Safety & Hygiene', routePath: '/food-safety', icon: 'ShieldCheck', pageOrder: 19, pageType: 'STOREFRONT', content: 'FSSAI certification, RO-water cleaning, 0-4°C unbroken cold-chain, and chemical-free guarantees.', seo: { title: 'Food Safety & 0-4°C Cold Chain | Elite Nonveg', description: 'How we ensure antibiotic-free poultry and ammonia-free coastal fish.' } },
  { slug: 'shipping-policy', title: 'Shipping Policy', routePath: '/shipping-policy', icon: 'FileText', pageOrder: 20, pageType: 'POLICY', content: 'Same-day meat delivery (90-180 mins) and tomorrow morning 8 AM - 12 PM coastal seafood pre-book policy.', seo: { title: 'Shipping & Delivery Policy | Elite Nonveg', description: 'Delivery slots, 10 PM daily seafood cutoff, and fee thresholds.' } },
  { slug: 'refund-policy', title: 'Refund Policy', routePath: '/refund-policy', icon: 'RotateCcw', pageOrder: 21, pageType: 'POLICY', content: 'Order cancellation rules, freshness & weight replacement guarantee, and Razorpay refund timelines.', seo: { title: 'Cancellation & Refund Policy | Elite Nonveg', description: '100% freshness guarantee and instant refund/substitution policies.' } },
  { slug: 'faq', title: 'FAQs', routePath: '/faq', icon: 'HelpCircle', pageOrder: 22, pageType: 'POLICY', content: 'Frequently asked questions on custom cuts, 10 PM seafood pre-booking, payments, and delivery.', seo: { title: 'Frequently Asked Questions | Elite Nonveg', description: 'Answers about fresh-cut preparation, delivery zones, and pre-booking.' } },
  { slug: 'privacy', title: 'Privacy Policy', routePath: '/privacy', icon: 'Lock', pageOrder: 23, pageType: 'POLICY', content: 'Customer data protection, consent choices, and account deletion rights.', seo: { title: 'Privacy Policy | Elite Nonveg', description: 'How Elite Nonveg protects customer data and consent preferences.' } },
  { slug: 'terms', title: 'Terms & Conditions', routePath: '/terms', icon: 'Scale', pageOrder: 24, pageType: 'POLICY', content: 'Terms of service, batch cut policy, fulfilment separation, substitutions, and offer caps.', seo: { title: 'Terms & Conditions | Elite Nonveg', description: 'Legal terms governing orders placed on Elite Nonveg Hyderabad.' } },
  { slug: 'global', title: 'Global Header & Footer', routePath: '/', icon: 'Layout', pageOrder: 25, pageType: 'STOREFRONT', content: 'Sitewide top announcement bar, brand tagline, footer contact info, hours, and copyright.', seo: { title: 'Global Site Chrome | Elite Nonveg', description: 'Announcement strip, support contact, and footer links.' } },
];

export const CMS_PAGE_SECTIONS: CmsSectionSeed[] = [
  // ==================== 1. HOME PAGE (/) ====================
  {
    key: 'hero_banner',
    pageSlug: 'home',
    sectionType: 'HERO',
    title: 'Fresh Cuts, Zero Compromise — Delivered Chilled in 90–180 Min',
    subtitle: 'Tender antibiotic-free chicken, goat mutton, coastal Vanjaram steaks & tiger prawns cut fresh after you order.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'SPLIT',
    ctaLabel: 'Shop Fresh Cuts',
    ctaUrl: '/shop',
    config: {
      badge: '100% FRESH-CUT • HYDERABAD COLD CHAIN',
      description: 'Never pre-cut or frozen. Packed in food-grade vacuum pouches at 0–4°C and delivered straight to your Hyderabad kitchen.',
      secondaryCtaLabel: 'Schedule Delivery',
      secondaryCtaUrl: '/shop',
      imageUrl: '/assets/images/hero-prawns.png',
      textColor: '#FFFFFF',
      fields: {
        stat1Value: '90–180 Min',
        stat1Label: 'Hyderabad Express',
        stat2Value: 'Cut Fresh',
        stat2Label: 'On Order',
        stat3Value: '4.9 ★',
        stat3Label: '0–4°C Hygienic',
      },
    },
  },
  {
    key: 'shop_by_category',
    pageSlug: 'home',
    sectionType: 'CATEGORIES',
    title: 'Explore Categories',
    subtitle: 'Hand-trimmed chicken, tender goat, freshwater fish, coastal seafood, ready-to-cook marinades & authentic pickles',
    displayOrder: 2,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'GRID',
    ctaLabel: 'Browse All Categories',
    ctaUrl: '/shop',
    config: { badge: 'CURATED CATEGORIES' },
  },
  {
    key: 'todays_menu',
    pageSlug: 'home',
    sectionType: 'FRESH_CATCH',
    title: "Today's Menu",
    subtitle: 'Fresh-cut morning stocks ready for fast doorstep delivery across Hyderabad',
    displayOrder: 3,
    isVisible: true,
    backgroundColor: '#F8FAFC',
    layout: 'GRID',
    ctaLabel: 'View Full Menu',
    ctaUrl: '/shop',
    config: { badge: 'MORNING BUTCHER CUTS' },
  },
  {
    key: 'best_sellers',
    pageSlug: 'home',
    sectionType: 'BEST_SELLERS',
    title: 'Best Selling',
    subtitle: 'Most re-ordered fresh cuts across Hyderabad households this week',
    displayOrder: 4,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'CAROUSEL',
    ctaLabel: 'Shop Best Sellers',
    ctaUrl: '/shop',
    config: { badge: 'HYDERABAD TOP PICKS' },
  },
  {
    key: 'special_offers',
    pageSlug: 'home',
    sectionType: 'OFFERS',
    title: 'Special Offers & Combos',
    subtitle: 'Value family feast packs, biryani combos & weekend butcher specials',
    displayOrder: 5,
    isVisible: true,
    backgroundColor: '#F8FAFC',
    layout: 'GRID',
    ctaLabel: 'All Special Offers',
    ctaUrl: '/offers',
    config: { badge: 'VALUE COMBOS & DEALS' },
  },
  {
    key: 'ready_to_cook',
    pageSlug: 'home',
    sectionType: 'SHOWCASE_TABS',
    title: 'Ready-to-Cook & Fresh Cuts',
    subtitle: 'Switch tabs across Seafood, Freshwater Fish, Chicken, Mutton, Ready-to-Cook & Homemade Pickles',
    displayOrder: 6,
    isVisible: true,
    backgroundColor: '#F1F5F9',
    layout: 'TABS',
    ctaLabel: 'View All',
    ctaUrl: '/shop',
    config: { badge: 'CHEF MARINADES & COASTAL CATCH' },
  },
  {
    key: 'recommended_products',
    pageSlug: 'home',
    sectionType: 'RECOMMENDED',
    title: 'Recommended for You',
    subtitle: 'Hand-picked fresh cuts, coastal catch & chef specials tailored to your kitchen.',
    displayOrder: 7,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'GRID',
    ctaLabel: 'Explore Full Menu',
    ctaUrl: '/shop',
    config: { badge: 'CURATED FRESHNESS' },
  },
  {
    key: 'why_choose_elite',
    pageSlug: 'home',
    sectionType: 'HYGIENE',
    title: 'Why Choose Elite Non-Veg?',
    subtitle: 'Direct farm & harbour sourcing, RO-washed cuts, zero ammonia & unbroken 0–4°C cold chain',
    displayOrder: 8,
    isVisible: true,
    backgroundColor: '#F8FAFC',
    layout: 'CARDS',
    config: {
      badge: 'THE ELITE PROMISE',
      items: [
        { title: 'Cut Fresh After Order', subtitle: 'Zero pre-cut or frozen stock in cold storage', icon: 'fa-scissors' },
        { title: '0–4°C Unbroken Cold Chain', subtitle: 'Packed hygienically in food-grade vacuum trays', icon: 'fa-snowflake' },
        { title: 'Zero Chemicals & Antibiotics', subtitle: 'Residue-free farms & ammonia-free harbour catch', icon: 'fa-shield-halved' },
        { title: '100% Weight Accuracy', subtitle: 'Net weight measured after cleaning & custom trimming', icon: 'fa-scale-balanced' },
      ],
    },
  },
  {
    key: 'how_to_order',
    pageSlug: 'home',
    sectionType: 'STEPS',
    title: 'How to Order',
    subtitle: 'Three simple steps from butcher block to your Hyderabad kitchen',
    displayOrder: 9,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'STEPS',
    config: {
      badge: 'Zero preservatives • 100% cold-chain',
      fields: {
        headingMain: 'How Elite Nonveg Delivers Guaranteed Freshness',
      },
      items: [
        { step: '01', title: 'Pick Cut & Weight', desc: 'Choose 250g–2kg and custom cuts like Curry, Biryani, Boneless, or Bengali.', icon: 'fa-scissors' },
        { step: '02', title: 'Cut Fresh After Order', desc: 'Never pre-cut or frozen. Hygienically cleaned & sealed at 0–4°C cold-chain.', icon: 'fa-snowflake' },
        { step: '03', title: 'Express Delivery + OTP', desc: 'Delivered in 90–180 mins across Hyderabad with verified OTP handover.', icon: 'fa-truck-fast' },
      ],
    },
  },
  {
    key: 'trust_ribbon',
    pageSlug: 'home',
    sectionType: 'TRUST_STRIP',
    title: 'Fresh and Healthy. Always.',
    displayOrder: 8,
    backgroundColor: '#FFFFFF',
    layout: 'CARDS',
  },
  {
    key: 'order_steps',
    pageSlug: 'home',
    sectionType: 'STEPS',
    title: 'How to Order',
    displayOrder: 9,
    backgroundColor: '#FFFFFF',
    layout: 'STEPS',
  },
  {
    key: 'fish_pre_booking',
    pageSlug: 'home',
    sectionType: 'FISH_PREBOOK',
    title: "Reserve Tomorrow's 8:00 AM – 12:00 PM Fresh Fish & Prawns",
    subtitle: 'Book before 10:00 PM daily • Available catch accepted instantly for tomorrow morning 8:00 AM – 12:00 PM delivery (otherwise held for confirmation).',
    displayOrder: 10,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'BANNER',
    ctaLabel: 'Pre-Book Seafood',
    ctaUrl: '/shop/seafood',
    config: {
      badge: 'COASTAL CATCH PRE-BOOKING OPEN',
      fields: {
        countdownLabel: '10:00 PM CUTOFF IN',
      },
    },
  },
  {
    key: 'deals_coupons',
    pageSlug: 'home',
    sectionType: 'COUPONS',
    title: "Tap to Apply Today's Best Coupons",
    subtitle: 'Order by Occasion & instant Hyderabad savings at checkout',
    displayOrder: 11,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'GRID',
    ctaLabel: 'View All Offers',
    ctaUrl: '/offers',
    config: {
      badge: 'INSTANT SAVINGS',
      fields: {
        occasionsTitle: 'Order by Occasion — Curated Fresh Packs',
      },
    },
  },
  {
    key: 'cms_highlights',
    pageSlug: 'home',
    sectionType: 'HIGHLIGHTS',
    title: "Today's Highlights",
    subtitle: 'Live campaigns, seasonal catch notices & curated combo banners from Admin CMS',
    displayOrder: 12,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'GRID',
    ctaLabel: 'View All Offers ›',
    ctaUrl: '/offers',
    config: { badge: 'LIVE FEATURED CAMPAIGNS' },
  },
  {
    key: 'mobile_app_promo',
    pageSlug: 'home',
    sectionType: 'APP_PROMO',
    title: 'Get the Elite Nonveg App',
    subtitle: 'Order custom meat cuts, schedule tomorrow 8 AM coastal fish slots, and track live EV rider delivery in one tap.',
    displayOrder: 13,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'SPLIT',
    ctaLabel: 'App Store (Coming Soon)',
    ctaUrl: '/shop',
    config: {
      badge: 'ELITE MOBILE EXPERIENCE',
      secondaryCtaLabel: 'Google Play (Coming Soon)',
      secondaryCtaUrl: '/shop',
      description: 'Save favourite custom cuts, re-order in 5 seconds, and get instant push alerts when your morning catch is dispatched.',
    },
  },
  {
    key: 'explore_membership',
    pageSlug: 'home',
    sectionType: 'MEMBERSHIP',
    title: 'Explore Membership & Unlock Prime Freshness Benefits',
    subtitle: 'Enjoy exclusive Hyderabad coupon offers, free express delivery, priority 7:00 AM coastal seafood pre-booking slots, zero surcharge on custom cuts, and up to 7% wallet cashback inside Membership.',
    displayOrder: 14,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'BANNER',
    ctaLabel: 'Explore Membership',
    ctaUrl: '/membership',
    config: {
      badge: 'Elite Prime Membership',
      fields: {
        pricePrefix: 'Plans Starting From',
      },
      items: [
        { title: 'Free Delivery', subtitle: 'Across Hyderabad zones', icon: 'fa-truck-fast' },
        { title: 'Zero Cut Fee', subtitle: 'Bengali, Boneless & Biryani cuts', icon: 'fa-scissors' },
        { title: 'Up to 7% Cashback', subtitle: 'Credited to Elite Wallet', icon: 'fa-coins' },
      ],
    },
  },
  {
    key: 'hyderabad_delivery_coverage',
    pageSlug: 'home',
    sectionType: 'DELIVERY_COVERAGE',
    title: 'Hyderabad Delivery Coverage',
    subtitle: 'Enter your Hyderabad PIN code to check your delivery zone.',
    displayOrder: 15,
    isVisible: true,
    backgroundColor: '#EFF6FF',
    layout: 'SPLIT',
    ctaLabel: 'Check Your PIN Code',
    ctaUrl: '/delivery-zones',
    config: { badge: '90+ HYDERABAD PINCODES' },
  },
  {
    key: 'join_delivery_team',
    pageSlug: 'home',
    sectionType: 'CAREERS_BANNER',
    title: 'Join Our Delivery Team',
    subtitle: 'Deliver with Elite Nonveg in Hyderabad — Earn weekly payouts with EV fleet support.',
    displayOrder: 16,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'SPLIT',
    ctaLabel: 'Join Us',
    ctaUrl: '/careers',
    config: { badge: 'HYDERABAD RIDER FLEET' },
  },
  {
    key: 'customer_reviews',
    pageSlug: 'home',
    sectionType: 'TESTIMONIALS',
    title: 'Customer Reviews',
    subtitle: 'Verified ratings and feedback from Hyderabad families ordering every week',
    displayOrder: 17,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'GRID',
    config: { badge: '4.9/5 VERIFIED RATINGS' },
  },

  // ==================== 2. SHOP PAGE (/shop) ====================
  {
    key: 'shop_header',
    pageSlug: 'shop',
    sectionType: 'PAGE_HERO',
    title: 'Fresh Cuts, Seafood & Ready-to-Cook Market',
    subtitle: 'Search by dish, cut, or ingredient — all fresh-cut to order at 0–4°C across Hyderabad.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'BANNER',
    config: {
      badge: 'LIVE HYDERABAD CATALOG',
      imageUrl: '/assets/images/all-banner.jpg',
      fields: {
        searchPlaceholder: 'Search chicken, mutton, vanjaram, biryani cut...',
        emptyTitle: 'No matching cuts found',
        emptySubtitle: 'Try clearing filters or search by a nearby cut like Biryani, Curry, or Prawns.',
      },
    },
  },
  {
    key: 'shop_quality_strip',
    pageSlug: 'shop',
    sectionType: 'TRUST_STRIP',
    title: 'Shop Freshness Guarantees',
    subtitle: 'Displayed above product results across categories',
    displayOrder: 2,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'CARDS',
    config: {
      items: [
        { title: 'Cut Fresh After Order', subtitle: 'Prepared after you confirm', icon: 'fa-scissors' },
        { title: 'Daily 10 PM Seafood Cutoff', subtitle: '8:00 AM – 12:00 PM tomorrow delivery', icon: 'fa-fish-fins' },
        { title: '0–4°C Vacuum Cold Chain', subtitle: 'Zero preservatives or added water', icon: 'fa-snowflake' },
      ],
    },
  },

  // ==================== 3. PRODUCT DETAIL PAGE (/product) ====================
  {
    key: 'product_freshness_bar',
    pageSlug: 'product',
    sectionType: 'PRODUCT_INFO',
    title: 'Why Order This Cut from Elite Nonveg?',
    subtitle: 'Precision weight packs, zero water injection, and hygiene-certified butcher stations.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'CARDS',
    config: {
      badge: 'CUT-TO-ORDER STANDARD',
      fields: {
        seafoodCutoffNotice: 'Daily Seafood Cutoff: Order before 10:00 PM for tomorrow 8:00 AM – 12:00 PM morning delivery (instant confirmation if in stock, else held for sourcing).',
        sameDayNotice: 'Same-Day Express: Fresh-cut on order and delivered in 90–180 minutes across Hyderabad.',
        relatedHeading: 'Customers Also Ordered Fresh',
      },
    },
  },

  // ==================== 4. OFFERS & WALLET (/offers) ====================
  {
    key: 'offers_hero',
    pageSlug: 'offers',
    sectionType: 'PAGE_HERO',
    title: 'Offers, Prime Membership & Elite Wallet',
    subtitle: 'Apply instant Hyderabad coupon codes, unlock Prime delivery benefits, manage wallet credits, and explore our fresh-cut services.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'BANNER',
    ctaLabel: 'Shop Fresh Cuts →',
    ctaUrl: '/shop',
    config: {
      badge: 'Exclusive Hyderabad Offers',
      fields: {
        couponsHeading: 'Fresh Savings, Coupons & Prime Benefits',
        couponsSubheading: 'Apply instant coupon codes or unlock free express delivery & wallet cashback across Hyderabad.',
        plansHeading: 'Elite Prime Membership Plans',
      },
    },
  },

  // ==================== 5. MEMBERSHIP (/membership) ====================
  {
    key: 'membership_hero',
    pageSlug: 'membership',
    sectionType: 'PAGE_HERO',
    title: 'Elite Prime Membership Plans',
    subtitle: 'Free express delivery, zero custom cut surcharges, 7 AM priority coastal catch slots & instant wallet cashback.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#991B1B',
    layout: 'BANNER',
    ctaLabel: 'Join Elite Prime',
    ctaUrl: '/membership',
    config: {
      badge: 'PRIME FRESHNESS CLUB',
      fields: {
        comparisonHeading: 'Full Plan Comparison',
        conciergeHeading: 'Dedicated Butcher & Chef Concierge Support',
      },
    },
  },

  // ==================== 6. CART (/cart) ====================
  {
    key: 'cart_header',
    pageSlug: 'cart',
    sectionType: 'PAGE_HERO',
    title: 'Your Fresh Order Cart',
    subtitle: 'Review pack weights, custom cuts, and active Hyderabad coupons before checkout.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'BANNER',
    ctaLabel: 'Explore Fresh Menu',
    ctaUrl: '/shop',
    config: {
      fields: {
        emptyTitle: 'Your cart is empty',
        emptySubtitle: 'Explore our fresh-cut chicken, goat mutton, coastal seafood, and pickles.',
        freeDeliveryMsg: 'Free delivery unlocked on orders above ₹499 across Hyderabad.',
      },
    },
  },

  // ==================== 7. CHECKOUT (/checkout) ====================
  {
    key: 'checkout_header',
    pageSlug: 'checkout',
    sectionType: 'PAGE_HERO',
    title: 'Fast Checkout',
    subtitle: 'Choose your Hyderabad address, delivery window, and Razorpay or COD payment.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'BANNER',
    config: {
      fields: {
        addressHeading: 'Delivery Address',
        slotHeading: 'Choose Delivery Time',
        seafoodRuleNote: 'Seafood Cutoff: Book before 10:00 PM daily for tomorrow morning 8:00 AM – 12:00 PM delivery.',
        paymentHeading: 'Payment Method',
        successTitle: 'Order Confirmed & Scheduled!',
      },
    },
  },

  // ==================== 8. ORDERS & TRACKING (/orders) ====================
  {
    key: 'orders_header',
    pageSlug: 'orders',
    sectionType: 'PAGE_HERO',
    title: 'My Orders & Live Tracking',
    subtitle: 'Real-time butcher station prep, rider assignment, and verified delivery OTP status.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'BANNER',
    ctaLabel: 'Need Order Help?',
    ctaUrl: '/support',
    config: { badge: 'LIVE FULFILMENT TRACKER' },
  },

  // ==================== 9. ACCOUNT (/account) ====================
  {
    key: 'account_header',
    pageSlug: 'account',
    sectionType: 'PAGE_HERO',
    title: 'My Account, Wallet & Addresses',
    subtitle: 'Manage your Hyderabad saved addresses, loyalty points, membership tier, and privacy settings.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'BANNER',
    config: { badge: 'ELITE CUSTOMER PORTAL' },
  },

  // ==================== 10. LOGIN & SIGNUP (/login) ====================
  {
    key: 'login_hero',
    pageSlug: 'login',
    sectionType: 'PAGE_HERO',
    title: 'Sign In to Elite Nonveg',
    subtitle: 'Access express 1-tap reorders, saved Hyderabad addresses, loyalty wallet, and live order tracking.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'BANNER',
    config: {
      badge: 'FINGERPRINT SIGN-IN',
      imageUrl: '/assets/images/all-banner.jpg',
      fields: {
        signupTitle: 'Create Account',
        loginBtnLabel: 'Sign In with Fingerprint',
      },
    },
  },

  // ==================== 11. DELIVERY ZONES (/delivery-zones) ====================
  {
    key: 'zones_hero',
    pageSlug: 'delivery-zones',
    sectionType: 'PAGE_HERO',
    title: 'Hyderabad Delivery Zones & Fleet',
    subtitle: 'Primary & Extended Hyderabad cold-chain delivery zones, fees, minimums, slot cutoffs, and rider applications.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'BANNER',
    config: {
      badge: 'HYDERABAD COLD-CHAIN NETWORK',
      fields: {
        checkerHeading: 'Check Your Hyderabad PIN Code',
        riderCtaHeading: 'Join Our Hyderabad Cold-Chain Delivery Team',
      },
    },
  },

  // ==================== 12. ABOUT US (/about) ====================
  {
    key: 'about_hero',
    pageSlug: 'about',
    sectionType: 'PAGE_HERO',
    title: 'About Elite Non-Veg',
    subtitle: 'Welcome to the World of Fresh, Pure Non-Veg — serving Hyderabad kitchens since 2015.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'SPLIT',
    config: {
      badge: 'Our Story • Hyderabad',
      imageUrl: '/assets/images/all-banner.jpg',
      description: 'Elite Non-Veg is one of Hyderabad’s most trusted online markets for fresh fish, chicken, mutton, crabs, and prawns at reasonable market prices. Established in 2015, we partner directly with quality farms and coastal harbours to deliver custom-cut, triple-washed meat at 0–4°C without antibiotics or preservatives.',
      fields: {
        storyHeading: 'Welcome to the World of Fresh, Pure Non-Veg',
        farmHeading: 'Farm to Table, Freshness Guaranteed',
        quoteText: 'Say good-bye to dull dishes and hello to finger-licking freshness. Let us together unlock the key to great food.',
      },
      items: [
        { value: 'Est. 2015', label: 'Hyderabad Heritage', icon: 'fa-award' },
        { value: '0–4°C', label: 'Unbroken Cold Chain', icon: 'fa-snowflake' },
        { value: '100%', label: 'Chemical & Antibiotic Free', icon: 'fa-shield-halved' },
        { value: '45 Min', label: 'Express Doorstep Delivery', icon: 'fa-bolt' },
      ],
    },
  },

  // ==================== 13. CONTACT US (/contact) ====================
  {
    key: 'contact_hero',
    pageSlug: 'contact',
    sectionType: 'CONTACT',
    title: 'Contact Elite Nonveg',
    subtitle: "We're Here to Help — order support, bulk catering, partner enquiries & kitchen feedback.",
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'SPLIT',
    ctaLabel: 'Send Message',
    ctaUrl: '/contact',
    config: {
      badge: 'HYDERABAD CUSTOMER DESK',
      fields: {
        sectionHeading: 'We’re Here to Help',
        formHeading: 'Send Us a Message',
        phone: '+91 947 004 0004',
        whatsapp: '+91 88865 22260',
        email: 'care@elitenonveg.com',
        address: 'Plot No 12, Road No 36, Jubilee Hills, Hyderabad 500033',
        hours: 'Daily 6:30 AM – 10:30 PM IST',
      },
    },
  },

  // ==================== 14. BULK & B2B (/bulk-orders) ====================
  {
    key: 'bulk_hero',
    pageSlug: 'bulk-orders',
    sectionType: 'PAGE_HERO',
    title: 'Bulk & B2B Orders',
    subtitle: 'Wholesale fresh cuts for weddings, corporate catering, hotels & restaurants across Hyderabad.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'SPLIT',
    config: {
      badge: 'HYDERABAD HORECA & EVENTS',
      imageUrl: '/assets/images/all-banner.jpg',
      fields: {
        buyerHeading: 'Wholesale Bulk Cuts',
        vendorHeading: 'Supply Fresh Produce to Us',
        buyerTabLabel: 'Order in Bulk (Buyers)',
        vendorTabLabel: 'Supply to Us (Vendors)',
      },
    },
  },

  // ==================== 15. BLOG (/blog) ====================
  {
    key: 'blog_hero',
    pageSlug: 'blog',
    sectionType: 'PAGE_HERO',
    title: 'Kitchen Guides & Recipes',
    subtitle: 'Chef tips for selecting Vanjaram steaks, prepping Hyderabadi Dum Biryani cuts, and storing fresh meat hygienically.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'GRID',
    config: { badge: 'ELITE CULINARY JOURNAL' },
  },

  // ==================== 16. SUPPORT TICKETS (/support) ====================
  {
    key: 'support_hero',
    pageSlug: 'support',
    sectionType: 'PAGE_HERO',
    title: 'Customer Support & Resolution Desk',
    subtitle: 'Raise a ticket for order updates, custom cuts, refunds, or delivery feedback — synced live with our ops team.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'SPLIT',
    config: {
      badge: 'AVG RESPONSE < 15 MINS',
      fields: {
        formHeading: 'Raise a Support Ticket',
        listHeading: 'My Support Tickets',
      },
    },
  },

  // ==================== 17. CAREERS (/careers) ====================
  {
    key: 'careers_hero',
    pageSlug: 'careers',
    sectionType: 'PAGE_HERO',
    title: 'Careers & EV Delivery Fleet',
    subtitle: 'We Are Hiring Across All Departments — riders, master butchers, cold-chain packers & growth leads in Hyderabad.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'CARDS',
    ctaLabel: 'Apply for Delivery Team',
    ctaUrl: '/careers',
    config: { badge: 'BUILD WITH ELITE NONVEG' },
  },

  // ==================== 18. HOW TO ORDER (/how-to-order) ====================
  {
    key: 'howto_hero',
    pageSlug: 'how-to-order',
    sectionType: 'STEPS',
    title: 'How to Order Fresh Cuts & Pre-Book Seafood',
    subtitle: 'Step-by-step guide to ordering fresh-cut meat within 180 mins or pre-booking coastal fish before 10:00 PM daily.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'STEPS',
    ctaLabel: 'Start Shopping Now',
    ctaUrl: '/shop',
    config: { badge: 'SIMPLE 3-STEP ORDERING' },
  },

  // ==================== 19. FOOD SAFETY (/food-safety) ====================
  {
    key: 'safety_hero',
    pageSlug: 'food-safety',
    sectionType: 'PAGE_HERO',
    title: 'Food Safety & Cold-Chain Hygiene Standards',
    subtitle: 'Our Cold-Chain & Hygiene Standards — FSSAI compliant, 0–4°C sealed packs, zero added water or antibiotics.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'CARDS',
    config: { badge: 'FSSAI CERTIFIED COLD CHAIN' },
  },

  // ==================== 20. SHIPPING POLICY (/shipping-policy) ====================
  {
    key: 'shipping_hero',
    pageSlug: 'shipping-policy',
    sectionType: 'POLICY',
    title: 'Shipping & Delivery Policy',
    subtitle: '1. Same-Day Meat & Starters (Within 180 Minutes) • 2. Seafood Pre-Booking Slots (Before 10:00 PM Daily -> Next-Day 8:00 AM–12:00 PM) • 3. Free Delivery above ₹499',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'LIST',
    config: {
      badge: 'POLICY UPDATED DEC 2026',
      items: [
        { title: '1. Same-Day Meat & Starters (Within 180 Minutes)', body: 'Chicken, mutton, eggs, ready-to-cook starters, and homemade pickles are cut fresh after order confirmation and delivered in 90–180 minutes across serviceable Hyderabad zones.' },
        { title: '2. Coastal Seafood Pre-Booking Slots', body: 'Freshwater fish, seawater fish, prawns, and crabs can be pre-booked daily before 10:00 PM. Available catch in backend stock is accepted instantly for tomorrow morning 8:00 AM – 12:00 PM delivery; unavailable items are placed on hold for confirmation.' },
        { title: '3. Delivery Charges', body: 'Free express delivery on orders above ₹499 across Hyderabad hubs or for active Elite Prime Members.' },
      ],
    },
  },

  // ==================== 21. REFUND POLICY (/refund-policy) ====================
  {
    key: 'refund_hero',
    pageSlug: 'refund-policy',
    sectionType: 'POLICY',
    title: 'Cancellation & Refund Policy',
    subtitle: '100% freshness & net-weight guarantee with hassle-free cancellations and instant Razorpay/Wallet refunds.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'LIST',
    config: {
      badge: '100% FRESHNESS GUARANTEE',
      items: [
        { title: '1. Order Cancellation', body: 'Orders may be cancelled prior to butcher cutting/preparation. Pre-booked seafood orders affected by harbour shortage qualify for an immediate full refund or approved substitution.' },
        { title: '2. 100% Freshness & Weight Guarantee', body: 'If any pack does not meet our 0–4°C hygiene or net-weight standard at OTP handover, report immediately for a same-day replacement or full credit.' },
        { title: '3. Refund Timeline', body: 'Approved online Razorpay refunds initiate immediately and reflect within 2–5 business days; Elite Wallet refunds credit instantly.' },
      ],
    },
  },

  // ==================== 22. FAQS (/faq) ====================
  {
    key: 'faq_hero',
    pageSlug: 'faq',
    sectionType: 'PAGE_HERO',
    title: 'Frequently Asked Questions',
    subtitle: 'Everything you need to know about fresh cuts, 10:00 PM seafood pre-booking, cold-chain hygiene, and payments.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'LIST',
    ctaLabel: 'Ask Support Desk',
    ctaUrl: '/support',
    config: { badge: 'HELP & ANSWERS' },
  },

  // ==================== 23. PRIVACY POLICY (/privacy) ====================
  {
    key: 'privacy_hero',
    pageSlug: 'privacy',
    sectionType: 'POLICY',
    title: 'Privacy Policy & Consent Controls',
    subtitle: 'How We Protect Customer Identity & Data — transparent consent controls for analytics, push alerts & account deletion.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'LIST',
    config: { badge: 'DPDP COMPLIANT PRIVACY' },
  },

  // ==================== 24. TERMS (/terms) ====================
  {
    key: 'terms_hero',
    pageSlug: 'terms',
    sectionType: 'POLICY',
    title: 'Terms & Conditions',
    subtitle: 'Batch freshness policy, fulfilment separation, substitution consent, and promotional offer rules.',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#FFFFFF',
    layout: 'LIST',
    config: { badge: 'ELITE NONVEG TERMS OF USE' },
  },

  // ==================== 25. GLOBAL HEADER & FOOTER ====================
  {
    key: 'global_header',
    pageSlug: 'global',
    sectionType: 'GLOBAL_CHROME',
    title: 'Top Announcement Strip & Header Settings',
    subtitle: 'Fresh-Cut Meats & Coastal Seafood • Free Delivery above ₹499 • Daily Seafood Cutoff: 10:00 PM',
    displayOrder: 1,
    isVisible: true,
    backgroundColor: '#D32323',
    layout: 'BANNER',
    ctaLabel: 'Shop Now',
    ctaUrl: '/shop',
    config: {
      fields: {
        brandTagline: 'Fresh-Cut Chicken, Mutton & Coastal Catch',
        hotline: '+91 947 004 0004',
        searchPlaceholder: 'Search chicken, mutton, vanjaram, biryani cut...',
      },
    },
  },
  {
    key: 'global_footer',
    pageSlug: 'global',
    sectionType: 'GLOBAL_CHROME',
    title: 'Sitewide Footer Information',
    subtitle: 'Hyderabad’s premier 0–4°C cold-chain online meat & coastal seafood destination since 2015.',
    displayOrder: 2,
    isVisible: true,
    backgroundColor: '#0D263A',
    layout: 'SPLIT',
    config: {
      fields: {
        phone: '+91 947 004 0004',
        whatsapp: '+91 88865 22260',
        email: 'care@elitenonveg.com',
        address: 'Plot No 12, Road No 36, Jubilee Hills, Hyderabad 500033',
        copyright: '© 2026 Elite Nonveg Foods Pvt. Ltd. All rights reserved.',
        newsletterHeading: 'Fresh Catch & Weekend Combo Alerts',
      },
    },
  },
];

export async function seedCmsPagesAndSections(reset = false): Promise<{ pages: number; sections: number }> {
  // Remove legacy duplicate policy slugs replaced by canonical route page tabs
  await CmsPageModel.deleteMany({
    slug: {
      $in: [
        'cancellation-refund-policy',
        'hygiene-quality-policy',
        'privacy-policy',
        'shipping-delivery-policy',
        'terms-and-conditions',
      ],
    },
  });
  if (reset) {
    await Promise.all([CmsPageModel.deleteMany({}), CmsSectionModel.deleteMany({})]);
  }

  for (const p of CMS_USER_PAGES) {
    if (reset) {
      await CmsPageModel.findOneAndUpdate({ slug: p.slug }, { ...p, isPublished: true }, { upsert: true });
    } else {
      const { routePath, icon, pageOrder, ...insertFields } = p;
      await CmsPageModel.findOneAndUpdate(
        { slug: p.slug },
        {
          $setOnInsert: { ...insertFields, isPublished: true },
          $set: { routePath, icon, pageOrder },
        },
        { upsert: true }
      );
    }
  }

  for (const s of CMS_PAGE_SECTIONS) {
    if (reset) {
      await CmsSectionModel.findOneAndUpdate(
        { key: s.key },
        { ...s, isVisible: s.isVisible ?? true, status: 'PUBLISHED' },
        { upsert: true }
      );
    } else {
      // Preserve any existing Admin edits via $setOnInsert, while ensuring pageSlug is linked
      const existing = await CmsSectionModel.findOne({ key: s.key }).lean();
      if (!existing) {
        await CmsSectionModel.create({
          ...s,
          isVisible: s.isVisible ?? true,
          status: 'PUBLISHED',
        });
      } else {
        const patch: Record<string, unknown> = {};
        if (!existing.pageSlug) patch.pageSlug = s.pageSlug;
        if (!existing.config || Object.keys(existing.config as Record<string, unknown>).length === 0) {
          if (s.config) patch.config = s.config;
        }
        if (Object.keys(patch).length > 0) {
          await CmsSectionModel.updateOne({ _id: existing._id }, { $set: patch });
        }
      }
    }
  }

  return { pages: CMS_USER_PAGES.length, sections: CMS_PAGE_SECTIONS.length };
}
