/**
 * Products, cuts, coupons and delivery areas that only existed in the website's own files.
 * `importWebsiteCatalog.ts` copies them into the database once. After that the admin panel is the
 * only place to change them; editing a price here does nothing to a product that is already imported.
 * Amounts are in rupees.
 */

export interface WebsitePack {
  label: string;
  grams: number;
  price: number;
  mrp?: number;
}

export interface WebsiteProduct {
  legacyId: string;
  sku: string;
  name: string;
  category: string;
  /** First pack is the one shown on product cards. */
  packs: WebsitePack[];
  cuts: string[];
  image: string;
  description: string;
  badges?: string[];
  aliases?: string[];
  flags?: { bestSeller?: boolean; newArrival?: boolean; readyToCook?: boolean; seafood?: boolean };
  rating?: [average: number, count: number];
  outOfStock?: boolean;
}

/** Pack sizes the website derived from the base price. */
const standardPacks = (price: number, mrp?: number): WebsitePack[] =>
  [
    { label: '500 g', grams: 500, times: 1 },
    { label: '250 g', grams: 250, times: 0.55 },
    { label: '1 kg', grams: 1000, times: 1.92 },
    { label: '2 kg (Family)', grams: 2000, times: 3.75 },
  ].map(({ label, grams, times }) => scaled(label, grams, times, price, mrp));

const jarPacks = (price: number, mrp?: number): WebsitePack[] => [
  scaled('250 g Jar', 250, 1, price, mrp),
  scaled('500 g Jar', 500, 1.9, price, mrp),
  scaled('1 kg Jar', 1000, 3.65, price, mrp),
];

function scaled(label: string, grams: number, times: number, price: number, mrp?: number): WebsitePack {
  return { label, grams, price: Math.round(price * times), mrp: mrp ? Math.round(mrp * times) : undefined };
}

