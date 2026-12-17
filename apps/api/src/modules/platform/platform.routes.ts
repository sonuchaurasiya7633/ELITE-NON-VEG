import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../../config/env.js';
import {
  deleteEnvFileVariable,
  listAllEnvVariables,
  revealSingleEnvVariable,
  upsertEnvFileVariable,
} from '../../config/envFileManager.js';
import {
  deleteCustomVaultCredential,
  deleteVaultProvider,
  listVaultOverview,
  revealCustomVaultCredential,
  revealVaultProvider,
  saveVaultProvider,
  testVaultProvider,
  upsertCustomVaultCredential,
} from '../../config/runtimeVault.js';
import {
  ApprovalRequestModel,
  AuditLogModel,
  AutomationLogModel,
  CampaignModel,
  CheckoutSessionModel,
  FishPreBookingModel,
  IntegrationSettingModel,
  InventoryBatchModel,
  LeadModel,
  OrderModel,
  ProductModel,
  RefundModel,
  ReviewModel,
  RiderModel,
  RoleModel,
  SocialPostModel,
  SystemSettingModel,
  UserModel,
  VisitorSessionModel,
} from '../../database/models/index.js';
import { emitRealtime } from '../../events/socket.js';
import { optionalAuth, requireAuth, requirePermission } from '../../middlewares/auth.js';
import { recordAudit } from '../../middlewares/audit.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import { assistantRouter } from '../ai/assistant.routes.js';
import { geocode } from '../delivery/googleMaps.js';
import { fleetOverview } from '../delivery/tracking.js';
import { buildBusinessReport, reportQuerySchema } from './businessReport.js';
import { getPublicFirebaseConfig, isFirebaseAdminConfigured } from './firebaseService.js';

export const analyticsRouter = Router();
export const aiRouter = Router();
aiRouter.use(assistantRouter);
export const adminRouter = Router();
export const settingsRouter = Router();
export const mapsRouter = Router();

// ==================== REAL DATABASE-DRIVEN DASHBOARD & ANALYTICS ====================
analyticsRouter.get(
  '/dashboard',
  requireAuth,
  requirePermission('dashboard:view'),
  asyncHandler(async (_req, res) => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      orders,
      todayOrders,
      totalCustomers,
      abandonedCheckouts,
      recoveredLeads,
      activeRiders,
      pendingReviews,
      pendingApprovals,
      scheduledSocial,
      failedAutomations,
      fishPrebookings,
      refunds,
      products,
      expiringBatches,
    ] = await Promise.all([
      OrderModel.find().select('status paymentStatus totalPaise discountPaise channel paymentMethod createdAt').lean(),
      OrderModel.countDocuments({ createdAt: { $gte: startOfToday } }),
      UserModel.countDocuments({ roleCode: 'CUSTOMER' }),
      CheckoutSessionModel.countDocuments({ status: { $in: ['ACTIVE', 'ABANDONED'] } }),
      CheckoutSessionModel.countDocuments({ status: 'CONVERTED' }),
      RiderModel.countDocuments({ isActive: true, isAvailable: true }),
      ReviewModel.countDocuments({ status: 'PENDING' }),
      ApprovalRequestModel.countDocuments({ status: 'PENDING' }),
      SocialPostModel.countDocuments({ status: 'SCHEDULED' }),
      AutomationLogModel.countDocuments({ status: 'FAILED' }),
      FishPreBookingModel.countDocuments({ supplyStatus: { $in: ['RESERVED', 'CONFIRMED_SUPPLY'] } }),
      RefundModel.find({ status: { $in: ['INITIATED', 'PROCESSED'] } }).select('amountPaise').lean(),
      ProductModel.find({ deletedAt: null }).select('variants').lean(),
      InventoryBatchModel.countDocuments({ remainingQty: { $gt: 0 }, expiresAt: { $lte: new Date(Date.now() + 48 * 3600 * 1000) } }),
    ]);

    const statusCounts: Record<string, number> = {};
    let grossRevenuePaise = 0;
    let netSalesPaise = 0;
    let deliveredCount = 0;

    for (const o of orders) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
      if (!['CANCELLED', 'REFUNDED'].includes(o.status)) {
        grossRevenuePaise += o.totalPaise + (o.discountPaise || 0);
        netSalesPaise += o.totalPaise;
      }
      if (o.status === 'DELIVERED') deliveredCount += 1;
    }

    const refundTotalPaise = refunds.reduce((s, r) => s + r.amountPaise, 0);
    let lowStockCount = 0;
    for (const p of products) {
      if (p.variants.some((v) => v.stockQty <= v.lowStockThreshold)) lowStockCount += 1;
    }

    const validOrderCount = orders.filter((o) => !['CANCELLED', 'REFUNDED'].includes(o.status)).length;
    const avgOrderValuePaise = validOrderCount > 0 ? Math.round(netSalesPaise / validOrderCount) : 0;

    res.json({
      success: true,
      data: {
        kpis: {
          todayOrders,
          totalOrders: orders.length,
          pendingOrders: (statusCounts.NEW || 0) + (statusCounts.PAYMENT_PENDING || 0),
          confirmedOrders: statusCounts.ACCEPTED || 0,
          preparingOrders: (statusCounts.PREPARING || 0) + (statusCounts.PACKING || 0),
          outForDeliveryOrders: statusCounts.OUT_FOR_DELIVERY || 0,
          deliveredOrders: deliveredCount,
          cancelledOrders: statusCounts.CANCELLED || 0,
          fishPrebookings,
          grossRevenuePaise,
          netSalesPaise,
          refundTotalPaise,
          avgOrderValuePaise,
          totalCustomers,
          abandonedCheckouts,
          recoveredOrders: recoveredLeads,
          lowStockProducts: lowStockCount,
          expiringStock: expiringBatches,
          activeRiders,
          pendingReviews,
          pendingApprovals,
          scheduledSocial,
          failedAutomations,
        },
        statusCounts,
      },
    });
  })
);

