import bcrypt from 'bcryptjs';
import { DEFAULT_ROLE_PERMISSIONS } from '@elite/constants';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from './connection.js';
import { DEMO_PRODUCTS_114 } from './seedProducts100.js';
import { importWebsiteCatalog } from './importWebsiteCatalog.js';
import { seedCmsPagesAndSections } from './seedCmsPages.js';
import {
  ApprovalRequestModel,
  AutomationRuleModel,
  BannerModel,
  BlogPostModel,
  CategoryModel,
  CmsPageModel,
  CmsSectionModel,
  CouponModel,
  CuttingStyleModel,
  DeliverySlotModel,
  DeliveryZoneModel,
  FaqModel,
  FishPreBookingModel,
  IntegrationSettingModel,
  InventoryBatchModel,
  LeadModel,
  MediaAssetModel,
  MembershipPlanModel,
  NavigationMenuModel,
  OrderModel,
  ProductModel,
  ReviewModel,
  RiderApplicationModel,
  RiderModel,
  RoleModel,
  SocialPostModel,
  SupportTicketModel,
  SystemSettingModel,
  TestimonialModel,
  UserModel,
  VendorModel,
} from './models/index.js';

export async function seedDatabase(options: { reset?: boolean; silent?: boolean } = {}) {
  if (env.isProd) {
    throw new Error('Refusing to run development seed against NODE_ENV=production');
  }

  const log = (...args: unknown[]) => {
    if (!options.silent) console.log('[SEED]', ...args);
  };

  if (options.reset) {
    log('Resetting demo collections...');
    await Promise.all([
      CategoryModel.deleteMany({}),
      CuttingStyleModel.deleteMany({}),
      ProductModel.deleteMany({}),
      DeliveryZoneModel.deleteMany({}),
      DeliverySlotModel.deleteMany({}),
      CouponModel.deleteMany({}),
      OrderModel.deleteMany({ isDemoData: true }),
      LeadModel.deleteMany({ isDemoData: true }),
      ReviewModel.deleteMany({ isDemoData: true }),
      BlogPostModel.deleteMany({ isDemoData: true }),
      CmsSectionModel.deleteMany({}),
      BannerModel.deleteMany({}),
      NavigationMenuModel.deleteMany({}),
      CmsPageModel.deleteMany({}),
      FaqModel.deleteMany({}),
      TestimonialModel.deleteMany({}),
      AutomationRuleModel.deleteMany({}),
      MembershipPlanModel.deleteMany({}),
    ]);
  }

  // 1. Roles
  const roleEntries = Object.entries(DEFAULT_ROLE_PERMISSIONS);
  for (const [code, permissions] of roleEntries) {
    await RoleModel.findOneAndUpdate(
      { code },
      { code, name: code.replace(/_/g, ' '), permissions, isSystem: true },
      { upsert: true }
    );
  }

  // 2. Staff & Rider Users (Owner, Operations, Sales/CRM/Growth, Riders)
  const ownerHash = await bcrypt.hash('Owner@123', 10);
  const opsHash = await bcrypt.hash('Ops@123', 10);
  const growthHash = await bcrypt.hash('Growth@123', 10);
  const riderHash = await bcrypt.hash('Rider@123', 10);

  const ownerUser = await UserModel.findOneAndUpdate(
    { email: 'owner@elitenonveg.com' },
    { name: 'Super Admin Owner', email: 'owner@elitenonveg.com', phone: '9000000000', passwordHash: ownerHash, roleCode: 'OWNER', isVerified: true, isActive: true },
    { upsert: true, new: true }
  );
  const opsUser = await UserModel.findOneAndUpdate(
    { email: 'ops@elitenonveg.com' },
    { name: 'Operations Lead', email: 'ops@elitenonveg.com', phone: '9000000010', passwordHash: opsHash, roleCode: 'OPERATIONS', isVerified: true, isActive: true },
    { upsert: true, new: true }
  );
  await UserModel.findOneAndUpdate(
    { email: 'growth@elitenonveg.com' },
    { name: 'Sales, CRM & Growth Lead', email: 'growth@elitenonveg.com', phone: '9000000020', passwordHash: growthHash, roleCode: 'SALES_CRM_GROWTH', isVerified: true, isActive: true },
    { upsert: true }
  );
  const riderUser1 = await UserModel.findOneAndUpdate(
    { email: 'rider@elitenonveg.com' },
    { name: 'Mahesh Yadav (Rider)', email: 'rider@elitenonveg.com', phone: '9848000101', passwordHash: riderHash, roleCode: 'RIDER', isVerified: true, isActive: true },
    { upsert: true, new: true }
  );
  const riderUser2 = await UserModel.findOneAndUpdate(
    { email: 'rider2@elitenonveg.com' },
    { name: 'Imran Khan (Rider)', email: 'rider2@elitenonveg.com', phone: '9848000102', passwordHash: riderHash, roleCode: 'RIDER', isVerified: true, isActive: true },
    { upsert: true, new: true }
  );

  // Sample Customers
  const cust1 = await UserModel.findOneAndUpdate(
    { phone: '9000000001' },
    { name: 'Ravi Kumar', phone: '9000000001', email: 'ravi@example.com', roleCode: 'CUSTOMER', isVerified: true, tags: ['VIP', 'Chicken Buyer'], walletBalancePaise: 15000, loyaltyPoints: 420, referralCode: 'RAVI2026', isDemoData: true },
    { upsert: true, new: true }
  );
  await UserModel.findOneAndUpdate(
    { phone: '9000000002' },
    { name: 'Sana Ali', phone: '9000000002', email: 'sana@example.com', roleCode: 'CUSTOMER', isVerified: true, tags: ['Repeat', 'Fish Buyer'], walletBalancePaise: 5000, loyaltyPoints: 180, referralCode: 'SANA2026', isDemoData: true },
    { upsert: true }
  );

  // 3. Cutting Styles
  const cutSeeds = [
    { name: 'Curry Cut', slug: 'curry-cut', applicableCategorySlugs: ['chicken', 'mutton', 'freshwater-fish', 'seawater-fish'], defaultExtraChargePaise: 0, defaultPrepMinutes: 10 },
    { name: 'Biryani Cut', slug: 'biryani-cut', applicableCategorySlugs: ['chicken', 'mutton'], defaultExtraChargePaise: 1000, defaultPrepMinutes: 12 },
    { name: 'Boneless', slug: 'boneless', applicableCategorySlugs: ['chicken', 'mutton'], defaultExtraChargePaise: 5000, defaultPrepMinutes: 15 },
    { name: 'Skinless', slug: 'skinless', applicableCategorySlugs: ['chicken'], defaultExtraChargePaise: 1000, defaultPrepMinutes: 10 },
    { name: 'Steaks', slug: 'steaks', applicableCategorySlugs: ['freshwater-fish', 'seawater-fish'], defaultExtraChargePaise: 3000, defaultPrepMinutes: 15 },
    { name: 'Fillet', slug: 'fillet', applicableCategorySlugs: ['freshwater-fish', 'seawater-fish'], defaultExtraChargePaise: 6000, defaultPrepMinutes: 20 },
    { name: 'Cleaned & Deveined', slug: 'cleaned-deveined', applicableCategorySlugs: ['prawns', 'seafood'], defaultExtraChargePaise: 4000, defaultPrepMinutes: 15 },
    { name: 'Whole', slug: 'whole', applicableCategorySlugs: ['all'], defaultExtraChargePaise: 0, defaultPrepMinutes: 5 },
  ];
  const cutsBySlug: Record<string, { _id: unknown; name: string; defaultExtraChargePaise: number; defaultPrepMinutes: number }> = {};
  for (const c of cutSeeds) {
    const doc = await CuttingStyleModel.findOneAndUpdate({ slug: c.slug }, c, { upsert: true, new: true });
    cutsBySlug[c.slug] = doc;
  }

  // 4. Categories (11 Main Categories — Local Brand Images)
  const mainCategories = [
    { name: 'Chicken', slug: 'chicken', displayOrder: 1, imageUrl: '/images/explore-chicken.jpg', description: 'Farm-fresh tender chicken, fresh-cut on order' },
    { name: 'Mutton & Goat Meat', slug: 'mutton', displayOrder: 2, imageUrl: '/images/explore-mutton.jpg', description: 'Tender pasture-raised goat curry & biryani cuts' },
    { name: 'Freshwater Fish', slug: 'freshwater-fish', displayOrder: 3, imageUrl: '/images/explore-fresh-water-fish.jpg', description: 'Daily catch Rohu, Katla & river fish' },
    { name: 'Seawater Fish', slug: 'seawater-fish', displayOrder: 4, imageUrl: '/images/fish-fresh-poster.jpg', description: 'Coastal Seer Fish (Vanjaram), Pomfret & King Fish' },
    { name: 'Seafood', slug: 'seafood', displayOrder: 5, imageUrl: '/images/explore-sea-food.jpg', description: 'Squid, lobster & coastal delicacies' },
    { name: 'Prawns', slug: 'prawns', displayOrder: 6, imageUrl: '/images/explore-prawns.jpg', description: 'White & Tiger prawns cleaned and deveined' },
    { name: 'Crab', slug: 'crab', displayOrder: 7, imageUrl: '/images/explore-crabs.jpg', description: 'Fresh mud crab and blue sea crab' },
    { name: 'Ready-to-Cook', slug: 'ready-to-cook', displayOrder: 8, imageUrl: '/images/explore-ready-to-cook.jpg', description: 'Chef-marinated kebabs, tikkas & tandoori cuts' },
    { name: 'Ready-to-Fry', slug: 'ready-to-fry', displayOrder: 9, imageUrl: '/images/explore-ready-to-fry.jpg', description: 'Crispy marinated fish fry & chicken pops' },
    { name: 'Cooked Food', slug: 'cooked-food', displayOrder: 10, imageUrl: '/images/starters-banner.jpg', description: 'Authentic Hyderabadi Dum Biryani & curries' },
    { name: 'Pickles', slug: 'pickles', displayOrder: 11, imageUrl: '/images/explore-pickles.jpg', description: 'Artisanal Andhra-style Chicken, Mutton, Fish & Prawn pickles' },
  ];

  const catsBySlug: Record<string, { _id: unknown }> = {};
  for (const cat of mainCategories) {
    const doc = await CategoryModel.findOneAndUpdate({ slug: cat.slug }, { ...cat, isDemoData: true }, { upsert: true, new: true });
    catsBySlug[cat.slug] = doc;
  }

  // Subcategories
  const subCategories = [
    { name: 'Curry Cuts', slug: 'chicken-curry-cuts', parentId: catsBySlug.chicken._id },
    { name: 'Biryani Cuts', slug: 'chicken-biryani-cuts', parentId: catsBySlug.chicken._id },
    { name: 'Boneless', slug: 'chicken-boneless', parentId: catsBySlug.chicken._id },
    { name: 'Country Chicken', slug: 'country-chicken', parentId: catsBySlug.chicken._id },
    { name: 'Fish Steaks', slug: 'fish-steaks', parentId: catsBySlug['seawater-fish']._id },
    { name: 'Fish Fillets', slug: 'fish-fillets', parentId: catsBySlug['seawater-fish']._id },
    { name: 'White Prawns', slug: 'white-prawns', parentId: catsBySlug.prawns._id },
    { name: 'Tiger Prawns', slug: 'tiger-prawns', parentId: catsBySlug.prawns._id },
    { name: 'Chicken Pickle', slug: 'chicken-pickle', parentId: catsBySlug.pickles._id },
    { name: 'Mutton Pickle', slug: 'mutton-pickle', parentId: catsBySlug.pickles._id },
    { name: 'Prawn Pickle', slug: 'prawn-pickle', parentId: catsBySlug.pickles._id },
  ];
  for (const sub of subCategories) {
    await CategoryModel.findOneAndUpdate({ slug: sub.slug }, { ...sub, isDemoData: true }, { upsert: true });
  }

  // 5. Seed 114 Realistic Demo Products across all 11 Categories
  const seededProducts: Array<{ _id: unknown; name: string; sku: string; variants: Array<{ sku: string }> }> = [];
  for (let idx = 0; idx < DEMO_PRODUCTS_114.length; idx++) {
    const spec = DEMO_PRODUCTS_114[idx];
    const catDoc = catsBySlug[spec.cat] || catsBySlug.chicken;
    const slug = spec.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const prefix = spec.cat.replace(/[^a-z]/g, '').slice(0, 3).toUpperCase();
    const sku = `EL-${prefix}-${String(idx + 1).padStart(3, '0')}`;
    const f = spec.flags || {};

    const isPickle = spec.cat === 'pickles';
    const isCooked = spec.cat === 'cooked-food';
    const p500 = spec.basePrice500 * 100;
    const m500 = spec.mrp500 * 100;

    const variants = isPickle
      ? [
          { sku: `${sku}-250`, label: '250 g Jar', weightGrams: 250, netWeightGrams: 250, mrpPaise: Math.round(m500 * 0.54), sellingPricePaise: Math.round(p500 * 0.54), stockQty: 38, lowStockThreshold: 8, isDefault: true },
          { sku: `${sku}-500`, label: '500 g Jar', weightGrams: 500, netWeightGrams: 500, mrpPaise: m500, sellingPricePaise: p500, stockQty: 24, lowStockThreshold: 6 },
        ]
      : isCooked
      ? [
          { sku: `${sku}-500`, label: '500 g (Serves 1–2)', weightGrams: 500, netWeightGrams: 500, mrpPaise: m500, sellingPricePaise: p500, stockQty: 26, lowStockThreshold: 6, isDefault: true },
          { sku: `${sku}-1000`, label: '1 kg Family Pack', weightGrams: 1000, netWeightGrams: 1000, mrpPaise: Math.round(m500 * 1.9), sellingPricePaise: Math.round(p500 * 1.88), stockQty: 16, lowStockThreshold: 5 },
        ]
      : [
          { sku: `${sku}-500`, label: '500 g', weightGrams: 500, grossWeightGrams: 620, netWeightGrams: 500, mrpPaise: m500, sellingPricePaise: p500, stockQty: 32 + (idx % 25), lowStockThreshold: 8, isDefault: true },
          { sku: `${sku}-1000`, label: '1 kg', weightGrams: 1000, grossWeightGrams: 1220, netWeightGrams: 1000, mrpPaise: Math.round(m500 * 1.95), sellingPricePaise: Math.round(p500 * 1.92), stockQty: 18 + (idx % 15), lowStockThreshold: 5 },
        ];

    const cuttingRules = (spec.cuts || [])
      .filter((c) => Boolean(cutsBySlug[c]))
      .map((c) => ({
        cuttingStyleId: cutsBySlug[c]._id,
        name: cutsBySlug[c].name,
        extraChargePaise: cutsBySlug[c].defaultExtraChargePaise,
        prepMinutes: cutsBySlug[c].defaultPrepMinutes,
        isAvailable: true,
      }));

    const tags = [
      spec.cat,
      ...(f.trending ? ['trending'] : []),
      ...(f.offer ? ['offer'] : []),
      ...(f.recommended ? ['recommended'] : []),
      ...(f.bestSeller ? ['bestseller'] : []),
      ...(f.freshCatch ? ['freshcatch'] : []),
      ...(f.prebook ? ['prebook'] : []),
      ...(f.newArrival ? ['new'] : []),
      ...(spec.name.toLowerCase().includes('vanjaram') ? ['vanjaram', 'seer'] : []),
    ];

    const doc = await ProductModel.findOneAndUpdate(
      { sku },
      {
        name: spec.name,
        slug,
        sku,
        categoryId: catDoc._id,
        shortDescription: spec.shortDesc,
        description: `${spec.shortDesc} Sourced fresh daily, hygienically cut on order, chilled at 0–4°C, and vacuum sealed in food-grade packaging.`,
        highlights: ['Fresh-cut on order', 'Zero preservatives', 'Chilled 0–4°C delivery'],
        tags,
        status: 'ACTIVE',
        isFeatured: Boolean(f.featured),
        isBestSeller: Boolean(f.bestSeller),
        isFreshCatch: Boolean(f.freshCatch),
        isFishPrebookEligible: Boolean(f.prebook),
        isNewArrival: Boolean(f.newArrival),
        isReadyToCook: Boolean(f.rtc),
        primaryImage: { url: spec.img, alt: spec.name },
        variants,
        cuttingRules,
        deliverySettings: {
          sameDay: true,
          nextDay: true,
          preBooking: Boolean(f.prebook),
          prepMinutes: f.prebook ? 25 : 15,
          cutoffTime: f.prebook ? '22:00' : undefined,
          packagingInstructions: f.prebook ? 'Double insulated ice gel pack' : 'Vacuum sealed food-grade cold pack',
        },
        seo: {
          title: `Buy ${spec.name} Online | Elite Nonveg`,
          description: spec.shortDesc,
        },
        ratingAvg: spec.rating ?? 4.8,
        ratingCount: spec.reviews ?? 65,
        isDemoData: true,
      },
      { upsert: true, new: true }
    );
    seededProducts.push(doc);
  }
  log(`Seeded ${seededProducts.length} demo products across all categories.`);

  // 6. Hyderabad Seed Delivery Zones & Slots
  const zones = [
    { city: 'Hyderabad', name: 'Madhapur & Hitech City', pincodes: ['500081', '500084', '500033'], deliveryFeePaise: 2900, minOrderPaise: 19900, freeDeliveryAbovePaise: 49900, isDemoData: true },
    { city: 'Hyderabad', name: 'Banjara Hills & Jubilee Hills', pincodes: ['500034', '500033', '500045'], deliveryFeePaise: 2900, minOrderPaise: 24900, freeDeliveryAbovePaise: 59900, isDemoData: true },
    { city: 'Hyderabad', name: 'Gachibowli & Kondapur', pincodes: ['500032', '500084', '500019'], deliveryFeePaise: 3900, minOrderPaise: 19900, freeDeliveryAbovePaise: 59900, isDemoData: true },
    { city: 'Hyderabad', name: 'Kukatpally & Miyapur', pincodes: ['500072', '500049', '500085'], deliveryFeePaise: 3900, minOrderPaise: 19900, freeDeliveryAbovePaise: 59900, isDemoData: true },
  ];
  for (const z of zones) {
    await DeliveryZoneModel.findOneAndUpdate({ name: z.name }, z, { upsert: true });
  }

  const slots = [
    { code: 'MORNING_08_12', label: '08:00 AM – 12:00 PM (Tomorrow Morning Fresh)', period: 'MORNING', startTime: '08:00', endTime: '12:00', cutoffTime: '22:00', maxCapacity: 60, isFishPrebookSlot: true },
    { code: 'MIDDAY_12_14', label: '12:00 PM – 02:00 PM (Midday)', period: 'AFTERNOON', startTime: '12:00', endTime: '14:00', cutoffTime: '11:30', maxCapacity: 40, isFishPrebookSlot: false },
    { code: 'EVENING_17_20', label: '05:00 PM – 08:00 PM (Evening)', period: 'EVENING', startTime: '17:00', endTime: '20:00', cutoffTime: '16:30', maxCapacity: 50, isFishPrebookSlot: true },
  ];
  for (const s of slots) {
    await DeliverySlotModel.findOneAndUpdate({ code: s.code }, s, { upsert: true });
  }

  // 7. Riders (linked to RIDER user accounts), Rider KYC Applications & Vendors
  const rider1 = await RiderModel.findOneAndUpdate(
    { phone: '9848000101' },
    { userId: riderUser1._id, fullName: 'Mahesh Yadav', phone: '9848000101', email: 'rider@elitenonveg.com', city: 'Hyderabad', operatingZones: ['Madhapur & Hitech City', 'Gachibowli & Kondapur'], vehicleType: 'BIKE', vehicleNumber: 'TS07EX4421', drivingLicenceNumber: 'TS0720190012345', kycStatus: 'VERIFIED', isAvailable: true, stats: { totalDeliveries: 142, onTimeDeliveries: 138, failedDeliveries: 2, pendingCodPaise: 135800 }, isDemoData: true },
    { upsert: true, new: true }
  );
  await RiderModel.findOneAndUpdate(
    { phone: '9848000102' },
    { userId: riderUser2._id, fullName: 'Imran Khan', phone: '9848000102', email: 'rider2@elitenonveg.com', city: 'Hyderabad', operatingZones: ['Banjara Hills & Jubilee Hills'], vehicleType: 'EV_BIKE', vehicleNumber: 'TS09EV8812', drivingLicenceNumber: 'TS0920200054321', kycStatus: 'VERIFIED', isAvailable: true, stats: { totalDeliveries: 98, onTimeDeliveries: 95, failedDeliveries: 1, pendingCodPaise: 0 }, isDemoData: true },
    { upsert: true }
  );

  await RiderApplicationModel.findOneAndUpdate(
    { phone: '9848000999' },
    { fullName: 'Karthik Reddy', phone: '9848000999', email: 'karthik.rider@example.com', city: 'Hyderabad', pincode: '500072', address: 'KPHB Phase 3, Kukatpally', vehicleType: 'BIKE', hasOwnBike: true, vehicleNumber: 'TS08JK7721', drivingLicenceNumber: 'TS0820210088123', availability: 'FULL_TIME', status: 'PENDING' },
    { upsert: true }
  );

  const vendor1 = await VendorModel.findOneAndUpdate(
    { name: 'Coastal Fresh Fisheries (Vizag & Machilipatnam)' },
    { name: 'Coastal Fresh Fisheries (Vizag & Machilipatnam)', type: 'FISHERY', contactName: 'Suresh Naidu', phone: '9848112233', city: 'Visakhapatnam', fssaiLicense: '10124001000456', suppliedCategories: ['Seawater Fish', 'Prawns', 'Crab'], qualityScore: 98, isDemoData: true },
    { upsert: true, new: true }
  );
  await VendorModel.findOneAndUpdate(
    { name: 'Deccan Farm Poultry & Meats' },
    { name: 'Deccan Farm Poultry & Meats', type: 'FARM', contactName: 'Prakash Rao', phone: '9848223344', city: 'Hyderabad', fssaiLicense: '13624002000789', suppliedCategories: ['Chicken', 'Mutton & Goat Meat'], qualityScore: 96, isDemoData: true },
    { upsert: true }
  );

  // Inventory Batch
  if (seededProducts[0]) {
    await InventoryBatchModel.findOneAndUpdate(
      { batchNumber: 'BATCH-CHK-2026-01' },
      { batchNumber: 'BATCH-CHK-2026-01', productId: seededProducts[0]._id, variantSku: seededProducts[0].variants[0].sku, supplierId: vendor1._id, receivedQty: 50, remainingQty: 45, unitCostPaise: 11000, processedAt: new Date(), expiresAt: new Date(Date.now() + 36 * 3600 * 1000), storageTempC: 2, freshnessStatus: 'FRESH', isDemoData: true },
      { upsert: true }
    );
  }

  // 8. Demo Orders across ALL Kanban + Rider Delivery Stages (idempotent upsert)
  if (seededProducts.length >= 10) {
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const pChk = seededProducts[0];
    const pMut = seededProducts.find((p) => p.sku.startsWith('EL-MUT')) || seededProducts[1];
    const pFsh = seededProducts.find((p) => p.sku.startsWith('EL-SEA')) || seededProducts[3];
    const pPrw = seededProducts.find((p) => p.sku.startsWith('EL-PRA')) || seededProducts[5];

    const demoOrders = [
      {
        orderNumber: 'EN1001',
        userId: cust1._id,
        customerName: 'Ravi Kumar',
        customerPhone: '9000000001',
        channel: 'WEBSITE',
        status: 'NEW',
        paymentStatus: 'PAID',
        paymentMethod: 'RAZORPAY',
        deliveryOtp: '1234',
        items: [{ productId: pChk._id, productName: pChk.name, variantSku: pChk.variants[0].sku, weightGrams: 500, weightLabel: '500 g', cuttingStyleName: 'Biryani Cut', cuttingChargePaise: 0, unitPricePaise: 14900, quantity: 2, lineTotalPaise: 29800 }],
        address: { label: 'Home', recipientName: 'Ravi Kumar', phone: '9000000001', line1: 'Plot 42, Madhapur', city: 'Hyderabad', state: 'Telangana', pincode: '500081' },
        deliveryDate: today,
        deliverySlotLabel: `${today} · 12:00 PM – 02:00 PM`,
        deliveryZoneName: 'Madhapur & Hitech City',
        subtotalPaise: 29800,
        totalPaise: 29800,
        customerNotes: 'Keep medium pieces',
        statusHistory: [{ status: 'NEW', note: 'Order placed online', actorName: 'Ravi Kumar' }],
        isDemoData: true,
      },
      {
        orderNumber: 'EN1002',
        customerName: 'Sana Ali',
        customerPhone: '9000000002',
        channel: 'WHATSAPP',
        status: 'ACCEPTED',
        paymentStatus: 'COD_PENDING',
        paymentMethod: 'COD',
        isFishPrebook: true,
        deliveryOtp: '2345',
        items: [{ productId: pFsh._id, productName: pFsh.name, variantSku: pFsh.variants[0].sku, weightGrams: 500, weightLabel: '500 g', cuttingStyleName: 'Steaks', cuttingChargePaise: 3000, unitPricePaise: 64900, quantity: 2, lineTotalPaise: 135800 }],
        address: { label: 'Home', recipientName: 'Sana Ali', phone: '9000000002', line1: 'Road No 12, Banjara Hills', city: 'Hyderabad', state: 'Telangana', pincode: '500034' },
        deliveryDate: tomorrow,
        deliverySlotLabel: `${tomorrow} · 07:00 AM – 10:00 AM`,
        deliveryZoneName: 'Banjara Hills & Jubilee Hills',
        subtotalPaise: 129800,
        cuttingTotalPaise: 6000,
        totalPaise: 135800,
        customerNotes: 'Pre-booked fish steaks',
        statusHistory: [{ status: 'ACCEPTED', note: 'Pre-booked before 6 PM cutoff', actorName: 'Operations Lead' }],
        isDemoData: true,
      },
      {
        orderNumber: 'EN1003',
        customerName: 'Kiran Rao',
        customerPhone: '9000000003',
        channel: 'MOBILE_APP',
        status: 'PACKING',
        paymentStatus: 'PAID',
        paymentMethod: 'UPI',
        deliveryOtp: '3456',
        items: [{ productId: pMut._id, productName: pMut.name, variantSku: pMut.variants[0].sku, weightGrams: 1000, weightLabel: '1 kg', cuttingStyleName: 'Biryani Cut', cuttingChargePaise: 1000, unitPricePaise: 89000, quantity: 1, lineTotalPaise: 90000 }],
        address: { label: 'Home', recipientName: 'Kiran Rao', phone: '9000000003', line1: 'Gachibowli Phase 2', city: 'Hyderabad', state: 'Telangana', pincode: '500032' },
        deliveryDate: today,
        deliverySlotLabel: `${today} · 05:00 PM – 08:00 PM`,
        deliveryZoneName: 'Gachibowli & Kondapur',
        subtotalPaise: 89000,
        cuttingTotalPaise: 1000,
        totalPaise: 90000,
        statusHistory: [{ status: 'PACKING', note: 'Vacuum packed', actorName: 'Operations Lead' }],
        isDemoData: true,
      },
      {
        orderNumber: 'EN1004',
        customerName: 'Deepak Sharma',
        customerPhone: '9000000004',
        channel: 'WEBSITE',
        status: 'OUT_FOR_DELIVERY',
        paymentStatus: 'COD_PENDING',
        paymentMethod: 'COD',
        riderId: rider1._id,
        riderName: rider1.fullName,
        deliveryOtp: '1234',
        items: [{ productId: pPrw._id, productName: pPrw.name, variantSku: pPrw.variants[0].sku, weightGrams: 500, weightLabel: '500 g', cuttingStyleName: 'Cleaned & Deveined', cuttingChargePaise: 4000, unitPricePaise: 57900, quantity: 1, lineTotalPaise: 61900 }],
        address: { label: 'Home', recipientName: 'Deepak Sharma', phone: '9000000004', line1: 'Botanical Garden Rd, Kondapur', city: 'Hyderabad', state: 'Telangana', pincode: '500084' },
        deliveryDate: today,
        deliverySlotLabel: `${today} · 05:00 PM – 08:00 PM`,
        deliveryZoneName: 'Gachibowli & Kondapur',
        subtotalPaise: 57900,
        cuttingTotalPaise: 4000,
        totalPaise: 61900,
        customerNotes: 'Call on arrival',
        statusHistory: [{ status: 'OUT_FOR_DELIVERY', note: 'Dispatched with Mahesh Yadav', actorName: 'Operations Lead' }],
        isDemoData: true,
      },
      {
        orderNumber: 'EN1005',
        customerName: 'Priya Menon',
        customerPhone: '9000000005',
        channel: 'WEBSITE',
        status: 'RIDER_ASSIGNED',
        paymentStatus: 'PAID',
        paymentMethod: 'RAZORPAY',
        riderId: rider1._id,
        riderName: rider1.fullName,
        deliveryOtp: '5678',
        items: [{ productId: pChk._id, productName: pChk.name, variantSku: pChk.variants[0].sku, weightGrams: 1000, weightLabel: '1 kg', cuttingStyleName: 'Curry Cut', cuttingChargePaise: 0, unitPricePaise: 28900, quantity: 2, lineTotalPaise: 57800 }],
        address: { label: 'Home', recipientName: 'Priya Menon', phone: '9000000005', line1: 'Ayyappa Society, Madhapur', city: 'Hyderabad', state: 'Telangana', pincode: '500081' },
        deliveryDate: today,
        deliverySlotLabel: `${today} · 05:00 PM – 08:00 PM`,
        deliveryZoneName: 'Madhapur & Hitech City',
        subtotalPaise: 57800,
        totalPaise: 57800,
        customerNotes: 'Leave with security if busy',
        statusHistory: [{ status: 'RIDER_ASSIGNED', note: 'Assigned to Mahesh Yadav', actorName: 'Operations Lead' }],
        isDemoData: true,
      },
      {
        orderNumber: 'EN1006',
        userId: cust1._id,
        customerName: 'Ravi Kumar',
        customerPhone: '9000000001',
        channel: 'WEBSITE',
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        paymentMethod: 'UPI',
        riderId: rider1._id,
        riderName: rider1.fullName,
        deliveryOtp: '9012',
        items: [{ productId: pMut._id, productName: pMut.name, variantSku: pMut.variants[0].sku, weightGrams: 500, weightLabel: '500 g', cuttingStyleName: 'Curry Cut', cuttingChargePaise: 0, unitPricePaise: 45900, quantity: 1, lineTotalPaise: 45900 }],
        address: { label: 'Home', recipientName: 'Ravi Kumar', phone: '9000000001', line1: 'Plot 42, Madhapur', city: 'Hyderabad', state: 'Telangana', pincode: '500081' },
        deliveryDate: today,
        deliverySlotLabel: `${today} · 07:00 AM – 10:00 AM`,
        deliveryZoneName: 'Madhapur & Hitech City',
        subtotalPaise: 45900,
        totalPaise: 45900,
        statusHistory: [{ status: 'DELIVERED', note: 'Delivered on time with POD OTP', actorName: rider1.fullName }],
        isDemoData: true,
      },
    ];

    for (const o of demoOrders) {
      await OrderModel.findOneAndUpdate({ orderNumber: o.orderNumber }, o, { upsert: true });
    }

    const order2 = await OrderModel.findOne({ orderNumber: 'EN1002' });
    if (order2) {
      await FishPreBookingModel.findOneAndUpdate(
        { orderNumber: 'EN1002' },
        {
          orderId: order2._id,
          orderNumber: 'EN1002',
          productId: pFsh._id,
          productName: pFsh.name,
          weightGrams: 1000,
          cuttingStyle: 'Steaks',
          deliveryDate: tomorrow,
          slotLabel: '07:00 AM – 10:00 AM',
          supplyStatus: 'CONFIRMED_SUPPLY',
        },
        { upsert: true }
      );
    }

    // Seed sample Pending Approval & Support Ticket for Admin testing
    await ApprovalRequestModel.findOneAndUpdate(
      { title: 'Approve Weekend Biryani WhatsApp Campaign' },
      { type: 'CAMPAIGN', title: 'Approve Weekend Biryani WhatsApp Campaign', module: 'marketing', requestedBy: opsUser._id, requestedByName: opsUser.name, status: 'PENDING' },
      { upsert: true }
    );
    await SupportTicketModel.findOneAndUpdate(
      { ticketNumber: 'TKT-1001' },
      { ticketNumber: 'TKT-1001', userId: cust1._id, customerName: 'Ravi Kumar', customerPhone: '9000000001', category: 'DELIVERY', priority: 'MEDIUM', status: 'OPEN', subject: 'Requesting earlier morning slot for Sunday fish order', messages: [{ senderRole: 'CUSTOMER', senderName: 'Ravi Kumar', body: 'Can my Vanjaram pre-booking be delivered by 7:30 AM?' }] },
      { upsert: true }
    );
    void ownerUser;
  }

  // 9. CRM Drop-off Leads
  if ((await LeadModel.countDocuments({ isDemoData: true })) === 0) {
    await LeadModel.create([
      { name: 'Ananya Reddy', phone: '9848011223', source: 'WEBSITE', stage: 'DROP_OFF', interestedProducts: ['Mutton Biryani Cuts (1 kg)'], cartValuePaise: 89000, preferredDeliveryDate: 'Tomorrow · Morning', lastCheckoutStep: 'PAYMENT', notes: 'Entered phone & delivery slot, dropped off at payment screen', isDemoData: true },
      { name: 'Vikram Joshi', phone: '9701233445', source: 'WHATSAPP', stage: 'DROP_OFF', interestedProducts: ['Seer Fish / Vanjaram (1 kg)'], cartValuePaise: 129800, preferredDeliveryDate: 'Tomorrow · Morning', lastCheckoutStep: 'ADDRESS', notes: 'Asked for steak cut price', isDemoData: true },
      { name: 'Meera Nair', phone: '9989055667', source: 'MOBILE_APP', stage: 'FOLLOW_UP_SCHEDULED', interestedProducts: ['Chicken Biryani Cuts', 'Big White Prawns'], cartValuePaise: 72800, preferredDeliveryDate: 'Today · Evening', lastCheckoutStep: 'PAYMENT', notes: 'WhatsApp recovery reminder queued with ELITE50', isDemoData: true },
    ]);
  }

  // 10. Coupons & Memberships
  const coupons = [
    { code: 'ELITE50', title: 'Flat ₹50 Off on Orders Above ₹399', discountType: 'FIXED', discountValue: 50, minOrderPaise: 39900, isActive: true, isDemoData: true },
    { code: 'FRESH10', title: '10% Off up to ₹150 on Fresh Cuts', discountType: 'PERCENTAGE', discountValue: 10, minOrderPaise: 49900, maxDiscountPaise: 15000, isActive: true, isDemoData: true },
    { code: 'FREEDEL', title: 'Free Chilled Delivery', discountType: 'FREE_DELIVERY', discountValue: 0, minOrderPaise: 29900, isActive: true, isDemoData: true },
  ];
  for (const c of coupons) {
    await CouponModel.findOneAndUpdate({ code: c.code }, c, { upsert: true });
  }

  // Website products, cuts, coupons and delivery areas
  await importWebsiteCatalog({ apply: true, force: true });

  await MembershipPlanModel.findOneAndUpdate(
    { code: 'ELITE_PRIME_3M' },
    { code: 'ELITE_PRIME_3M', name: 'Elite Fresh Club (3 Months)', pricePaise: 29900, durationDays: 90, freeDeliveryMinPaise: 19900, extraDiscountPercent: 5, prioritySlots: true, benefits: ['Free delivery on orders above ₹199', 'Extra 5% off on all fresh cuts & seafood', 'Priority morning fish pre-booking slots'] },
    { upsert: true }
  );

  // 11. Reviews, Blogs, Social Posts, Media
  if ((await ReviewModel.countDocuments({ isDemoData: true })) === 0 && seededProducts[0]) {
    await ReviewModel.create([
      { productId: seededProducts[0]._id, productName: seededProducts[0].name, customerName: 'Ravi Kumar', isVerifiedPurchase: true, rating: 5, deliveryRating: 5, comment: 'Very fresh cuts, zero smell and delivered right on time in Madhapur!', status: 'APPROVED', isDemoData: true },
      { productId: seededProducts[3]._id, productName: seededProducts[3].name, customerName: 'Sana Ali', isVerifiedPurchase: true, rating: 5, deliveryRating: 5, comment: 'Vanjaram steaks were cleanly sliced and neatly vacuum packed.', status: 'APPROVED', isDemoData: true },
      { productId: seededProducts[5]._id, productName: seededProducts[5].name, customerName: 'Deepak Sharma', isVerifiedPurchase: true, rating: 4, deliveryRating: 4, comment: 'Cleanly deveined prawns, tasted super fresh.', status: 'PENDING', isDemoData: true },
    ]);
  }

  await BlogPostModel.findOneAndUpdate(
    { slug: 'how-to-pick-fresh-seer-fish-vanjaram' },
    {
      title: 'How to Identify Truly Fresh Seer Fish (Vanjaram) Before Cooking',
      slug: 'how-to-pick-fresh-seer-fish-vanjaram',
      category: 'Seafood Guide',
      authorName: 'Chef Arjun Verma',
      featuredImage: '/images/fish-fresh-poster.jpg',
      imageAlt: 'Fresh Vanjaram Fish Steaks',
      summary: 'Learn the 4 freshness checks our coastal sourcing team uses every morning before cutting Vanjaram steaks.',
      content: 'Fresh coastal Seer Fish (Vanjaram) should have firm, springy white flesh, clear bright eyes, and a mild ocean aroma. At Elite Nonveg, every pre-booked fish is sourced at dawn, chilled between 0°C and 4°C, and cut to order right before dispatch.',
      tags: ['vanjaram', 'seafood', 'freshness'],
      status: 'PUBLISHED',
      publishedAt: new Date(),
      seo: { title: 'How to Pick Fresh Seer Fish (Vanjaram) | Elite Nonveg Blog', description: 'Expert guide to identifying fresh coastal Vanjaram steaks.' },
      isDemoData: true,
    },
    { upsert: true }
  );

  if ((await SocialPostModel.countDocuments()) === 0) {
    await SocialPostModel.create({
      title: 'Weekend Hyderabadi Biryani Special',
      contentType: 'WEEKEND_BIRYANI',
      productId: seededProducts[2]?._id,
      headline: 'Sunday Biryani Deserves Tender Fresh-Cut Mutton',
      caption: 'Pre-order tender Mutton Biryani Cuts & Chicken Biryani Cuts cut fresh to order. Vacuum sealed and delivered chilled in 90 mins!',
      hashtags: ['#EliteNonveg', '#HyderabadiBiryani', '#FreshMutton', '#SundaySpecial'],
      mediaUrl: '/images/mutton-fresh-poster.jpg',
      channels: ['INSTAGRAM', 'FACEBOOK'],
      status: 'DRAFT',
    });
  }

  // 12. Dynamic CMS: 4 Hero Slider Banners, 10 Homepage Sections, Menus, Pages, FAQs, Testimonials
  const heroBanners = [
    {
      title: 'Farm-Fresh Meats & Coastal Seafood, Cut Fresh on Order',
      subtitle: 'Tender goat mutton, antibiotic-free chicken, coastal Vanjaram, jumbo tiger prawns & chef marinades — chilled at 0–4°C and delivered to your doorstep.',
      badge: '100% FRESH-CUT · ZERO PRESERVATIVES',
      desktopImageUrl: '/images/hero-elite-feast.jpg',
      mobileImageUrl: '/images/hero-elite-feast.jpg',
      ctaPrimaryLabel: 'Shop Fresh Cuts',
      ctaPrimaryUrl: '/products',
      ctaSecondaryLabel: 'Pre-Book Coastal Fish',
      ctaSecondaryUrl: '/fish-pre-booking',
      displayOrder: 1,
      isActive: true,
    },
    {
      title: 'Coastal Fish Pre-Booking — Book Before 10:00 PM Daily',
      subtitle: 'Order before 10:00 PM daily for fresh tomorrow morning delivery between 8:00 AM – 12:00 PM. Available stock is accepted instantly; otherwise held for confirmation.',
      badge: 'DAILY 10:00 PM CUTOFF · COASTAL CATCH',
      desktopImageUrl: '/images/hero-prawns-platter.jpg',
      mobileImageUrl: '/images/hero-prawns-platter.jpg',
      ctaPrimaryLabel: 'Pre-Book Fish Now',
      ctaPrimaryUrl: '/fish-pre-booking',
      ctaSecondaryLabel: "Today's Fresh Catch",
      ctaSecondaryUrl: '/todays-fresh-catch',
      displayOrder: 2,
      isActive: true,
    },
    {
      title: 'Weekend Hyderabadi Biryani & Curry Cuts Special',
      subtitle: 'Use code ELITE50 for flat ₹50 off or FRESH10 for 10% off on tender Goat Biryani Cuts, Country Chicken & Royal Dum Biryani.',
      badge: 'USE CODE: ELITE50 · FREE DELIVERY > ₹499',
      desktopImageUrl: '/images/mutton-banner.jpg',
      mobileImageUrl: '/images/mutton-banner.jpg',
      ctaPrimaryLabel: 'Shop Mutton & Chicken',
      ctaPrimaryUrl: '/category/mutton',
      ctaSecondaryLabel: 'View Special Offers',
      ctaSecondaryUrl: '/special-offers',
      displayOrder: 3,
      isActive: true,
    },
    {
      title: 'Ready-to-Cook Kebabs & Authentic Andhra Meat Pickles',
      subtitle: 'Pan-sear smoky Tandoori Tikka in 12 mins or enjoy small-batch cold-pressed groundnut oil Chicken, Mutton & Prawn Pickles.',
      badge: 'CHEF MARINATED · SMALL BATCH PICKLES',
      desktopImageUrl: '/images/ready-to-cook-fresh-poster.jpg',
      mobileImageUrl: '/images/ready-to-cook-fresh-poster.jpg',
      ctaPrimaryLabel: 'Explore Ready-to-Cook',
      ctaPrimaryUrl: '/ready-to-cook',
      ctaSecondaryLabel: 'Shop Andhra Pickles',
      ctaSecondaryUrl: '/pickles',
      displayOrder: 4,
      isActive: true,
    },
  ];
  await BannerModel.deleteMany({});
  await BannerModel.insertMany(heroBanners);

  const sections = [
    { key: 'shop_by_category', sectionType: 'CATEGORIES', title: 'Shop by Category', subtitle: 'Hand-trimmed chicken, tender goat, coastal fish, prawns, ready-to-cook & pickles', displayOrder: 1 },
    { key: 'fresh_catch', sectionType: 'FRESH_CATCH', title: "Today's Fresh Catch", subtitle: 'Daily river & coastal seafood cleaned and packed chilled at 0–4°C', displayOrder: 2 },
    { key: 'best_sellers', sectionType: 'BEST_SELLERS', title: 'Customer Best Sellers', subtitle: 'Most re-ordered fresh cuts across Hyderabad households', displayOrder: 3 },
    { key: 'fish_pre_booking', sectionType: 'FISH_PREBOOK', title: 'Coastal Fish Pre-Booking', subtitle: 'Book before 10:00 PM daily for fresh tomorrow morning delivery between 8:00 AM – 12:00 PM', displayOrder: 4 },
    { key: 'trending_products', sectionType: 'TRENDING', title: 'Trending Right Now', subtitle: 'What food lovers across your neighbourhood are ordering today', displayOrder: 5 },
    { key: 'special_offers', sectionType: 'OFFERS', title: 'Special Offers & Deal Zone', subtitle: 'Instant coupon savings & daily markdowns on fresh cuts', displayOrder: 6 },
    { key: 'new_arrivals', sectionType: 'NEW_ARRIVALS', title: 'New Arrivals & Chef Specials', subtitle: 'Freshly launched marinades, cooked Dum Biryani & artisanal Andhra pickles', displayOrder: 7 },
    { key: 'recommended_products', sectionType: 'RECOMMENDED', title: 'Recommended For You', subtitle: 'Hand-picked cuts, prawns & ready-to-cook favourites', displayOrder: 8 },
    { key: 'hygiene_promise', sectionType: 'HYGIENE', title: 'Our Cold-Chain & Hygiene Standard', subtitle: 'Fresh-cut on order · Food-grade vacuum packs · 0–4°C insulated delivery', displayOrder: 9 },
    { key: 'testimonials_blogs', sectionType: 'TESTIMONIALS', title: 'Loved by Fresh-Food Enthusiasts', subtitle: 'Verified reviews, kitchen guides & fresh catch alerts', displayOrder: 10 },
  ];
  for (const s of sections) {
    await CmsSectionModel.findOneAndUpdate({ key: s.key }, { ...s, pageSlug: 'home', isVisible: true, status: 'PUBLISHED' }, { upsert: true });
  }
  await seedCmsPagesAndSections(Boolean(options.reset));

  await NavigationMenuModel.findOneAndUpdate(
    { location: 'HEADER' },
    {
      location: 'HEADER',
      items: [
        { label: 'All Products', url: '/products', order: 1, isVisible: true },
        { label: 'Chicken', url: '/category/chicken', order: 2, isVisible: true },
        { label: 'Mutton', url: '/category/mutton', order: 3, isVisible: true },
        { label: 'Fresh Catch', url: '/todays-fresh-catch', badge: 'LIVE', order: 4, isVisible: true },
        { label: 'Fish Pre-Book', url: '/fish-pre-booking', badge: '10 PM', order: 5, isVisible: true },
        { label: 'Ready-to-Cook', url: '/ready-to-cook', order: 6, isVisible: true },
        { label: 'Pickles', url: '/pickles', order: 7, isVisible: true },
        { label: 'Offers', url: '/special-offers', order: 8, isVisible: true },
      ],
    },
    { upsert: true }
  );

  // Storefront, policy, and global CMS pages & sections are seeded via seedCmsPagesAndSections() above.

  const faqs = [
    { question: 'How does Fish Pre-Booking work?', answer: 'Select any coastal fish or seafood and place your order before 10:00 PM daily. If stock is available in our backend it is accepted immediately for tomorrow morning delivery between 8:00 AM and 12:00 PM; otherwise the order is placed on hold until stock is confirmed.', category: 'Pre-Booking', displayOrder: 1 },
    { question: 'Are your meats frozen or fresh-cut?', answer: 'All raw chicken, mutton, and daily catch seafood are chilled (0–4°C) and fresh-cut on order—never deep-frozen.', category: 'Quality', displayOrder: 2 },
    { question: 'What payment methods do you accept?', answer: 'We accept UPI, Debit/Credit Cards, Net Banking via Razorpay, promotional wallet credits, and Cash on Delivery (in eligible zones).', category: 'Payments', displayOrder: 3 },
  ];
  for (const f of faqs) {
    await FaqModel.findOneAndUpdate({ question: f.question }, f, { upsert: true });
  }

  const testimonials = [
    { customerName: 'Ravi Kumar', location: 'Madhapur, Hyderabad', rating: 5, quote: 'The cleanest biryani cuts and zero-smell packaging. Delivered right in my chosen slot every Sunday.' },
    { customerName: 'Sana Ali', location: 'Banjara Hills, Hyderabad', rating: 5, quote: 'Pre-booking Vanjaram steaks before 6 PM and getting them fresh at 8 AM is a game changer.' },
    { customerName: 'Kiran Rao', location: 'Gachibowli, Hyderabad', rating: 5, quote: 'Tender goat meat and amazing Andhra chicken pickle. Consistency is unmatched.' },
  ];
  for (const t of testimonials) {
    await TestimonialModel.findOneAndUpdate({ customerName: t.customerName }, t, { upsert: true });
  }

  // 13. All 17 Mandatory Automation Rules (Section 28)
  const automations = [
    { code: 'ORDER_ACCEPTED_NOTIFY', name: 'Order Accepted → Customer Notification & Kitchen Task', triggerEvent: 'ORDER_ACCEPTED', actionType: 'NOTIFY_AND_KITCHEN', channel: 'WHATSAPP' },
    { code: 'OUT_FOR_DELIVERY_NOTIFY', name: 'Out for Delivery → Customer Live Update', triggerEvent: 'ORDER_OUT_FOR_DELIVERY', actionType: 'NOTIFY', channel: 'WHATSAPP' },
    { code: 'DELIVERED_REVIEW_REQ', name: 'Delivered → Eligible Review Request', triggerEvent: 'ORDER_DELIVERED', actionType: 'REVIEW_REQUEST', channel: 'WHATSAPP', delayMinutes: 120 },
    { code: 'ABANDONED_CHECKOUT_20M', name: 'Incomplete Checkout → 20-Min Recovery Reminder', triggerEvent: 'CHECKOUT_ABANDONED', actionType: 'RECOVERY_MSG', channel: 'WHATSAPP', delayMinutes: 20 },
    { code: 'LOW_STOCK_OPS_ALERT', name: 'Low Stock → Operations Alert', triggerEvent: 'LOW_STOCK', actionType: 'INTERNAL_ALERT', channel: 'IN_APP' },
    { code: 'OUT_OF_STOCK_UPDATE', name: 'Out of Stock → Availability Update', triggerEvent: 'OUT_OF_STOCK', actionType: 'CATALOG_SYNC', channel: 'IN_APP' },
    { code: 'RESTOCK_NOTIFY', name: 'Product Restocked → Opted-In Customer Alert', triggerEvent: 'PRODUCT_RESTOCKED', actionType: 'NOTIFY', channel: 'WHATSAPP' },
    { code: 'FISH_PREBOOK_PREP', name: 'Fish Pre-Booking → Morning Preparation Reminder', triggerEvent: 'FISH_PREBOOK_PREP', actionType: 'OPS_REMINDER', channel: 'IN_APP', scheduleCron: '30 5 * * *' },
    { code: 'OFFER_EXPIRY_REVIEW', name: 'Offer Expiry → Promotional Pricing Review', triggerEvent: 'OFFER_EXPIRY', actionType: 'INTERNAL_ALERT', channel: 'IN_APP' },
    { code: 'MISSING_SEO_TASK', name: 'Missing SEO → Create Staff Task', triggerEvent: 'SEO_AUDIT_GAP', actionType: 'CREATE_TASK', channel: 'IN_APP' },
    { code: 'MISSING_ALT_TASK', name: 'Missing Image Alt Text → Create Staff Task', triggerEvent: 'ALT_TEXT_GAP', actionType: 'CREATE_TASK', channel: 'IN_APP' },
    { code: 'PRICE_CHANGE_APPROVAL', name: 'Significant Price Change (>20%) → Owner Approval', triggerEvent: 'PRICE_CHANGE', actionType: 'APPROVAL_GATE', channel: 'IN_APP', requiresApproval: true },
    { code: 'SHELF_LIFE_ALERT', name: 'Shelf-Life Warning → Inventory Expiring Alert', triggerEvent: 'BATCH_EXPIRING', actionType: 'INTERNAL_ALERT', channel: 'IN_APP' },
    { code: 'INACTIVE_CUSTOMER_RETENTION', name: 'Inactive Customer (30d) → Retention Campaign', triggerEvent: 'CUSTOMER_INACTIVE', actionType: 'CAMPAIGN', channel: 'WHATSAPP' },
    { code: 'PRODUCT_PUBLISHED_SITEMAP', name: 'Published Product → Dynamic Sitemap Refresh', triggerEvent: 'PRODUCT_PUBLISHED', actionType: 'SITEMAP_REFRESH', channel: 'IN_APP' },
    { code: 'BLOG_SCHEDULE_PUBLISH', name: 'Blog Schedule → Publish Approved Content', triggerEvent: 'BLOG_SCHEDULED', actionType: 'PUBLISH_BLOG', channel: 'IN_APP', requiresApproval: true },
    { code: 'SOCIAL_SCHEDULE_PUBLISH', name: 'Social Schedule → Publish Approved Content', triggerEvent: 'SOCIAL_SCHEDULED', actionType: 'PUBLISH_SOCIAL', channel: 'IN_APP', requiresApproval: true },
  ];
  for (const a of automations) {
    await AutomationRuleModel.findOneAndUpdate({ code: a.code }, a, { upsert: true });
  }

  // 14. Centralized System Settings
  const settings = [
    { key: 'business_name', category: 'GENERAL', value: 'Elite Nonveg' },
    { key: 'support_phone', category: 'GENERAL', value: '+91 90000 00000' },
    { key: 'whatsapp_number', category: 'GENERAL', value: '+91 90000 00000' },
    { key: 'business_email', category: 'GENERAL', value: 'care@elitenonveg.com' },
    { key: 'announcement_bar', category: 'HEADER', value: { visible: true, text: 'Fresh-Cut Meats & Coastal Seafood · Free Delivery above ₹499 · Daily Seafood Cutoff: 10:00 PM (Tomorrow 8:00 AM – 12:00 PM Delivery)' } },
    { key: 'fish_prebook_cutoff_time', category: 'FISH_PREBOOK', value: '22:00' },
    { key: 'fish_prebook_advance_days', category: 'FISH_PREBOOK', value: 3 },
    { key: 'currency', category: 'GENERAL', value: 'INR' },
    { key: 'timezone', category: 'GENERAL', value: 'Asia/Kolkata' },
    { key: 'order_prefix', category: 'GENERAL', value: 'EN' },
    { key: 'invoice_prefix', category: 'GENERAL', value: 'INV-EN' },
    { key: 'maintenance_mode', category: 'GENERAL', value: false },
  ];
  for (const st of settings) {
    await SystemSettingModel.findOneAndUpdate({ key: st.key }, st, { upsert: true });
  }

  // 15. Integration Connection Registry (live status from .env)
  const integrations = [
    {
      provider: 'RAZORPAY',
      displayName: 'Razorpay Payments',
      category: 'Payments',
      configured: Boolean(env.razorpayKeyId && env.razorpayKeySecret),
      mode: env.razorpayMode === 'live' ? 'LIVE' : 'TEST',
      publicConfig: { keyIdConfigured: Boolean(env.razorpayKeyId), webhookConfigured: Boolean(env.razorpayWebhookSecret) },
    },
    {
      provider: 'CLOUDINARY',
      displayName: 'Cloudinary Media CDN',
      category: 'Media',
      configured: Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret),
      mode: 'LIVE',
      publicConfig: { cloudName: env.cloudinaryCloudName || '' },
    },
    {
      provider: 'FCM',
      displayName: 'Firebase Cloud Messaging & Auth',
      category: 'Push',
      configured: Boolean(env.firebaseProjectId && env.firebaseClientEmail && env.firebasePrivateKey),
      mode: 'LIVE',
      publicConfig: { projectId: env.firebaseProjectId || '', storageBucket: env.firebaseStorageBucket || '' },
    },
    {
      provider: 'GA4',
      displayName: 'Google Analytics 4',
      category: 'Analytics',
      configured: Boolean(env.ga4MeasurementId),
      mode: 'LIVE',
      publicConfig: { measurementId: env.ga4MeasurementId || '' },
    },
    {
      provider: 'WHATSAPP',
      displayName: 'WhatsApp Business Cloud API',
      category: 'Messaging',
      configured: Boolean(env.whatsappToken && env.whatsappPhoneNumberId),
      mode: 'LIVE',
      publicConfig: {},
    },
    {
      provider: 'OPENAI',
      displayName: 'OpenAI Smart Commerce',
      category: 'AI',
      configured: Boolean(env.openaiApiKey),
      mode: 'LIVE',
      publicConfig: { model: env.openaiModel },
    },
  ];
  for (const integ of integrations) {
    const status = integ.configured ? (integ.mode === 'TEST' ? 'TEST_MODE' : 'CONNECTED') : 'CONFIGURATION_REQUIRED';
    await IntegrationSettingModel.findOneAndUpdate(
      { provider: integ.provider },
      {
        provider: integ.provider,
        displayName: integ.displayName,
        category: integ.category,
        isEnabled: integ.configured,
        mode: integ.mode,
        status,
        publicConfig: integ.publicConfig,
        lastCheckedAt: new Date(),
      },
      { upsert: true }
    );
  }

  // Sample Media Asset
  await MediaAssetModel.findOneAndUpdate(
    { filename: 'explore-chicken.jpg' },
    { filename: 'explore-chicken.jpg', url: '/images/explore-chicken.jpg', folder: 'PRODUCTS', altText: 'Fresh Chicken Biryani Cuts', tags: ['chicken', 'biryani'] },
    { upsert: true }
  );

  log('Development seed completed successfully!');
}

// Direct CLI execution support
const isDirect = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirect) {
  const reset = process.argv.includes('--reset');
  connectDatabase()
    .then(() => seedDatabase({ reset }))
    .then(() => disconnectDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[SEED ERROR]', err);
      process.exit(1);
    });
}