const unsplash = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=600&q=80`;

const CHICKEN_CUTS = ['Curry Cut', 'Skinless', 'With Skin', 'Biryani Cut', 'Lines / Scored', 'Boneless'];
const SEA_FISH_CUTS = ['Head Remove', 'No Tail', 'Bengali Cutting', 'Steaks', 'Boneless'];
const CRAB_CUTS = ['Curry Cut', 'Head Remove', 'One-Third Cuts'];

export const WEBSITE_PRODUCTS: WebsiteProduct[] = [
  {
    legacyId: 'p1', sku: 'MB-0049', name: 'Mutton Biryani Cuts', category: 'mutton', packs: standardPacks(459),
    cuts: ['Curry Cut', 'Biryani Cut', 'One-Third Cuts', 'Boneless'],
    image: unsplash('photo-1544025162-d76694265947'),
    description: 'Specially trimmed tender goat meat cuts for Hyderabadi Dum Biryani with juicy bone-in cuts.',
    badges: ['Top Seller', 'Fresh Cut'], flags: { bestSeller: true }, rating: [4.9, 284],
    aliases: ['Mutton Biryani Cuts (500 g)', 'Tender Goat Meat Cuts'],
  },
  {
    legacyId: 'p2', sku: 'CB-0047', name: 'Chicken Boneless Breast', category: 'chicken', packs: standardPacks(229, 259),
    cuts: [
      'Whole fillets', 'Butterfly cut', 'Curry pieces', 'Thin slices', 'Stir-fry strips', 'Tikka cubes', 'Small dice',
      'Keema (minced)', 'Lines / Scored',
    ],
    image: unsplash('photo-1604503468506-a8da13d82791'),
    description: '100% tender, skinless, trimmed lean fillets for grilled chicken, curries and tikkas.',
    badges: ['Fresh Cut'], rating: [4.8, 412],
  },
  {
    legacyId: 'p3', sku: 'SKU-SV-0026', name: 'Seer Fish / Vanjaram Whole Slice', category: 'seawater-fish', packs: standardPacks(790),
    cuts: SEA_FISH_CUTS, image: unsplash('photo-1534422298391-e4f8c172dddb'),
    description: 'Premium King Fish center steaks descaled and cut fresh from the daily coastal catch.',
    badges: ['Premium'], flags: { seafood: true }, rating: [4.9, 196], outOfStock: true,
    aliases: ['Fresh Seer Fish Cuts'],
  },
  {
    legacyId: 'p4', sku: 'WP-0032', name: 'White Tiger Prawns (Cleaned)', category: 'prawns', packs: standardPacks(380),
    cuts: ['Curry Cut', 'Head Remove', 'No Tail', 'Cleaned & Deveined'],
    image: unsplash('photo-1565680018434-b513d5e5fd47'),
    description: 'Shell-peeled and tail-on deveined sea prawns ideal for prawn masala & crispy tempura.',
    flags: { seafood: true }, rating: [4.8, 238], aliases: ['Fresh Prawns'],
  },
  {
    legacyId: 'p5', sku: 'KM-0012', name: 'Murrel / Korameenu Fresh Steaks', category: 'freshwater-fish', packs: standardPacks(640),
    cuts: ['Head Remove', 'Lines / Scored', 'One-Third Cuts', 'Bengali Cutting', 'Steaks'],
    image: unsplash('photo-1519708227418-c8fd9a32b7a2'),
    description: "Telangana's favorite fresh water fish, rich in natural omega-3 and firm white meat.",
    badges: ['Fresh Cut'], flags: { seafood: true }, rating: [4.7, 154],
  },
  {
    legacyId: 'p6', sku: 'QC-0048', name: 'Quails Cuts (Battay)', category: 'exotic',
    packs: [
      { label: '4 Birds', grams: 500, price: 260 },
      { label: '8 Birds', grams: 1000, price: 499 },
    ],
    cuts: ['Curry Cut', 'With Skin', 'Skinless'], image: unsplash('photo-1587593810167-a84920ea0781'),
    description: 'Farm-raised wholesome dressed quails, tender, high in protein and rich flavor.', rating: [4.7, 89],
  },
  {
    legacyId: 'p7', sku: 'MB-0051', name: 'Mutton Boti & Liver Mix', category: 'mutton', packs: standardPacks(360),
    cuts: ['Curry Cut'], image: unsplash('photo-1555939594-58d7cb561ad1'),
    description: 'Cleaned and sanitized organ meats cut for traditional Hyderabadi Boti curry.', rating: [4.6, 112],
  },
  {
    legacyId: 'p8', sku: 'CC-0014', name: 'Country Fowl / Natu Kodi Curry Cut', category: 'chicken', packs: standardPacks(380),
    cuts: CHICKEN_CUTS.filter((cut) => cut !== 'Boneless'), image: unsplash('photo-1587593810167-a84920ea0781'),
    description: 'Authentic free-range country chicken with dense, flavorful meat for spicy pulusu.', rating: [4.9, 309],
    aliases: ['Country Hen Curry Cut'],
  },
  {
    legacyId: 'p9', sku: 'MC-0021', name: 'Mud Crabs (Whole Cleaned)', category: 'crab', packs: standardPacks(490),
    cuts: CRAB_CUTS, image: unsplash('photo-1544025162-d76694265947'),
    description: 'Hard shell freshwater mud crabs cleaned and ready for authentic coastal crab roast.',
    flags: { seafood: true }, rating: [4.7, 74], aliases: ['Fresh Mud Crabs'],
  },
  {
    // The website also sold a "500 g" pack of p10 and p16 at the price of the smaller base pack; it is left out.
    legacyId: 'p10', sku: 'ST-0081', name: 'Crispy Chicken Tenders', category: 'ready-to-fry',
    packs: [
      { label: '350 g', grams: 350, price: 160 },
      { label: '250 g', grams: 250, price: 88 },
      { label: '1 kg', grams: 1000, price: 307 },
      { label: '2 kg (Family)', grams: 2000, price: 600 },
    ],
    cuts: [], image: unsplash('photo-1562967914-608f82629710'),
    description: "Panko breaded breast strips with chef's secret herbs, ready for 4-minute frying.",
    badges: ['New'], flags: { newArrival: true, readyToCook: true }, rating: [4.8, 175],
  },
  {
    legacyId: 'p11', sku: 'PK-0005', name: 'Hyderabadi Boneless Mutton Pickle', category: 'pickles', packs: jarPacks(390),
    cuts: [], image: unsplash('photo-1596040033229-a9821ebd058d'),
    description: 'Authentic homemade style mutton pickle preserved in cold-pressed gingelly oil.', rating: [4.9, 263],
    aliases: ['Hyderabadi Pickles'],
  },
  {
    legacyId: 'p12', sku: 'EG-0019', name: 'Free Range Brown Farm Eggs', category: 'eggs',
    packs: [
      { label: 'Pack of 6', grams: 300, price: 110 },
      { label: 'Pack of 12', grams: 600, price: 211 },
      { label: 'Tray of 30', grams: 1500, price: 495 },
    ],
    cuts: [], image: unsplash('photo-1582722872445-44dc5f7e3c8f'),
    description: 'Naturally laid country hen eggs with deep golden yolks and high omega-3 content.', rating: [4.8, 190],
  },
  {
    legacyId: 'p13', sku: 'CK-0022', name: 'Chicken Curry Cut (Skinless)', category: 'chicken', packs: standardPacks(139, 175),
    cuts: CHICKEN_CUTS, image: '/assets/images/explore-chicken.jpg',
    description: 'Juicy bone-in chicken curry pieces freshly cut after order for everyday home curries.',
    badges: ['Top Seller', 'Fresh Cut'], flags: { bestSeller: true }, aliases: ['Chicken Curry Cuts (500 g)'],
  },
  {
    legacyId: 'p14', sku: 'PK-0008', name: 'Hyderabadi Chicken Pickle', category: 'pickles', packs: jarPacks(290, 330),
    cuts: [], image: '/assets/images/showcase-chicken-pickle.jpg',
    description: 'Spicy boneless chicken pickle slow-cooked with Guntur chillies and cold-pressed oil.',
    badges: ['New'], flags: { newArrival: true },
  },
  {
    legacyId: 'p15', sku: 'PK-0009', name: 'Coastal Prawn Pickle', category: 'pickles', packs: jarPacks(360, 410),
    cuts: [], image: '/assets/images/showcase-prawn-pickle.jpg',
    description: 'Tangy coastal prawn pickle prepared in small homemade batches without preservatives.',
    badges: ['Premium'],
  },
  {
    legacyId: 'p16', sku: 'ST-0084', name: 'Classic Chicken Tikka (Marinated)', category: 'ready-to-cook',
    packs: [
      { label: '400 g', grams: 400, price: 249, mrp: 289 },
      { label: '250 g', grams: 250, price: 137, mrp: 159 },
      { label: '1 kg', grams: 1000, price: 478, mrp: 555 },
      { label: '2 kg (Family)', grams: 2000, price: 934, mrp: 1084 },
    ],
    cuts: [], image: '/assets/images/showcase-chicken-tikka.jpg',
    description: 'Ready-to-cook yogurt & tandoori-spiced boneless chicken tikka cubes.',
    badges: ['Top Seller'], flags: { bestSeller: true, readyToCook: true },
  },
  {
    legacyId: 'p17', sku: 'CM-0010', name: 'Sunday Biryani Family Combo', category: 'combos',
    packs: [{ label: '1.25 kg Pack', grams: 1250, price: 699, mrp: 840 }],
    cuts: [], image: '/assets/images/quality-mutton.jpg',
    description: 'Mutton Biryani Cuts (500g) + Chicken Curry Cut (500g) + Hyderabadi Chicken Pickle (250g).',
    badges: ['Top Seller', 'Premium'], flags: { bestSeller: true },
  },
  {
    legacyId: 'p18', sku: 'SF-0037', name: 'Black Pomfret / Chanduva Steaks', category: 'seawater-fish', packs: standardPacks(680, 750),
    cuts: [...SEA_FISH_CUTS, 'One-Third Cuts', 'Lines / Scored'], image: '/assets/images/hero-black-fish.png',
    description: 'Coastal Black Pomfret cleaned, gutted, and cut in tawa-ready steaks.',
    badges: ['Premium'], flags: { seafood: true },
  },
  // Sold only from a homepage card, in one fixed pack.
  {
    legacyId: 'malai-chicken-tikka-rtc', sku: 'WEB-RTC-01', name: 'Malai Chicken Tikka (RTC)', category: 'ready-to-cook',
    packs: [{ label: '500 g', grams: 500, price: 269 }], cuts: [], image: '/assets/images/showcase-malai-chicken-tikka.jpg',
    description: 'Tender chicken marinated in velvety cream, cashew & royal cardamom spices.', flags: { readyToCook: true },
  },
  {
    legacyId: 'hariyali-chicken-tikka-rtc', sku: 'WEB-RTC-02', name: 'Hariyali Chicken Tikka (RTC)', category: 'ready-to-cook',
    packs: [{ label: '500 g', grams: 500, price: 259 }], cuts: [], image: '/assets/images/showcase-hariyali-chicken-tikka.jpg',
    description: 'Boneless chicken coated in fresh mint, coriander & green chilli marinade.', flags: { readyToCook: true },
  },
  {
    legacyId: 'seer-fish-vanjaram-300g', sku: 'WEB-SEA-01', name: 'Seer Fish / Vanjaram (300 g)', category: 'seawater-fish',
    packs: [{ label: '300 g', grams: 300, price: 649 }], cuts: [], image: '/assets/images/hero-fish.png',
    description: 'Firm, meaty kingfish steaks with minimal bones, ideal for crispy South Indian tawa fry, masala grills, and tangy curries.',
    badges: ['Premium'], flags: { seafood: true },
  },
  {
    legacyId: 'big-white-prawns-300g', sku: 'WEB-PRA-01', name: 'Big White Prawns (300 g)', category: 'prawns',
    packs: [{ label: '300 g', grams: 300, price: 579 }], cuts: [], image: '/assets/images/quality-prawns.jpg',
    description: 'Plump coastal white prawns, cleaned fresh for prawn masala and butter garlic toss.', flags: { seafood: true },
  },
  {
    legacyId: 'blue-crab-peetha', sku: 'WEB-CRA-01', name: 'Blue Crab / Peetha', category: 'crab',
    packs: [{ label: '300 g', grams: 300, price: 580 }], cuts: [], image: '/assets/images/explore-crabs.jpg',
    description: 'Succulent coastal blue crabs cleaned fresh for fiery Chettinad crab masala and pepper roast.',
    flags: { seafood: true }, aliases: ['Blue Crab / Peetha (300 g)'],
  },
  {
    legacyId: 'mutton-boneless', sku: 'WEB-MUT-01', name: 'Mutton Boneless', category: 'mutton',
    packs: [{ label: '500 g', grams: 500, price: 769 }], cuts: [], image: '/assets/images/hero-mutton.png',
    description: '100% boneless, hand-trimmed tender goat cubes that melt in kebabs, pepper fry & Mughlai gravies.',
    badges: ['Premium'], aliases: ['Mutton Boneless (500 g)'],
  },
  {
    legacyId: 'black-pomfret-chanduva', sku: 'WEB-SEA-02', name: 'Black Pomfret / Chanduva', category: 'seawater-fish',
    packs: [{ label: '500 g', grams: 500, price: 680 }], cuts: [], image: '/assets/images/hero-black-fish.png',
    description: 'Buttery-textured coastal black pomfret steaks prized for tandoori whole roasts & curry.',
    flags: { seafood: true }, aliases: ['Black Pomfret / Chanduva (500 g)'],
  },
  {
    legacyId: 'chicken-boneless', sku: 'WEB-CHI-01', name: 'Chicken Boneless', category: 'chicken',
    packs: [{ label: '500 g', grams: 500, price: 290 }], cuts: [], image: '/assets/images/hero-chicken.png',
    description: 'Lean boneless chicken, trimmed and ready for tikkas, stir-fries and curries.',
    aliases: ['Chicken Boneless (500 g)'],
  },
];

/** Homepage card names for products that already exist in the admin catalog. Their price stays as it is there. */
export const WEBSITE_ALIASES: Array<{ slug: string; name: string; aliases: string[] }> = [
  { slug: 'chicken-biryani-cuts', name: 'Chicken Biryani Cuts', aliases: ['Chicken Biryani Cuts (500 g)'] },
  { slug: 'seer-fish-vanjaram-king-fish-steaks', name: 'Seer Fish / Vanjaram (King Fish) Steaks', aliases: ['Seer Fish / Vanjaram Steaks'] },
  { slug: 'big-white-prawns-cleaned-deveined', name: 'Big White Prawns (Cleaned & Deveined)', aliases: ['Big White Prawns (Cleaned)'] },
  { slug: 'mixed-coastal-seafood-platter-pack', name: 'Mixed Coastal Seafood Platter Pack', aliases: ['Mixed Coastal Seafood Platter'] },
];

/** The only prices the import changes: the owner decided that every Black Pomfret costs ₹680 for 500 g. */
export const WEBSITE_PRICE_CHANGES = [{ name: 'Black Pomfret (Halwa) Steaks', grams: 500, price: 680 }];

export const WEBSITE_CATEGORIES = [
  { slug: 'exotic', name: 'Exotic Meat', displayOrder: 12, imageUrl: '/images/explore-chicken.jpg', description: 'Quail and other speciality birds' },
  { slug: 'eggs', name: 'Eggs', displayOrder: 13, imageUrl: '/images/eggs-banner.jpg', description: 'Free-range brown farm eggs' },
  { slug: 'combos', name: 'Combos', displayOrder: 14, imageUrl: '/images/quality-mutton.jpg', description: 'Family combo packs' },
];

/** Cuts the admin panel does not have yet, at the charge the website used. A cut already in the admin keeps its own charge. */
export const WEBSITE_CUTS: Array<{ name: string; charge: number; categories: string[]; note: string }> = [
  { name: 'Curry Cut', charge: 0, categories: ['chicken', 'mutton'], note: 'Medium bone-in pieces for gravies' },
  { name: 'Biryani Cut', charge: 10, categories: ['chicken', 'mutton'], note: 'Larger cuts ideal for dum biryani' },
  { name: 'Boneless', charge: 50, categories: ['chicken', 'mutton'], note: 'Hand-trimmed, zero-bone tender pieces' },
  { name: 'Skinless', charge: 10, categories: ['chicken'], note: 'Cleanly skinned & trimmed' },
  { name: 'Steaks', charge: 30, categories: ['freshwater-fish', 'seawater-fish'], note: 'Uniform tawa-fry steaks' },
  { name: 'Cleaned & Deveined', charge: 40, categories: ['prawns', 'seafood'], note: 'Shell peeled and vein removed' },
  { name: 'Bengali Cutting', charge: 25, categories: ['freshwater-fish', 'seawater-fish'], note: 'Traditional Bengali-style steaks / pieces' },
  { name: 'No Tail', charge: 15, categories: ['freshwater-fish', 'seawater-fish', 'prawns'], note: 'Tail removed & trimmed clean' },
  { name: 'One-Third Cuts', charge: 20, categories: ['freshwater-fish', 'seawater-fish', 'mutton', 'crab'], note: 'Even 3-part portions for frying' },
  { name: 'With Skin', charge: 0, categories: ['chicken'], note: 'Skin retained for crisp roasting' },
  { name: 'Head Remove', charge: 15, categories: ['freshwater-fish', 'seawater-fish', 'prawns', 'crab'], note: 'Head removed & gutted' },
  { name: 'Lines / Scored', charge: 15, categories: ['chicken', 'freshwater-fish', 'seawater-fish'], note: 'Scored cuts so masala absorbs deeper' },
  // Choices that were only on the Chicken Boneless Breast page.
  { name: 'Whole fillets', charge: 0, categories: ['chicken'], note: 'Trimmed whole breast fillets' },
  { name: 'Butterfly cut', charge: 5, categories: ['chicken'], note: 'Opened flat for grilling and stuffing' },
  { name: 'Curry pieces', charge: 5, categories: ['chicken'], note: 'Boneless curry-size pieces' },
  { name: 'Thin slices', charge: 10, categories: ['chicken'], note: 'Thin slices for quick cooking' },
  { name: 'Stir-fry strips', charge: 10, categories: ['chicken'], note: 'Even strips for stir-fries' },
  { name: 'Tikka cubes', charge: 10, categories: ['chicken'], note: 'Even cubes for tikka and skewers' },
  { name: 'Small dice', charge: 15, categories: ['chicken'], note: 'Small dice for fillings and fried rice' },
  { name: 'Keema (minced)', charge: 20, categories: ['chicken'], note: 'Freshly minced breast' },
];

export const WEBSITE_COUPONS = [
  { code: 'NEW20', title: 'First Order 20% OFF', discountType: 'PERCENTAGE', percent: 20, cap: 200, minOrder: 199 },
  { code: 'ELITE20', title: 'Flat 20% OFF (Max ₹200)', discountType: 'PERCENTAGE', percent: 20, cap: 200, minOrder: 299 },
  { code: 'FREEDEL', title: 'Free Express Delivery', discountType: 'FREE_DELIVERY', percent: 0, cap: undefined, minOrder: 199 },
  { code: 'SEAFOOD15', title: '15% OFF Seafood Pre-Book', discountType: 'PERCENTAGE', percent: 15, cap: 180, minOrder: 399 },
] as const;

export interface WebsiteZone {
  name: string;
  deliveryFee: number;
  freeAbove: number;
  minOrder: number;
  pincodes: string[];
}

/** PIN codes that the admin panel already covers keep the admin zone's fee and limits. */
export const WEBSITE_ZONES: WebsiteZone[] = [
  {
    name: 'Abids, Koti & Nampally',
    deliveryFee: 29,
    freeAbove: 499,
    minOrder: 199,
    pincodes: [
      '500001', '500004', '500012', '500020', '500022', '500027', '500028', '500029', '500044', '500045',
      '500057', '500063', '500082', '500095',
    ],
  },
  {
    name: 'Banjara Hills & Jubilee Hills',
    deliveryFee: 29,
    freeAbove: 499,
    minOrder: 199,
    pincodes: [
      '500016', '500018', '500033', '500034', '500038', '500073',
    ],
  },
  {
    name: 'Madhapur, Hitec City & Gachibowli',
    deliveryFee: 29,
    freeAbove: 499,
    minOrder: 199,
    pincodes: [
      '500008', '500032', '500046', '500075', '500081', '500084', '500089', '500091', '500104',
    ],
  },
  {
    name: 'Kukatpally, Miyapur & Lingampally',
    deliveryFee: 35,
    freeAbove: 499,
    minOrder: 249,
    pincodes: [
      '500019', '500037', '500049', '500050', '500054', '500055', '500072', '500085', '500090', '500114',
      '500115',
    ],
  },
  {
    name: 'Charminar, Old City & Mehdipatnam',
    deliveryFee: 29,
    freeAbove: 499,
    minOrder: 199,
    pincodes: [
      '500002', '500005', '500006', '500023', '500024', '500030', '500036', '500048', '500052', '500053',
      '500058', '500059', '500064', '500065', '500066', '500077', '500097',
    ],
  },
  {
    name: 'Secunderabad, Begumpet & Malkajgiri',
    deliveryFee: 35,
    freeAbove: 499,
    minOrder: 249,
    pincodes: [
      '500003', '500009', '500010', '500011', '500015', '500017', '500025', '500026', '500040', '500042',
      '500047', '500056', '500061', '500062', '500067', '500080', '500083', '500087', '500092', '500093',
      '500094',
    ],
  },
  {
    name: 'Uppal, LB Nagar, Kompally & Extended Hyderabad',
    deliveryFee: 49,
    freeAbove: 699,
    minOrder: 299,
    pincodes: [
      '500007', '500013', '500014', '500031', '500035', '500039', '500041', '500043', '500051', '500060',
      '500068', '500069', '500070', '500074', '500076', '500078', '500079', '500086', '500088', '500096',
      '500098', '500100', '500101', '500102', '500103', '500107', '500108', '500109', '500110', '500111',
      '500112', '500113',
    ],
  },
];