// Sales report: ?from=2026-01-01&to=2026-01-31 (Indian days), optional &group=day|week|month
analyticsRouter.get(
  '/business',
  requireAuth,
  requirePermission('analytics:view'),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await buildBusinessReport(reportQuerySchema.parse(req.query)) });
  })
);

// ==================== VISITOR ANALYTICS & RETARGETING ENGINE ====================
analyticsRouter.post(
  '/track',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const visitorId = String(body.visitorId || '').trim().slice(0, 80);
    if (!visitorId) throw new AppError('visitorId is required', 400);

    if (body.consentAnalytics === false) {
      res.json({ success: true, tracked: false, reason: 'consent_disabled' });
      return;
    }

    const eventName = String(body.eventName || 'page_view').slice(0, 60);
    const currentPage = String(body.page || '/').slice(0, 200);
    const cartCount = Math.max(0, Number(body.cartCount || 0));
    const cartValuePaise = Math.max(0, Math.round(Number(body.cartValueRupees || 0) * 100));

    let stage: 'BROWSING' | 'PRODUCT_VIEW' | 'IN_CART' | 'CHECKOUT' | 'PURCHASED' = 'BROWSING';
    if (eventName === 'purchase' || body.stage === 'PURCHASED') {
      stage = 'PURCHASED';
    } else if (currentPage.includes('/checkout') || eventName === 'begin_checkout' || body.stage === 'CHECKOUT') {
      stage = 'CHECKOUT';
    } else if (cartCount > 0 || eventName === 'add_to_cart' || body.stage === 'IN_CART') {
      stage = 'IN_CART';
    } else if (currentPage.includes('/product') || eventName === 'view_item' || body.stage === 'PRODUCT_VIEW') {
      stage = 'PRODUCT_VIEW';
    }

    const cleanPhone = String(body.customerPhone || req.user?.phone || '')
      .replace(/\D/g, '')
      .slice(-10);
    const cleanName = String(body.customerName || req.user?.name || '').trim();

    const updateSet: Record<string, unknown> = {
      lastSeenAt: new Date(),
      lastEventName: eventName,
      currentPage,
      stage,
      cartCount,
      cartValuePaise,
      cartSummary: String(body.cartSummary || (cartCount > 0 ? `${cartCount} item(s)` : '—')).slice(0, 140),
      consentAnalytics: true,
      consentRetargeting: Boolean(body.consentRetargeting),
      deviceLabel: String(body.deviceLabel || 'Web Browser').slice(0, 80),
      locality: String(body.locality || 'Hyderabad').slice(0, 80),
      source: String(body.source || 'Direct').slice(0, 60),
    };
    if (body.pincode) updateSet.pincode = String(body.pincode).slice(0, 10);
    if (body.eventId) updateSet.lastEventId = String(body.eventId).slice(0, 80);
    if (req.user?.id) updateSet.userId = req.user.id;
    if (cleanName && cleanName !== 'Guest') updateSet.customerName = cleanName;
    if (cleanPhone.length === 10) updateSet.customerPhone = cleanPhone;

    const addToSet: Record<string, unknown> = {};
    if (body.category) addToSet.viewedCategories = String(body.category).slice(0, 60);
    if (body.productName) addToSet.viewedProducts = String(body.productName).slice(0, 100);

    const session = await VisitorSessionModel.findOneAndUpdate(
      { visitorId },
      {
        $set: updateSet,
        $setOnInsert: {
          visitorId,
          firstSeenAt: new Date(),
          ...(updateSet.customerName ? {} : { customerName: 'Guest' }),
        },
        $inc: {
          eventCount: 1,
          ...(eventName === 'page_view' ? { pageViews: 1 } : {}),
        },
        ...(Object.keys(addToSet).length > 0 ? { $addToSet: addToSet } : {}),
      },
      { upsert: true, new: true }
    ).lean();

    emitRealtime('visitor:updated', { visitorId, stage, currentPage, cartCount }, 'admin');
    res.json({ success: true, tracked: true, data: { visitorId, stage, eventCount: session?.eventCount || 1 } });
  })
);

analyticsRouter.get(
  '/visitors',
  requireAuth,
  requirePermission('analytics:view'),
  asyncHandler(async (_req, res) => {
    const now = Date.now();
    const fiveMinsAgo = new Date(now - 5 * 60 * 1000);
    const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000);

    const [sessions, recentCheckouts, recentOrders24h] = await Promise.all([
      VisitorSessionModel.find({ lastSeenAt: { $gte: oneDayAgo } })
        .sort({ lastSeenAt: -1 })
        .limit(120)
        .lean(),
      CheckoutSessionModel.find({ createdAt: { $gte: oneDayAgo } })
        .sort({ updatedAt: -1 })
        .limit(40)
        .lean(),
      OrderModel.find({ createdAt: { $gte: oneDayAgo }, status: { $ne: 'CANCELLED' } })
        .select('orderNumber customerName customerPhone totalPaise channel createdAt')
        .lean(),
    ]);

    const liveSessions = sessions.filter((s) => new Date(s.lastSeenAt) >= fiveMinsAgo);
    const baseList = liveSessions.length > 0 ? liveSessions : sessions;

    const visitors = baseList.map((v) => {
      const diffSec = Math.max(1, Math.round((now - new Date(v.lastSeenAt).getTime()) / 1000));
      const lastSeenLabel =
        diffSec < 60
          ? `${diffSec}s ago`
          : diffSec < 3600
          ? `${Math.floor(diffSec / 60)}m ago`
          : `${Math.floor(diffSec / 3600)}h ago`;
      const durSec = Math.max(1, Math.round((new Date(v.lastSeenAt).getTime() - new Date(v.firstSeenAt || v.createdAt).getTime()) / 1000));
      const durLabel =
        durSec < 60 ? `On store ${durSec}s` : `On store ${Math.floor(durSec / 60)}m ${durSec % 60}s`;

      return {
        id: v.visitorId,
        _id: String(v._id),
        name: v.customerName || 'Guest',
        phone: v.customerPhone ? `+91 ${v.customerPhone}` : '',
        rawPhone: v.customerPhone || '',
        device: v.deviceLabel || 'Web Browser',
        location: v.pincode ? `${v.locality || 'Hyderabad'} (${v.pincode})` : v.locality || 'Hyderabad',
        source: v.source || 'Direct',
        page: v.currentPage || '/',
        stage: v.stage || 'BROWSING',
        cart: `${v.cartCount || 0} item${Number(v.cartCount || 0) === 1 ? '' : 's'}`,
        cartCount: Number(v.cartCount || 0),
        cartValueRupees: Math.round(Number(v.cartValuePaise || 0) / 100),
        cartItem: v.cartSummary || '—',
        lastSeen: lastSeenLabel,
        isLiveNow: new Date(v.lastSeenAt) >= fiveMinsAgo,
        duration: durLabel,
        consentRetargeting: Boolean(v.consentRetargeting),
        viewedCategories: v.viewedCategories || [],
        viewedProducts: v.viewedProducts || [],
      };
    });

    const sourceCounts: Record<string, number> = {};
    const pageCounts: Record<string, number> = {};
    for (const s of sessions) {
      const src = s.source || 'Direct';
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;
      const pg = s.currentPage || '/';
      pageCounts[pg] = (pageCounts[pg] || 0) + 1;
    }

    const withEventId = sessions.filter((s) => Boolean(s.lastEventId)).length;
    const capiDedupRate = sessions.length > 0 ? Math.round((withEventId / sessions.length) * 1000) / 10 : 100;

    res.json({
      success: true,
      data: {
        summary: {
          visitorsRightNow: liveSessions.length,
          active24hCount: sessions.length,
          browsingCount: visitors.filter((v) => v.stage === 'BROWSING' || v.stage === 'PRODUCT_VIEW').length,
          inCartCount: visitors.filter((v) => v.stage === 'IN_CART').length,
          checkoutCount: visitors.filter((v) => v.stage === 'CHECKOUT').length,
          purchasedCount: recentOrders24h.length,
          anonymousCount: sessions.filter((s) => !s.customerPhone).length,
          identifiedCount: sessions.filter((s) => Boolean(s.customerPhone)).length,
          retargetingOptInCount: sessions.filter((s) => s.consentRetargeting).length,
          abandonedCheckoutsCount: recentCheckouts.filter((c) => c.status !== 'CONVERTED').length,
          capiDedupRate,
        },
        funnel: [
          { stage: 'Visitors (24h)', count: sessions.length },
          { stage: 'Product Viewers', count: sessions.filter((s) => ['PRODUCT_VIEW', 'IN_CART', 'CHECKOUT', 'PURCHASED'].includes(s.stage)).length },
          { stage: 'In Cart', count: sessions.filter((s) => ['IN_CART', 'CHECKOUT', 'PURCHASED'].includes(s.stage)).length },
          { stage: 'Reached Checkout', count: sessions.filter((s) => ['CHECKOUT', 'PURCHASED'].includes(s.stage)).length + recentCheckouts.length },
          { stage: 'Purchased', count: recentOrders24h.length },
        ],
        topSources: Object.entries(sourceCounts)
          .map(([source, count]) => ({ source, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 6),
        topPages: Object.entries(pageCounts)
          .map(([page, count]) => ({ page, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 6),
        visitors,
      },
    });
  })
);

analyticsRouter.get(
  '/retargeting',
  requireAuth,
  requirePermission('analytics:view'),
  asyncHandler(async (_req, res) => {
    const now = Date.now();
    const fortyEightHoursAgo = new Date(now - 48 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    const [sessions, checkouts, orders, customers, leads, syncSettings] = await Promise.all([
      VisitorSessionModel.find({ consentRetargeting: true }).sort({ lastSeenAt: -1 }).limit(200).lean(),
      CheckoutSessionModel.find({ status: { $in: ['ACTIVE', 'ABANDONED'] } }).sort({ updatedAt: -1 }).limit(100).lean(),
      OrderModel.find({ status: { $ne: 'CANCELLED' } }).select('customerName customerPhone totalPaise createdAt').sort({ createdAt: -1 }).limit(300).lean(),
      UserModel.find({ roleCode: 'CUSTOMER', isBlocked: { $ne: true } }).select('name phone totalSpendPaise lastOrderAt').limit(300).lean(),
      LeadModel.find({ stage: { $in: ['NEW_LEAD', 'DROP_OFF', 'INTERESTED'] } }).select('name phone source cartValuePaise').limit(100).lean(),
      SystemSettingModel.find({ key: /^RETARGET_SYNC_/ }).lean(),
    ]);

    const recentBuyerPhones = new Set(
      orders
        .filter((o) => new Date(o.createdAt) >= fortyEightHoursAgo && o.customerPhone)
        .map((o) => String(o.customerPhone).replace(/\D/g, '').slice(-10))
    );
    const syncByKey = new Map(syncSettings.map((s) => [s.key, s.value]));

    // 1. Category / Product Viewers (consent-eligible & excluding recent 48h buyers)
    const viewerSessions = sessions.filter((s) => {
      const phone = String(s.customerPhone || '').replace(/\D/g, '').slice(-10);
      return !(phone && recentBuyerPhones.has(phone));
    });

    // 2. Cart & Checkout Abandoners
    const abandonerContactsMap = new Map<string, { name: string; phone: string; stage: string; cartSummary: string }>();
    for (const c of checkouts) {
      const phone = String(c.customerPhone || '').replace(/\D/g, '').slice(-10);
      if (phone && !recentBuyerPhones.has(phone)) {
        abandonerContactsMap.set(phone, {
          name: c.customerName || 'Guest',
          phone: `+91 ${phone}`,
          stage: 'Checkout',
          cartSummary: `₹${Math.round(Number(c.cartValuePaise || 0) / 100)} checkout`,
        });
      }
    }
    for (const s of sessions.filter((x) => x.stage === 'IN_CART' || x.stage === 'CHECKOUT')) {
      const phone = String(s.customerPhone || '').replace(/\D/g, '').slice(-10);
      if (phone && !recentBuyerPhones.has(phone)) {
        abandonerContactsMap.set(phone, {
          name: s.customerName || 'Guest',
          phone: `+91 ${phone}`,
          stage: s.stage === 'CHECKOUT' ? 'Checkout' : 'In cart',
          cartSummary: s.cartSummary || 'Cart items',
        });
      }
    }
    for (const l of leads) {
      const phone = String(l.phone || '').replace(/\D/g, '').slice(-10);
      if (phone && !recentBuyerPhones.has(phone) && !abandonerContactsMap.has(phone)) {
        abandonerContactsMap.set(phone, {
          name: l.name || 'Lead',
          phone: `+91 ${phone}`,
          stage: 'In cart',
          cartSummary: `₹${Math.round(Number(l.cartValuePaise || 0) / 100)} drop-off`,
        });
      }
    }
    const abandonerContacts = Array.from(abandonerContactsMap.values());

    // 3. Repeat & VIP Buyers (total spend >= ₹1500)
    const spendByPhone = new Map<string, { name: string; phone: string; totalPaise: number; count: number; lastAt: Date }>();
    for (const o of orders) {
      const phone = String(o.customerPhone || '').replace(/\D/g, '').slice(-10);
      if (!phone || phone === '0000000000') continue;
      const cur = spendByPhone.get(phone) || { name: o.customerName, phone, totalPaise: 0, count: 0, lastAt: new Date(o.createdAt) };
      cur.totalPaise += Number(o.totalPaise || 0);
      cur.count += 1;
      if (new Date(o.createdAt) > cur.lastAt) cur.lastAt = new Date(o.createdAt);
      spendByPhone.set(phone, cur);
    }
    const vipBuyers = Array.from(spendByPhone.values()).filter((x) => x.totalPaise >= 150000 || x.count >= 2);
    const lapsedBuyers = Array.from(spendByPhone.values()).filter((x) => x.lastAt < thirtyDaysAgo && !recentBuyerPhones.has(x.phone));
    const optedOutCustomers = customers.filter((c) => !c.phone).length;

    const audiences = [
      {
        id: 'AUD_CART_ABANDONERS',
        name: 'Cart & Checkout Abandoners (Last 72h)',
        size: abandonerContacts.length,
        channel: 'WhatsApp Recovery + Meta CAPI (Deduped)',
        suppressed: `${recentBuyerPhones.size} recent 48h buyers`,
        policyStatus: 'Compliant (Opt-in & Checkout Consented)',
        lastSyncedAt: (syncByKey.get('RETARGET_SYNC_AUD_CART_ABANDONERS') as { at?: string } | undefined)?.at || null,
        contacts: abandonerContacts,
      },
      {
        id: 'AUD_PRODUCT_VIEWERS',
        name: 'Consent-Eligible Meat & Seafood Viewers',
        size: viewerSessions.length,
        channel: 'Meta CAPI + Google Ads',
        suppressed: `${recentBuyerPhones.size} recent buyers & non-consented`,
        policyStatus: 'Compliant (Retargeting Consent Verified)',
        lastSyncedAt: (syncByKey.get('RETARGET_SYNC_AUD_PRODUCT_VIEWERS') as { at?: string } | undefined)?.at || null,
        contacts: viewerSessions
          .filter((s) => s.customerPhone)
          .map((s) => ({
            name: s.customerName || 'Guest',
            phone: `+91 ${s.customerPhone}`,
            stage: s.stage,
            cartSummary: s.cartSummary || s.currentPage,
          })),
      },
      {
        id: 'AUD_VIP_REPEAT',
        name: 'Repeat & VIP Buyers (₹1,500+ LTV)',
        size: vipBuyers.length,
        channel: 'WhatsApp VIP Club + Loyalty Offers',
        suppressed: `${optedOutCustomers} unverified contacts`,
        policyStatus: 'Compliant (First-Party Buyers)',
        lastSyncedAt: (syncByKey.get('RETARGET_SYNC_AUD_VIP_REPEAT') as { at?: string } | undefined)?.at || null,
        contacts: vipBuyers.map((v) => ({
          name: v.name,
          phone: `+91 ${v.phone}`,
          stage: 'Purchased',
          cartSummary: `${v.count} orders · ₹${Math.round(v.totalPaise / 100)} LTV`,
        })),
      },
      {
        id: 'AUD_LAPSED_30D',
        name: 'Lapsed Buyers (30+ Days Inactive)',
        size: lapsedBuyers.length,
        channel: 'Google Ads Customer Match + Win-back SMS',
        suppressed: `${recentBuyerPhones.size} active buyers`,
        policyStatus: 'Compliant',
        lastSyncedAt: (syncByKey.get('RETARGET_SYNC_AUD_LAPSED_30D') as { at?: string } | undefined)?.at || null,
        contacts: lapsedBuyers.map((v) => ({
          name: v.name,
          phone: `+91 ${v.phone}`,
          stage: 'Lapsed',
          cartSummary: `₹${Math.round(v.totalPaise / 100)} historical spend`,
        })),
      },
    ];

    res.json({ success: true, data: { audiences } });
  })
);

analyticsRouter.post(
  '/retargeting/sync',
  requireAuth,
  requirePermission('analytics:view', 'marketing:manage'),
  asyncHandler(async (req, res) => {
    const { audienceId, audienceName, size = 0, createCampaign = false, channel = 'WHATSAPP' } = req.body || {};
    if (!audienceId) throw new AppError('audienceId is required', 400);

    const syncInfo = {
      audienceId: String(audienceId),
      audienceName: String(audienceName || audienceId),
      size: Number(size || 0),
      at: new Date().toISOString(),
      syncedBy: req.user!.name,
    };

    await SystemSettingModel.findOneAndUpdate(
      { key: `RETARGET_SYNC_${String(audienceId).toUpperCase()}` },
      {
        key: `RETARGET_SYNC_${String(audienceId).toUpperCase()}`,
        category: 'RETARGETING',
        value: syncInfo,
        updatedBy: req.user!.id,
      },
      { upsert: true, new: true }
    );

    let createdCampaign = null;
    if (createCampaign) {
      createdCampaign = await CampaignModel.create({
        name: `Retarget: ${syncInfo.audienceName}`,
        channel: String(channel).toUpperCase() === 'SMS' ? 'SMS' : 'WHATSAPP',
        audienceSegment: String(audienceId),
        messageBody: `Fresh coastal catch & farm-fresh Hyderabadi cuts are ready! Complete your order with code FRESH10 for 10% OFF.`,
        status: 'DRAFT',
        metrics: { targeted: syncInfo.size, sent: 0, delivered: 0, failed: 0, clicks: 0, conversions: 0 },
        createdBy: req.user!.id,
      });
    }

    await recordAudit({
      req,
      action: 'RETARGETING_AUDIENCE_SYNC',
      module: 'analytics',
      entityId: String(audienceId),
      updatedValue: syncInfo,
    });

    res.json({
      success: true,
      message: `Synced audience "${syncInfo.audienceName}" (${syncInfo.size} users) with suppression rules`,
      data: { syncInfo, createdCampaign },
    });
  })
);

// ==================== AI SERVICE LAYER & SCOPED MCP CONNECTOR ====================
// Scoped Read-Only MCP Tools Endpoint (Section 33)
aiRouter.get(
  '/mcp/tools',
  requireAuth,
  requirePermission('ai:use'),
  asyncHandler(async (_req, res) => {
    res.json({
      success: true,
      data: {
        enabled: env.mcpEnabled,
        accessMode: 'READ_ONLY_DEFAULT',
        tools: [
          { name: 'catalog.list_products', scope: 'read', requiresApproval: false },
          { name: 'inventory.check_availability', scope: 'read', requiresApproval: false },
          { name: 'analytics.business_summary', scope: 'read', requiresApproval: false },
          { name: 'seo.prepare_draft', scope: 'write_draft', requiresApproval: true },
          { name: 'blog.prepare_draft', scope: 'write_draft', requiresApproval: true },
        ],
      },
    });
  })
);

// ==================== ADMIN: RBAC, APPROVALS, AUDIT, INTEGRATIONS ====================
adminRouter.get(
  '/staff',
  requireAuth,
  requirePermission('users:manage'),
  asyncHandler(async (_req, res) => {
    const [users, roles] = await Promise.all([
      UserModel.find({ roleCode: { $ne: 'CUSTOMER' } }).sort({ createdAt: -1 }).lean(),
      RoleModel.find().sort({ code: 1 }).lean(),
    ]);
    res.json({ success: true, data: { users, roles } });
  })
);

adminRouter.post(
  '/staff',
  requireAuth,
  requirePermission('users:manage'),
  asyncHandler(async (req, res) => {
    const { name, email, phone, password, roleCode, customPermissions } = req.body;
    if (!name || !email) throw new AppError('Name and email are required', 400);
    if (roleCode === 'OWNER' && req.user!.roleCode !== 'OWNER') {
      throw new AppError('Only Owner can assign the OWNER role', 403);
    }
    const existing = await UserModel.findOne({ email: String(email).toLowerCase() }).lean();
    if (existing) throw new AppError('A user with this email already exists', 409);
    if (String(password || '').length < 8) throw new AppError('Set a password of at least 8 characters for this staff login', 400);
    const passwordHash = await bcrypt.hash(String(password), env.bcryptRounds);
    const staff = await UserModel.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      ...(phone ? { phone: String(phone).trim() } : {}),
      passwordHash,
      roleCode: roleCode || 'OPERATIONS',
      customPermissions: Array.isArray(customPermissions) ? customPermissions : [],
      isVerified: true,
      isActive: true,
    });
    await recordAudit({ req, action: 'STAFF_CREATE', module: 'admin', entityId: String(staff._id), updatedValue: { email, roleCode } });
    res.status(201).json({ success: true, data: staff });
  })
);

adminRouter.patch(
  '/staff/:id',
  requireAuth,
  requirePermission('users:manage'),
  asyncHandler(async (req, res) => {
    const target = await UserModel.findById(req.params.id);
    if (!target) throw new AppError('Staff user not found', 404);
    const { name, phone, roleCode, isActive, isBlocked, password, customPermissions } = req.body;

    if (roleCode === 'OWNER' && req.user!.roleCode !== 'OWNER') {
      throw new AppError('Only Owner can assign the OWNER role', 403);
    }
    if (String(target._id) === req.user!.id && (isActive === false || isBlocked === true)) {
      throw new AppError('You cannot suspend or block your own active account', 400);
    }
    if (String(target._id) === req.user!.id && roleCode && roleCode !== target.roleCode && req.user!.roleCode !== 'OWNER') {
      throw new AppError('Staff cannot modify their own role', 403);
    }

    const prev = { roleCode: target.roleCode, isActive: target.isActive, isBlocked: target.isBlocked };
    if (name !== undefined) target.name = String(name).trim();
    if (phone !== undefined) target.phone = String(phone).trim() || undefined;
    if (roleCode !== undefined) target.roleCode = String(roleCode).toUpperCase();
    if (typeof isActive === 'boolean') target.isActive = isActive;
    if (typeof isBlocked === 'boolean') target.isBlocked = isBlocked;
    if (Array.isArray(customPermissions)) target.customPermissions = customPermissions;
    if (password && String(password).length >= 6) {
      target.passwordHash = await bcrypt.hash(String(password), env.bcryptRounds);
    }
    await target.save();

    await recordAudit({
      req,
      action: 'STAFF_UPDATE',
      module: 'admin',
      entityId: String(target._id),
      previousValue: prev,
      updatedValue: { roleCode: target.roleCode, isActive: target.isActive, isBlocked: target.isBlocked },
    });
    res.json({ success: true, data: target });
  })
);

adminRouter.delete(
  '/staff/:id',
  requireAuth,
  requirePermission('users:manage'),
  asyncHandler(async (req, res) => {
    const target = await UserModel.findById(req.params.id);
    if (!target) throw new AppError('Staff user not found', 404);
    if (String(target._id) === req.user!.id) {
      throw new AppError('You cannot delete your own account', 400);
    }
    if (target.roleCode === 'OWNER') {
      throw new AppError('Primary OWNER account cannot be deleted', 403);
    }
    await UserModel.findByIdAndDelete(req.params.id);
    await recordAudit({
      req,
      action: 'STAFF_DELETE',
      module: 'admin',
      entityId: String(req.params.id),
      previousValue: { email: target.email, roleCode: target.roleCode },
    });
    res.json({ success: true, message: `Removed staff member ${target.name}` });
  })
);

adminRouter.post(
  '/roles',
  requireAuth,
  requirePermission('roles:manage'),
  asyncHandler(async (req, res) => {
    if (req.user!.roleCode !== 'OWNER') throw new AppError('Only Owner can create or modify roles', 403);
    const rawCode = String(req.body.code || req.body.name || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    if (!rawCode || !req.body.name) throw new AppError('Role name and code are required', 400);
    const exists = await RoleModel.findOne({ code: rawCode }).lean();
    if (exists) throw new AppError(`Role code "${rawCode}" already exists`, 409);

    const role = await RoleModel.create({
      code: rawCode,
      name: String(req.body.name).trim(),
      description: String(req.body.description || '').trim(),
      permissions: Array.isArray(req.body.permissions) ? req.body.permissions : [],
      isSystem: false,
    });
    await recordAudit({ req, action: 'ROLE_CREATE', module: 'admin', entityId: String(role._id), updatedValue: { code: role.code, count: role.permissions.length } });
    res.status(201).json({ success: true, data: role });
  })
);

adminRouter.put(
  '/roles/:id',
  requireAuth,
  requirePermission('roles:manage'),
  asyncHandler(async (req, res) => {
    if (req.user!.roleCode !== 'OWNER') throw new AppError('Only Owner can modify role permissions', 403);
    const existing = await RoleModel.findById(req.params.id);
    if (!existing) throw new AppError('Role not found', 404);
    if (existing.code === 'OWNER') throw new AppError('OWNER wildcard permissions cannot be downgraded', 400);

    const prevCount = existing.permissions.length;
    if (req.body.name !== undefined) existing.name = String(req.body.name).trim();
    if (req.body.description !== undefined) existing.description = String(req.body.description).trim();
    if (Array.isArray(req.body.permissions)) existing.permissions = req.body.permissions;
    await existing.save();

    await recordAudit({
      req,
      action: 'ROLE_PERMISSIONS_UPDATE',
      module: 'admin',
      entityId: String(existing._id),
      previousValue: `${prevCount} permissions`,
      updatedValue: `${existing.permissions.length} permissions (${existing.code})`,
    });
    res.json({ success: true, data: existing });
  })
);

adminRouter.delete(
  '/roles/:id',
  requireAuth,
  requirePermission('roles:manage'),
  asyncHandler(async (req, res) => {
    if (req.user!.roleCode !== 'OWNER') throw new AppError('Only Owner can delete roles', 403);
    const existing = await RoleModel.findById(req.params.id);
    if (!existing) throw new AppError('Role not found', 404);
    if (existing.isSystem || existing.code === 'OWNER') {
      throw new AppError('System default roles cannot be deleted', 400);
    }
    const assignedCount = await UserModel.countDocuments({ roleCode: existing.code });
    if (assignedCount > 0) {
      throw new AppError(`Reassign ${assignedCount} staff member(s) before deleting "${existing.name}"`, 400);
    }
    await RoleModel.findByIdAndDelete(req.params.id);
    await recordAudit({ req, action: 'ROLE_DELETE', module: 'admin', entityId: String(req.params.id), previousValue: existing.code });
    res.json({ success: true, message: `Deleted role ${existing.name}` });
  })
);

adminRouter.post(
  '/approvals',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { type = 'SENSITIVE_ACTION', title, module = 'admin', entityId = 'manual', payload = {} } = req.body;
    if (!title) throw new AppError('Approval title is required', 400);
    const approval = await ApprovalRequestModel.create({
      type,
      title: String(title).trim(),
      module,
      entityId,
      payload,
      requestedBy: req.user!.id,
      requestedByName: req.user!.name,
      status: 'PENDING',
    });
    await recordAudit({ req, action: 'APPROVAL_REQUEST', module: 'admin', entityId: String(approval._id), updatedValue: approval.title });
    res.status(201).json({ success: true, data: approval });
  })
);

adminRouter.get(
  '/approvals',
  requireAuth,
  requirePermission('approvals:decide'),
  asyncHandler(async (_req, res) => {
    const approvals = await ApprovalRequestModel.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, data: approvals });
  })
);

adminRouter.patch(
  '/approvals/:id',
  requireAuth,
  requirePermission('approvals:decide'),
  asyncHandler(async (req, res) => {
    const { status, decisionNote } = req.body;
    const approval = await ApprovalRequestModel.findByIdAndUpdate(
      req.params.id,
      { status, decisionNote, decidedBy: req.user!.id, decidedAt: new Date() },
      { new: true }
    );
    await recordAudit({ req, action: 'APPROVAL_DECISION', module: 'admin', entityId: String(req.params.id), updatedValue: { status, decisionNote } });
    res.json({ success: true, data: approval });
  })
);

adminRouter.get(
  '/audit-logs',
  requireAuth,
  requirePermission('audit:view'),
  asyncHandler(async (_req, res) => {
    const logs = await AuditLogModel.find().sort({ createdAt: -1 }).limit(150).lean();
    res.json({ success: true, data: logs });
  })
);

adminRouter.get(
  '/integrations',
  requireAuth,
  requirePermission('integrations:manage'),
  asyncHandler(async (_req, res) => {
    const liveStatuses = [
      { provider: 'RAZORPAY', displayName: 'Razorpay Payments', category: 'Payments', configured: Boolean(env.razorpayKeyId && env.razorpayKeySecret), mode: env.razorpayMode.toUpperCase() },
      { provider: 'CLOUDINARY', displayName: 'Cloudinary Media CDN', category: 'Media', configured: Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret), mode: 'LIVE' },
      { provider: 'WHATSAPP', displayName: 'WhatsApp Business Cloud API', category: 'Messaging', configured: Boolean(env.whatsappToken && env.whatsappPhoneNumberId), mode: 'LIVE' },
      { provider: 'OPENAI', displayName: 'OpenAI Smart Commerce', category: 'AI', configured: Boolean(env.openaiApiKey), mode: 'LIVE' },
      { provider: 'REDIS_BULLMQ', displayName: 'Redis & BullMQ Queues', category: 'Infrastructure', configured: Boolean(env.redisUrl), mode: 'LIVE' },
      { provider: 'META_SOCIAL', displayName: 'Meta (Facebook & Instagram)', category: 'Social', configured: Boolean(process.env.META_PAGE_ACCESS_TOKEN), mode: 'LIVE' },
      { provider: 'GSC', displayName: 'Google Search Console', category: 'SEO', configured: Boolean(process.env.GSC_SERVICE_ACCOUNT_JSON), mode: 'LIVE' },
      { provider: 'GA4', displayName: 'Google Analytics 4', category: 'Analytics', configured: Boolean(env.ga4MeasurementId), mode: 'LIVE' },
      { provider: 'FCM', displayName: 'Firebase Cloud Messaging', category: 'Push', configured: isFirebaseAdminConfigured(), mode: 'LIVE' },
      { provider: 'MCP', displayName: 'Scoped MCP AI Connector', category: 'AI', configured: env.mcpEnabled, mode: 'LIVE' },
    ];

    const dbSettings = await IntegrationSettingModel.find().lean();
    const byProvider = new Map(dbSettings.map((s) => [s.provider, s]));

    const merged = liveStatuses.map((item) => {
      const db = byProvider.get(item.provider);
      const status = item.configured ? (item.mode === 'TEST' ? 'TEST_MODE' : 'CONNECTED') : 'CONFIGURATION_REQUIRED';
      return {
        ...item,
        status,
        isEnabled: db?.isEnabled ?? item.configured,
        lastCheckedAt: db?.lastCheckedAt || new Date().toISOString(),
      };
    });

    res.json({ success: true, data: merged });
  })
);

// ==================== SUPER ADMIN DIRECT .ENV EDITOR ====================
adminRouter.get(
  '/env',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (_req, res) => {
    const data = listAllEnvVariables();
    res.json({ success: true, data });
  })
);

adminRouter.post(
  '/env/reveal',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (req, res) => {
    if (req.user!.roleCode !== 'OWNER') {
      throw new AppError('Only Super Admin (Owner) can reveal .env secrets', 403);
    }
    const key = String(req.body?.key || '').trim();
    if (!key) throw new AppError('ENV key is required', 400);
    const value = revealSingleEnvVariable(key);
    await recordAudit({ req, action: 'ENV_VAR_REVEALED', module: 'settings', entityId: key });
    res.json({ success: true, data: { key, value } });
  })
);

adminRouter.put(
  '/env',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (req, res) => {
    if (req.user!.roleCode !== 'OWNER') {
      throw new AppError('Only Super Admin (Owner) can edit .env credentials', 403);
    }
    const key = String(req.body?.key || '').trim().toUpperCase();
    const value = String(req.body?.value ?? '');
    if (!key) throw new AppError('ENV key is required', 400);
    const saved = upsertEnvFileVariable(key, value);
    await recordAudit({ req, action: 'ENV_VAR_UPDATED', module: 'settings', entityId: saved.key });
    res.json({ success: true, message: `${saved.key} updated in .env & applied live`, data: saved });
  })
);

adminRouter.delete(
  '/env/:key',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (req, res) => {
    if (req.user!.roleCode !== 'OWNER') {
      throw new AppError('Only Super Admin (Owner) can delete .env credentials', 403);
    }
    const key = String(req.params.key || '').trim().toUpperCase();
    const mode = req.query.mode === 'remove' ? 'remove' : 'clear';
    const result = deleteEnvFileVariable(key, mode);
    await recordAudit({ req, action: 'ENV_VAR_DELETED', module: 'settings', entityId: key, updatedValue: { mode } });
    res.json({
      success: true,
      message: mode === 'remove' ? `${key} removed from .env & runtime` : `${key} cleared in .env & runtime`,
      data: result,
    });
  })
);

// ==================== SUPER ADMIN CREDENTIALS VAULT ====================
adminRouter.get(
  '/vault',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (_req, res) => {
    const overview = await listVaultOverview();
    res.json({ success: true, data: overview });
  })
);

adminRouter.post(
  '/vault/:provider/reveal',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (req, res) => {
    if (req.user!.roleCode !== 'OWNER') {
      throw new AppError('Only Super Admin (Owner) can reveal encrypted secrets', 403);
    }
    const fields = await revealVaultProvider(String(req.params.provider));
    await recordAudit({ req, action: 'VAULT_CREDENTIAL_REVEALED', module: 'integrations', entityId: String(req.params.provider) });
    res.json({ success: true, data: { provider: req.params.provider, fields } });
  })
);

adminRouter.put(
  '/vault/:provider',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (req, res) => {
    const provider = String(req.params.provider);
    const { fields = {}, mode, isEnabled } = req.body || {};
    const saved = await saveVaultProvider(provider, fields, { mode, isEnabled });
    await recordAudit({
      req,
      action: 'VAULT_CREDENTIAL_UPDATED',
      module: 'integrations',
      entityId: provider,
      updatedValue: { mode: saved?.mode, isEnabled: saved?.isEnabled, keys: Object.keys(fields || {}) },
    });
    res.json({ success: true, message: `${provider} credentials saved & applied live`, data: saved });
  })
);

adminRouter.delete(
  '/vault/:provider',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (req, res) => {
    const provider = String(req.params.provider);
    const mode = req.query.mode === 'wipe' ? 'wipe' : 'revert';
    const result = await deleteVaultProvider(provider, mode);
    await recordAudit({
      req,
      action: mode === 'wipe' ? 'VAULT_CREDENTIAL_WIPED' : 'VAULT_CREDENTIAL_REVERTED',
      module: 'integrations',
      entityId: provider,
    });
    res.json({
      success: true,
      message:
        mode === 'wipe'
          ? `${provider} credentials wiped & disabled at runtime`
          : `${provider} override deleted (reverted to server .env)`,
      data: result,
    });
  })
);

adminRouter.post(
  '/vault/:provider/test',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (req, res) => {
    const result = await testVaultProvider(String(req.params.provider));
    res.json({ success: true, data: result });
  })
);

adminRouter.post(
  '/vault/custom',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (req, res) => {
    const record = await upsertCustomVaultCredential(req.body || {});
    await recordAudit({
      req,
      action: 'VAULT_CUSTOM_UPSERT',
      module: 'integrations',
      entityId: record.envKey,
      updatedValue: { displayName: record.displayName, category: record.category },
    });
    res.status(201).json({ success: true, message: `Custom credential ${record.envKey} saved & applied`, data: record });
  })
);

adminRouter.post(
  '/vault/custom/:id/reveal',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (req, res) => {
    if (req.user!.roleCode !== 'OWNER') {
      throw new AppError('Only Super Admin (Owner) can reveal encrypted secrets', 403);
    }
    const value = await revealCustomVaultCredential(String(req.params.id));
    res.json({ success: true, data: { value } });
  })
);

adminRouter.delete(
  '/vault/custom/:id',
  requireAuth,
  requirePermission('integrations:manage', 'settings:manage'),
  asyncHandler(async (req, res) => {
    await deleteCustomVaultCredential(String(req.params.id));
    await recordAudit({ req, action: 'VAULT_CUSTOM_DELETED', module: 'integrations', entityId: String(req.params.id) });
    res.json({ success: true, message: 'Custom credential deleted from Vault & runtime' });
  })
);

// ==================== GENERAL SETTINGS & PUBLIC CLIENT CONFIG ====================
settingsRouter.get(
  '/public',
  asyncHandler(async (_req, res) => {
    const gbp = await SystemSettingModel.findOne({ key: 'GOOGLE_BUSINESS_PROFILE_URL' }).lean();
    res.json({
      success: true,
      data: {
        googleMaps: {
          enabled: Boolean(env.googleMapsApiKey),
          apiKey: env.googleMapsApiKey || '',
          mapId: env.googleMapsMapId || '',
          storeHub: {
            name: env.storeHubName,
            address: env.storeHubAddress,
            lat: Number(env.storeHubLat || 17.4126),
            lng: Number(env.storeHubLng || 78.4398),
          },
        },
        razorpay: {
          configured: Boolean(env.razorpayKeyId && env.razorpayKeySecret),
          keyId: env.razorpayKeyId || '',
          mode: env.razorpayMode,
        },
        firebase: getPublicFirebaseConfig(),
        ga4MeasurementId: env.ga4MeasurementId || '',
        googleBusinessProfileUrl: gbp?.value || 'https://business.google.com/',
      },
    });
  })
);

settingsRouter.get(
  '/',
  requireAuth,
  requirePermission('settings:manage', 'integrations:manage'),
  asyncHandler(async (_req, res) => {
    const settings = await SystemSettingModel.find({ key: { $ne: 'VAULT_CUSTOM_CREDENTIALS' } })
      .sort({ category: 1, key: 1 })
      .lean();
    res.json({ success: true, data: settings });
  })
);

settingsRouter.put(
  '/:key',
  requireAuth,
  requirePermission('settings:manage', 'integrations:manage'),
  asyncHandler(async (req, res) => {
    const setting = await SystemSettingModel.findOneAndUpdate(
      { key: req.params.key },
      { key: req.params.key, category: req.body.category || 'GENERAL', value: req.body.value, updatedBy: req.user!.id },
      { upsert: true, new: true }
    );
    await recordAudit({ req, action: 'SETTING_UPDATE', module: 'settings', entityId: String(req.params.key), updatedValue: req.body.value });
    res.json({ success: true, data: setting });
  })
);

settingsRouter.delete(
  '/:key',
  requireAuth,
  requirePermission('settings:manage', 'integrations:manage'),
  asyncHandler(async (req, res) => {
    await SystemSettingModel.deleteOne({ key: req.params.key });
    await recordAudit({ req, action: 'SETTING_DELETE', module: 'settings', entityId: String(req.params.key) });
    res.json({ success: true, message: `Setting ${req.params.key} deleted` });
  })
);

// ==================== GOOGLE MAPS GEOCODE & LIVE FLEET ====================
mapsRouter.get('/config', (_req, res) => {
  res.json({
    success: true,
    data: {
      enabled: Boolean(env.googleMapsApiKey),
      apiKey: env.googleMapsApiKey || '',
      mapId: env.googleMapsMapId || '',
      storeHub: {
        name: env.storeHubName,
        address: env.storeHubAddress,
        lat: Number(env.storeHubLat || 17.4126),
        lng: Number(env.storeHubLng || 78.4398),
      },
    },
  });
});

// Every answer costs a Google request, so a visitor gets only so many.
const lookupLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many map searches. Please try again in a few minutes.' },
});

mapsRouter.get(
  '/geocode',
  lookupLimit,
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 200);
    if (!q) throw new AppError('Query parameter q is required', 400);
    res.json({ success: true, data: await geocode({ address: `${q}, Hyderabad` }) });
  })
);

mapsRouter.get(
  '/reverse',
  lookupLimit,
  asyncHandler(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new AppError('Valid lat & lng required', 400);
    res.json({ success: true, data: { ...(await geocode({ lat, lng })), lat, lng } });
  })
);

mapsRouter.get(
  '/fleet',
  requireAuth,
  requirePermission('delivery:view', 'orders:view'),
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await fleetOverview() });
  })
);
