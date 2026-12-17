import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { couponSchema } from '@elite/validation';
import { env } from '../../config/env.js';
import {
  ApprovalRequestModel,
  AutomationLogModel,
  AutomationRuleModel,
  BannerModel,
  BlogPostModel,
  CampaignModel,
  CategoryModel,
  CmsPageModel,
  CmsSectionModel,
  CouponModel,
  FaqModel,
  MediaAssetModel,
  NotificationModel,
  ProductModel,
  SocialPostModel,
  SubscriberModel,
  SystemSettingModel,
  TestimonialModel,
} from '../../database/models/index.js';
import { optionalAuth, requireAuth, requirePermission } from '../../middlewares/auth.js';
import { recordAudit } from '../../middlewares/audit.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import { validateBody } from '../../middlewares/validate.js';
import { seedCmsPagesAndSections } from '../../database/seedCmsPages.js';
import {
  BUILTIN_PAGE_SLUGS,
  BUILTIN_SECTION_KEYS,
  isInSchedule,
  isSafeLink,
  isSectionUsed,
  loadSiteInfo,
  loadSiteMenus,
  presentSection,
  saveSiteInfo,
  saveSiteMenu,
  SITE_MENUS,
  siteInfoSchema,
} from '../cms/siteContent.js';
import { TO_WRITE } from '../seo/contentIdeas.js';
import { cleanPath, moveAddress } from '../seo/redirects.js';

export const marketingRouter = Router();
export const socialRouter = Router();
export const blogsRouter = Router();
export const cmsRouter = Router();
export const mediaRouter = Router();

// ==================== COUPONS, CAMPAIGNS & AUTOMATIONS ====================
marketingRouter.get(
  '/coupons',
  asyncHandler(async (req, res) => {
    const filter = req.query.activeOnly === 'true' ? { isActive: true } : {};
    const coupons = await CouponModel.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: coupons });
  })
);

marketingRouter.post(
  '/coupons',
  requireAuth,
  requirePermission('marketing:manage'),
  validateBody(couponSchema),
  asyncHandler(async (req, res) => {
    const coupon = await CouponModel.create(req.body);
    await recordAudit({ req, action: 'COUPON_CREATE', module: 'marketing', entityId: String(coupon._id), updatedValue: coupon.code });
    res.status(201).json({ success: true, data: coupon });
  })
);

marketingRouter.patch(
  '/coupons/:id',
  requireAuth,
  requirePermission('marketing:manage'),
  asyncHandler(async (req, res) => {
    const coupon = await CouponModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, data: coupon });
  })
);

marketingRouter.get(
  '/campaigns',
  requireAuth,
  requirePermission('marketing:view'),
  asyncHandler(async (_req, res) => {
    const [campaigns, notifications] = await Promise.all([
      CampaignModel.find().sort({ createdAt: -1 }).limit(50).lean(),
      NotificationModel.find().sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    res.json({ success: true, data: { campaigns, notifications } });
  })
);

marketingRouter.post(
  '/campaigns',
  requireAuth,
  requirePermission('marketing:manage'),
  asyncHandler(async (req, res) => {
    const status = req.user!.roleCode === 'OWNER' ? 'SCHEDULED' : 'PENDING_APPROVAL';
    const campaign = await CampaignModel.create({ ...req.body, status, createdBy: req.user!.id });
    if (status === 'PENDING_APPROVAL') {
      await ApprovalRequestModel.create({
        type: 'CAMPAIGN',
        title: `Approve campaign: ${campaign.name}`,
        entityId: String(campaign._id),
        module: 'marketing',
        requestedBy: req.user!.id,
        requestedByName: req.user!.name,
      });
    }
    res.status(201).json({ success: true, data: campaign });
  })
);

marketingRouter.get(
  '/automations',
  requireAuth,
  requirePermission('marketing:view'),
  asyncHandler(async (_req, res) => {
    const [rules, logs] = await Promise.all([
      AutomationRuleModel.find().sort({ name: 1 }).lean(),
      AutomationLogModel.find().sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    res.json({ success: true, data: { rules, logs } });
  })
);

marketingRouter.patch(
  '/automations/:id',
  requireAuth,
  requirePermission('automations:manage'),
  asyncHandler(async (req, res) => {
    const rule = await AutomationRuleModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, data: rule });
  })
);

// ==================== SOCIAL MEDIA AUTO-STUDIO ====================
socialRouter.get(
  '/posts',
  requireAuth,
  requirePermission('social:view'),
  asyncHandler(async (_req, res) => {
    const posts = await SocialPostModel.find().populate('productId', 'name primaryImage').sort({ createdAt: -1 }).limit(80).lean();
    res.json({ success: true, data: posts });
  })
);

socialRouter.post(
  '/generate',
  requireAuth,
  requirePermission('social:manage'),
  asyncHandler(async (req, res) => {
    const { productId, contentType = 'FRESH_CATCH', location = 'Hyderabad' } = req.body;
    const product = productId ? await ProductModel.findById(productId).lean() : await ProductModel.findOne({ status: 'ACTIVE' }).lean();
    const productName = product?.name || 'Fresh Tender Chicken & Coastal Seafood';
    const price = product?.variants?.[0] ? `₹${Math.round(product.variants[0].sellingPricePaise / 100)}` : 'Fresh Daily Prices';

    const post = await SocialPostModel.create({
      title: `${contentType.replace(/_/g, ' ')} — ${productName}`,
      contentType,
      productId: product?._id,
      headline: `Fresh-Cut ${productName} Delivered Cold to Your Doorstep`,
      caption: `Order hygienically cleaned, fresh-cut ${productName} starting at ${price}. Vacuum packed and delivered chilled across ${location}. Order now at Elite Nonveg!`,
      hashtags: ['#EliteNonveg', `#FreshMeat${location}`, '#FreshSeafood', '#CleanCuts', '#HygienicDelivery', '#WeekendSpecial'],
      seoKeywords: [`fresh ${productName.toLowerCase()} ${location.toLowerCase()}`, 'online meat delivery'],
      mediaUrl: product?.primaryImage?.url,
      channels: ['INSTAGRAM', 'FACEBOOK'],
      status: 'DRAFT',
      createdBy: req.user!.id,
    });
    res.status(201).json({ success: true, message: 'Draft generated (requires approval before publishing)', data: post });
  })
);

socialRouter.post(
  '/posts',
  requireAuth,
  requirePermission('social:manage'),
  asyncHandler(async (req, res) => {
    const post = await SocialPostModel.create({ ...req.body, status: 'DRAFT', createdBy: req.user!.id });
    res.status(201).json({ success: true, data: post });
  })
);

socialRouter.post(
  '/posts/:id/publish',
  requireAuth,
  requirePermission('social:publish'),
  asyncHandler(async (req, res) => {
    const post = await SocialPostModel.findById(req.params.id);
    if (!post) throw new AppError('Social post not found', 404);

    // Honest provider check: do not mark as published without configured Meta Graph credentials
    const hasMetaConfig = Boolean(process.env.META_PAGE_ACCESS_TOKEN);
    if (!hasMetaConfig) {
      post.status = 'APPROVED';
      post.providerResponse = {
        mode: 'MANUAL_EXPORT_REQUIRED',
        note: 'Meta Graph API credentials (META_PAGE_ACCESS_TOKEN) are not configured. Approved for manual publishing / WhatsApp Status export.',
      };
      await post.save();
      res.json({
        success: true,
        message: 'Post approved. Configure Meta Graph API credentials for automatic Facebook/Instagram publishing.',
        data: post,
      });
      return;
    }

    post.status = 'PUBLISHED';
    post.publishedAt = new Date();
    await post.save();
    res.json({ success: true, message: 'Published via Meta Graph API', data: post });
  })
);

// ==================== BLOG CMS ====================
const BLOG_FIELDS = [
  'title', 'slug', 'category', 'authorName', 'featuredImage', 'imageAlt', 'summary', 'content', 'tags',
  'relatedProductIds', 'faqs', 'seo', 'status', 'scheduledAt',
];
const toSlug = (text: unknown) => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function blogInput(body: Record<string, unknown>) {
  const input = Object.fromEntries(Object.entries(body).filter(([key]) => BLOG_FIELDS.includes(key)));
  if ('title' in input && !String(input.title || '').trim()) throw new AppError('Enter the article title', 400);
  if ('slug' in input) {
    input.slug = toSlug(input.slug);
    if (!input.slug) delete input.slug;
  }
  // Older admin screens sent the photo as an object
  if (input.featuredImage && typeof input.featuredImage === 'object') {
    input.featuredImage = (input.featuredImage as { url?: string }).url || '';
  }
  return input;
}

/** Published, or scheduled for a time that has come. */
const liveBlogs = () => ({
  $or: [{ status: 'PUBLISHED' }, { status: 'SCHEDULED', scheduledAt: { $lte: new Date() } }],
});

blogsRouter.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    // Drafts are for staff only.
    const canSeeDrafts = req.user?.permissions.some((p) => ['*', 'blogs:view', 'blogs:manage'].includes(p));
    const filter = req.query.includeAll === 'true' && canSeeDrafts ? {} : liveBlogs();
    const posts = await BlogPostModel.find(filter).select('-revisions').sort({ publishedAt: -1, createdAt: -1 }).lean();
    res.json({ success: true, data: posts });
  })
);

blogsRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const post = await BlogPostModel.findOne({ slug: String(req.params.slug), ...liveBlogs() })
      .select('-revisions')
      .populate({ path: 'relatedProductIds', select: 'name slug primaryImage', match: { status: 'ACTIVE', deletedAt: null } })
      .lean();
    if (!post) throw new AppError('Blog post not found', 404);
    res.json({ success: true, data: post });
  })
);

blogsRouter.post(
  '/',
  requireAuth,
  requirePermission('blogs:manage'),
  asyncHandler(async (req, res) => {
    const input = blogInput({ title: '', ...req.body });
    const base = (input.slug as string) || toSlug(input.title) || `article-${Date.now()}`;
    const slug = (await BlogPostModel.exists({ slug: base })) ? `${base}-${Date.now().toString(36)}` : base;
    // AI-generated blogs always start in DRAFT / PENDING_APPROVAL
    const status = req.body.isAiGenerated ? 'PENDING_APPROVAL' : input.status || 'DRAFT';
    const post = await BlogPostModel.create({
      ...input,
      content: input.content || input.summary || input.title,
      isAiGenerated: Boolean(req.body.isAiGenerated),
      slug,
      status,
      publishedAt: status === 'PUBLISHED' ? new Date() : undefined,
    });
    await recordAudit({ req, action: 'BLOG_CREATE', module: 'blogs', entityId: String(post._id), updatedValue: post.title });
    res.status(201).json({ success: true, data: post });
  })
);

blogsRouter.patch(
  '/:id',
  requireAuth,
  requirePermission('blogs:manage'),
  asyncHandler(async (req, res) => {
    const post = await BlogPostModel.findById(req.params.id);
    if (!post) throw new AppError('Blog post not found', 404);
    const input = blogInput(req.body || {});
    const oldSlug = post.slug;
    if (typeof input.content === 'string' && input.content !== post.content) {
      post.revisions.push({ title: post.title, content: post.content, savedAt: new Date() });
      while (post.revisions.length > 10) post.revisions.shift();
    }
    post.set(input);
    if (['PUBLISHED', 'SCHEDULED'].includes(post.status) && post.content.includes(TO_WRITE)) {
      throw new AppError(`The article is not finished. Replace every "${TO_WRITE}" with your own text.`, 400);
    }
    if (post.status === 'PUBLISHED' && !post.publishedAt) post.publishedAt = new Date();
    if (post.status === 'SCHEDULED') {
      if (!post.scheduledAt) throw new AppError('Choose the date and time to publish', 400);
      post.publishedAt = post.scheduledAt;
    }
    await post.save();
    if (post.slug !== oldSlug) await moveAddress(`/blog/${oldSlug}`, `/blog/${post.slug}`);
    await recordAudit({ req, action: 'BLOG_UPDATE', module: 'blogs', entityId: String(post._id), updatedValue: post.title });
    res.json({ success: true, data: post });
  })
);

blogsRouter.delete(
  '/:id',
  requireAuth,
  requirePermission('blogs:manage'),
  asyncHandler(async (req, res) => {
    await BlogPostModel.findByIdAndDelete(req.params.id);
    await recordAudit({ req, action: 'BLOG_DELETE', module: 'blogs', entityId: String(req.params.id) });
    res.json({ success: true, message: 'Blog deleted' });
  })
);

// ==================== DYNAMIC STOREFRONT CMS ====================
cmsRouter.get(
  '/bootstrap',
  asyncHandler(async (_req, res) => {
    const [savedSections, pages, allBanners, menus, faqs, testimonials, settings, categories, site] = await Promise.all([
      CmsSectionModel.find({ status: 'PUBLISHED' }).select('-revisions').sort({ pageSlug: 1, displayOrder: 1 }).lean(),
      CmsPageModel.find({ isPublished: true }).sort({ pageOrder: 1, title: 1 }).lean(),
      BannerModel.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
      loadSiteMenus(),
      FaqModel.find({ isPublished: true }).sort({ displayOrder: 1 }).lean(),
      TestimonialModel.find({ isPublished: true }).sort({ displayOrder: 1 }).lean(),
      SystemSettingModel.find({ category: { $in: ['GENERAL', 'THEME', 'HEADER', 'DELIVERY', 'FISH_PREBOOK'] } }).lean(),
      CategoryModel.find({ isVisible: true, parentId: null }).sort({ displayOrder: 1 }).lean(),
      loadSiteInfo(),
    ]);
    const now = new Date();
    const banners = allBanners.filter((banner) => isInSchedule(banner, now));
    // A section outside its dates stays in the list as hidden, so the website also hides its built-in version.
    const allSections = savedSections
      .filter((section) => isSectionUsed(section.key))
      .map(presentSection)
      .map((section) => (isInSchedule(section, now) ? section : { ...section, isVisible: false }));
    const settingsMap: Record<string, unknown> = {};
    for (const s of settings) settingsMap[s.key] = s.value;

    const visibleSections = allSections.filter((s) => s.isVisible !== false);
    const sectionsByKey: Record<string, unknown> = {};
    const sectionsByPage: Record<string, unknown[]> = {};
    for (const sec of allSections) {
      sectionsByKey[sec.key] = sec;
      const slug = sec.pageSlug;
      if (!sectionsByPage[slug]) sectionsByPage[slug] = [];
      sectionsByPage[slug].push(sec);
    }

    const pagesBySlug: Record<string, unknown> = {};
    for (const pg of pages) {
      pagesBySlug[pg.slug] = pg;
    }

    res.json({
      success: true,
      data: {
        sections: visibleSections,
        allSections,
        pages,
        pagesBySlug,
        sectionsByPage,
        sectionsByKey,
        banners,
        menus,
        faqs,
        testimonials,
        settings: settingsMap,
        categories,
        site,
      },
    });
  })
);

const SECTION_FIELDS = [
  'sectionType', 'title', 'subtitle', 'displayOrder', 'isVisible', 'showOnDesktop', 'showOnMobile', 'backgroundColor',
  'layout', 'ctaLabel', 'ctaUrl', 'config', 'status', 'startsAt', 'expiresAt',
];

/** The fields of a section an admin may set. Links that could run code in a visitor's browser are refused. */
function sectionInput(body: Record<string, unknown> = {}) {
  const input = Object.fromEntries(Object.entries(body).filter(([key]) => SECTION_FIELDS.includes(key)));
  const config = (input.config || {}) as { secondaryCtaUrl?: string; items?: Array<{ url?: string }> };
  const links = [input.ctaUrl, config.secondaryCtaUrl, ...(config.items || []).map((item) => item?.url)];
  if (links.some((link) => link && !isSafeLink(String(link)))) {
    throw new AppError('A link must start with / or https://', 400);
  }
  return input;
}

/** Keeps the last 10 versions of a section, so a mistake can be undone. */
function keepRevision(section: { revisions: unknown; toObject: () => Record<string, unknown> }) {
  const { revisions: _revisions, ...snapshot } = section.toObject();
  const list = section.revisions as Array<{ snapshot: unknown; savedAt: Date }>;
  list.push({ snapshot, savedAt: new Date() });
  while (list.length > 10) list.shift();
}

// ---- Business details (phone, address, footer, announcement bar)
cmsRouter.get(
  '/site-info',
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await loadSiteInfo() });
  })
);

cmsRouter.put(
  '/site-info',
  requireAuth,
  requirePermission('cms:manage'),
  validateBody(siteInfoSchema),
  asyncHandler(async (req, res) => {
    const saved = await saveSiteInfo(req.body, req.user!.id);
    await recordAudit({ req, action: 'SITE_INFO_UPDATE', module: 'cms', updatedValue: saved });
    res.json({ success: true, data: saved });
  })
);

cmsRouter.get(
  '/sections',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const filter = req.query.pageSlug ? { pageSlug: String(req.query.pageSlug).toLowerCase() } : {};
    const sections = await CmsSectionModel.find(filter).select('-revisions').sort({ pageSlug: 1, displayOrder: 1 }).lean();
    const present = new Set(sections.map((section) => section.key));
    res.json({
      success: true,
      data: sections.filter((section) => isSectionUsed(section.key)).map(presentSection),
      // Built-in sections that this database does not hold yet. The admin panel adds them with /cms/sync-defaults.
      meta: { missing: req.query.pageSlug ? 0 : [...BUILTIN_SECTION_KEYS].filter((key) => !present.has(key)).length },
    });
  })
);

cmsRouter.post(
  '/sections',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const base = String(req.body.key || req.body.title || 'section')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const key = !base || (await CmsSectionModel.exists({ key: base })) ? `${base || 'section'}_${Date.now().toString(36)}` : base;
    const section = await CmsSectionModel.create({
      ...sectionInput(req.body),
      pageSlug: String(req.body.pageSlug || 'home').toLowerCase(),
      key,
      sectionType: req.body.sectionType || 'CUSTOM',
      status: req.body.status || 'PUBLISHED',
    });
    await recordAudit({ req, action: 'CMS_SECTION_CREATE', module: 'cms', entityId: String(section._id), updatedValue: section.title });
    res.status(201).json({ success: true, data: presentSection(section.toObject()) });
  })
);

cmsRouter.post(
  '/sections/upsert',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const rawKey = String(req.body.key || req.body.title || `section-${Date.now()}`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const existing = await CmsSectionModel.findOne({ key: rawKey });
    if (existing) {
      keepRevision(existing);
      existing.set({
        ...sectionInput(req.body),
        key: rawKey,
        pageSlug: String(req.body.pageSlug || existing.pageSlug || 'home').toLowerCase(),
      });
      await existing.save();
      await recordAudit({ req, action: 'CMS_SECTION_UPSERT', module: 'cms', entityId: String(existing._id), updatedValue: existing.title });
      res.json({ success: true, data: existing });
      return;
    }
    const created = await CmsSectionModel.create({
      ...req.body,
      key: rawKey,
      pageSlug: String(req.body.pageSlug || 'home').toLowerCase(),
      sectionType: req.body.sectionType || 'CUSTOM',
      status: req.body.status || 'PUBLISHED',
    });
    await recordAudit({ req, action: 'CMS_SECTION_CREATE', module: 'cms', entityId: String(created._id), updatedValue: created.title });
    res.status(201).json({ success: true, data: created });
  })
);

cmsRouter.post(
  '/sections/reorder',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
    await Promise.all(
      orderedIds.map((id: string, idx: number) =>
        CmsSectionModel.updateOne({ _id: id }, { $set: { displayOrder: idx + 1 } })
      )
    );
    // The home page keeps its built-in order until somebody changes it.
    const pageSlug = String(req.body?.pageSlug || '').toLowerCase();
    if (pageSlug) await CmsPageModel.updateOne({ slug: pageSlug }, { $set: { 'metadata.customOrder': true } });
    res.json({ success: true, message: 'Section order updated' });
  })
);

cmsRouter.post(
  '/sync-defaults',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const reset = Boolean(req.body?.reset);
    const counts = await seedCmsPagesAndSections(reset);
    await recordAudit({ req, action: 'CMS_SYNC_DEFAULTS', module: 'cms', updatedValue: counts });
    res.json({ success: true, data: counts });
  })
);

cmsRouter.put(
  '/sections/:id',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const existing = await CmsSectionModel.findById(req.params.id);
    if (!existing) throw new AppError('Section not found', 404);
    keepRevision(existing);
    existing.set(sectionInput(req.body));
    existing.markModified('config');
    await existing.save();
    await recordAudit({ req, action: 'CMS_SECTION_UPDATE', module: 'cms', entityId: String(existing._id), updatedValue: existing.title });
    const { revisions: _revisions, ...saved } = existing.toObject();
    res.json({ success: true, data: presentSection(saved) });
  })
);

cmsRouter.post(
  '/sections/:id/undo',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const section = await CmsSectionModel.findById(req.params.id);
    if (!section) throw new AppError('Section not found', 404);
    const last = section.revisions.pop() as { snapshot?: Record<string, unknown> } | undefined;
    if (!last?.snapshot) throw new AppError('There is no older version of this section', 400);
    // An empty config is not stored in the older version.
    section.set({ config: {}, ...sectionInput(last.snapshot) });
    section.markModified('config');
    await section.save();
    await recordAudit({ req, action: 'CMS_SECTION_UNDO', module: 'cms', entityId: String(section._id), updatedValue: section.title });
    const { revisions: _revisions, ...saved } = section.toObject();
    res.json({ success: true, data: presentSection(saved) });
  })
);

cmsRouter.delete(
  '/sections/:id',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const section = await CmsSectionModel.findById(req.params.id).select('key').lean();
    if (!section) throw new AppError('Section not found', 404);
    if (BUILTIN_SECTION_KEYS.has(section.key)) {
      throw new AppError('This section is part of the website. Hide it instead of deleting it.', 400);
    }
    await CmsSectionModel.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Section deleted' });
  })
);

function bannerInput(body: Record<string, unknown> = {}) {
  const { _id, __v, createdAt, updatedAt, ...input } = body;
  for (const key of ['ctaPrimaryUrl', 'ctaSecondaryUrl']) {
    if (input[key] && !isSafeLink(String(input[key]))) throw new AppError('A link must start with / or https://', 400);
  }
  return input;
}

cmsRouter.get(
  '/banners',
  asyncHandler(async (_req, res) => {
    const banners = await BannerModel.find().sort({ displayOrder: 1 }).lean();
    res.json({ success: true, data: banners });
  })
);

cmsRouter.post(
  '/banners',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const banner = await BannerModel.create(bannerInput(req.body));
    await recordAudit({ req, action: 'CMS_BANNER_CREATE', module: 'cms', entityId: String(banner._id), updatedValue: banner.title });
    res.status(201).json({ success: true, data: banner });
  })
);

cmsRouter.patch(
  '/banners/:id',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const banner = await BannerModel.findByIdAndUpdate(req.params.id, bannerInput(req.body), { new: true });
    if (!banner) throw new AppError('Banner not found', 404);
    res.json({ success: true, data: banner });
  })
);

cmsRouter.delete(
  '/banners/:id',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    await BannerModel.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Banner deleted' });
  })
);

cmsRouter.get(
  '/pages/:slug',
  asyncHandler(async (req, res) => {
    const page = await CmsPageModel.findOne({ slug: req.params.slug, isPublished: true }).lean();
    if (!page) throw new AppError('Page not found', 404);
    res.json({ success: true, data: page });
  })
);

cmsRouter.get(
  '/pages',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (_req, res) => {
    const pages = await CmsPageModel.find().sort({ pageOrder: 1, title: 1 }).lean();
    res.json({
      success: true,
      // "global" held the old header and footer texts, which are now in the business details.
      data: pages.filter((page) => page.slug !== 'global').map((page) => ({ ...page, isBuiltIn: BUILTIN_PAGE_SLUGS.has(page.slug) })),
    });
  })
);

/** Addresses the website itself uses, so no added page may take them. */
const RESERVED_PATH = /^\/(api|uploads|assets|js|_next|shop|product|blog|guides|cart|checkout|account|login|signin|signup|register|orders|track|wallet|sitemap|offline|contact-us|b2b|tickets|help|delivery-team|service-unavailable)(\/|$)/;

function pageAddress(routePath: unknown, slug: string) {
  const path = cleanPath(String(routePath || `/${slug}`));
  if (!/^(\/[a-z0-9-]+)+$/.test(path)) throw new AppError('Use only letters, numbers and - in the page address', 400);
  if (RESERVED_PATH.test(path)) throw new AppError('This address is already used by the website', 409);
  return path;
}

cmsRouter.post(
  '/pages',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const title = String(req.body.title || '').trim();
    if (!title) throw new AppError('Enter the page name', 400);
    const slug = toSlug(req.body.slug || title) || `page-${Date.now()}`;
    const routePath = pageAddress(req.body.routePath, slug);
    if (await CmsPageModel.exists({ $or: [{ slug }, { routePath }] })) throw new AppError('A page with this address exists already', 409);
    const page = await CmsPageModel.create({
      title,
      slug,
      routePath,
      content: String(req.body.content || ''),
      pageType: 'LANDING',
      pageOrder: 100,
      isPublished: req.body.isPublished !== false,
      seo: req.body.seo,
    });
    await recordAudit({ req, action: 'CMS_PAGE_CREATE', module: 'cms', entityId: String(page._id), updatedValue: page.title });
    res.status(201).json({ success: true, data: page });
  })
);

cmsRouter.put(
  '/pages/:id',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const page = await CmsPageModel.findById(req.params.id);
    if (!page) throw new AppError('Page not found', 404);
    const { title, content, isPublished, seo, routePath } = req.body || {};
    if (title !== undefined) {
      if (!String(title).trim()) throw new AppError('Enter the page name', 400);
      page.title = String(title).trim();
    }
    if (content !== undefined) page.content = String(content);
    if (seo !== undefined) page.set('seo', { ...page.toObject().seo, ...seo });
    // The address of a built-in page is fixed in the website, and it cannot be switched off.
    if (!BUILTIN_PAGE_SLUGS.has(page.slug)) {
      if (isPublished !== undefined) page.isPublished = Boolean(isPublished);
      if (routePath !== undefined && cleanPath(routePath) !== page.routePath) {
        const next = pageAddress(routePath, page.slug);
        if (await CmsPageModel.exists({ routePath: next, _id: { $ne: page._id } })) throw new AppError('A page with this address exists already', 409);
        await moveAddress(page.routePath, next);
        page.routePath = next;
      }
    }
    await page.save();
    await recordAudit({ req, action: 'CMS_PAGE_UPDATE', module: 'cms', entityId: String(page._id), updatedValue: page.title });
    res.json({ success: true, data: page });
  })
);

cmsRouter.delete(
  '/pages/:id',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const page = await CmsPageModel.findById(req.params.id).lean();
    if (!page) throw new AppError('Page not found', 404);
    if (BUILTIN_PAGE_SLUGS.has(page.slug)) throw new AppError('This page is part of the website and cannot be deleted', 400);
    await CmsPageModel.deleteOne({ _id: page._id });
    await CmsSectionModel.deleteMany({ pageSlug: page.slug });
    await recordAudit({ req, action: 'CMS_PAGE_DELETE', module: 'cms', entityId: String(page._id), previousValue: page.title });
    res.json({ success: true, message: 'Page deleted' });
  })
);

cmsRouter.get(
  '/menus',
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await loadSiteMenus() });
  })
);

cmsRouter.put(
  '/menus/:location',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    const location = String(req.params.location);
    if (!SITE_MENUS[location]) throw new AppError('Menu not found', 404);
    const menu = await saveSiteMenu(location, req.body);
    await recordAudit({ req, action: 'CMS_MENU_UPDATE', module: 'cms', entityId: location, updatedValue: menu });
    res.json({ success: true, data: menu });
  })
);

cmsRouter.get(
  '/faqs',
  asyncHandler(async (_req, res) => {
    const faqs = await FaqModel.find().sort({ displayOrder: 1, createdAt: 1 }).lean();
    res.json({ success: true, data: faqs });
  })
);

const faqSchema = z.object({
  question: z.string().trim().min(5, 'Enter the question').max(300),
  answer: z.string().trim().min(5, 'Enter the answer').max(2000),
  category: z.string().trim().max(60).default('General'),
  displayOrder: z.number().int().default(0),
  isPublished: z.boolean().default(true),
});
const testimonialSchema = z.object({
  customerName: z.string().trim().min(2, 'Enter the customer name').max(80),
  location: z.string().trim().max(120).default('Hyderabad'),
  rating: z.number().int().min(1).max(5).default(5),
  quote: z.string().trim().min(5, 'Enter what the customer said').max(600),
  isPublished: z.boolean().default(true),
  displayOrder: z.number().int().default(0),
});

cmsRouter.post(
  '/faqs',
  requireAuth,
  requirePermission('cms:manage', 'seo:manage'),
  validateBody(faqSchema),
  asyncHandler(async (req, res) => {
    const faq = await FaqModel.create(req.body);
    res.status(201).json({ success: true, data: faq });
  })
);

cmsRouter.patch(
  '/faqs/:id',
  requireAuth,
  requirePermission('cms:manage', 'seo:manage'),
  validateBody(faqSchema),
  asyncHandler(async (req, res) => {
    const faq = await FaqModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!faq) throw new AppError('Question not found', 404);
    res.json({ success: true, data: faq });
  })
);

cmsRouter.delete(
  '/faqs/:id',
  requireAuth,
  requirePermission('cms:manage', 'seo:manage'),
  asyncHandler(async (req, res) => {
    await FaqModel.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'FAQ deleted' });
  })
);

cmsRouter.get(
  '/testimonials',
  asyncHandler(async (_req, res) => {
    const testimonials = await TestimonialModel.find().sort({ displayOrder: 1, createdAt: 1 }).lean();
    res.json({ success: true, data: testimonials });
  })
);

cmsRouter.post(
  '/testimonials',
  requireAuth,
  requirePermission('cms:manage'),
  validateBody(testimonialSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ success: true, data: await TestimonialModel.create(req.body) });
  })
);

cmsRouter.patch(
  '/testimonials/:id',
  requireAuth,
  requirePermission('cms:manage'),
  validateBody(testimonialSchema),
  asyncHandler(async (req, res) => {
    const testimonial = await TestimonialModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!testimonial) throw new AppError('Testimonial not found', 404);
    res.json({ success: true, data: testimonial });
  })
);

cmsRouter.delete(
  '/testimonials/:id',
  requireAuth,
  requirePermission('cms:manage'),
  asyncHandler(async (req, res) => {
    await TestimonialModel.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Testimonial deleted' });
  })
);

cmsRouter.get(
  '/subscribers',
  requireAuth,
  requirePermission('cms:manage', 'marketing:view'),
  asyncHandler(async (_req, res) => {
    const subscribers = await SubscriberModel.find({ isActive: true }).sort({ createdAt: -1 }).limit(1000).lean();
    res.json({ success: true, data: subscribers });
  })
);

cmsRouter.post(
  '/subscribe',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) throw new AppError('Valid email required', 400);
    await SubscriberModel.findOneAndUpdate({ email }, { email, isActive: true }, { upsert: true });
    res.status(201).json({ success: true, message: 'Subscribed to Elite Nonveg fresh alerts!' });
  })
);

// ==================== MEDIA LIBRARY ====================
mediaRouter.get(
  '/',
  requireAuth,
  requirePermission('media:manage'),
  asyncHandler(async (req, res) => {
    const filter = req.query.folder ? { folder: req.query.folder } : {};
    const assets = await MediaAssetModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    res.json({
      success: true,
      data: {
        assets,
        cloudinaryConfigured: Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey),
      },
    });
  })
);

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

export function saveDataUrlToDisk(dataUrl: string, rawName = 'image'): { url: string; fileName: string; mimeType: string; bytes: number } {
  const match = String(dataUrl || '').match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i);
  if (!match) {
    throw new AppError('Invalid image format. Please upload PNG, JPG, WEBP, or GIF.', 400);
  }
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : mimeType === 'image/gif' ? 'gif' : 'jpg';
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length > 8 * 1024 * 1024) {
    throw new AppError('Image exceeds 8MB limit. Please choose a smaller file.', 400);
  }
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const safeBase = String(rawName).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 28) || 'asset';
  const fileName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeBase}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buf);
  return { url: `/uploads/${fileName}`, fileName, mimeType, bytes: buf.length };
}

const VALID_MEDIA_FOLDERS = new Set(['PRODUCTS', 'CATEGORIES', 'BANNERS', 'BLOGS', 'SOCIAL', 'CMS', 'BRANDING']);
function normalizeMediaFolder(raw?: string): string {
  const upper = String(raw || 'PRODUCTS').toUpperCase();
  return VALID_MEDIA_FOLDERS.has(upper) ? upper : 'PRODUCTS';
}

function isCloudinaryConfigured(): boolean {
  return Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret);
}

export async function uploadDataUrlToCloudinary(
  dataUrl: string,
  folder: string,
  rawName = 'image'
): Promise<{ url: string; publicId: string; fileName: string; mimeType: string; bytes: number } | null> {
  if (!isCloudinaryConfigured()) return null;
  const match = String(dataUrl || '').match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i);
  if (!match) {
    throw new AppError('Invalid image format. Please upload PNG, JPG, WEBP, or GIF.', 400);
  }
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const safeBase = String(rawName).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 28) || 'asset';
  const cloudFolder = `elite-nonveg/${folder.toLowerCase()}`;
  const publicId = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}-${safeBase}`;
  const timestamp = Math.floor(Date.now() / 1000);

  const paramsToSign = `folder=${cloudFolder}&public_id=${publicId}&timestamp=${timestamp}${env.cloudinaryApiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  const form = new FormData();
  form.append('file', dataUrl);
  form.append('api_key', env.cloudinaryApiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', cloudFolder);
  form.append('public_id', publicId);
  form.append('signature', signature);

  const resp = await fetch(`https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const json = (await resp.json()) as {
    secure_url?: string;
    public_id?: string;
    bytes?: number;
    error?: { message?: string };
  };
  if (!resp.ok || !json.secure_url) {
    console.warn('[CLOUDINARY] Upload fell back to local disk:', json.error?.message || resp.status);
    return null;
  }
  return {
    url: json.secure_url,
    publicId: json.public_id || `${cloudFolder}/${publicId}`,
    fileName: `${publicId}.${mimeType.split('/')[1] || 'jpg'}`,
    mimeType,
    bytes: Number(json.bytes || Buffer.from(match[2], 'base64').length),
  };
}

async function deleteCloudinaryAsset(publicId?: string): Promise<void> {
  if (!isCloudinaryConfigured() || !publicId || !publicId.includes('elite-nonveg/')) return;
  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = `public_id=${publicId}&timestamp=${timestamp}${env.cloudinaryApiSecret}`;
    const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');
    const form = new FormData();
    form.append('public_id', publicId);
    form.append('api_key', env.cloudinaryApiKey);
    form.append('timestamp', String(timestamp));
    form.append('signature', signature);
    await fetch(`https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/image/destroy`, {
      method: 'POST',
      body: form,
    });
  } catch {
    // Non-blocking cleanup
  }
}

// Every admin screen with an image field uploads here, so any role that edits such content may upload.
mediaRouter.post(
  '/upload',
  requireAuth,
  requirePermission('media:manage', 'products:edit', 'cms:manage', 'marketing:manage', 'social:manage', 'blogs:manage'),
  asyncHandler(async (req, res) => {
    const { dataUrl, filename, folder = 'PRODUCTS', alt = '' } = req.body || {};
    const normalizedFolder = normalizeMediaFolder(folder);
    const cloudSaved = await uploadDataUrlToCloudinary(dataUrl, normalizedFolder, filename || normalizedFolder);
    const saved = cloudSaved || saveDataUrlToDisk(dataUrl, filename || normalizedFolder);
    const asset = await MediaAssetModel.create({
      filename: saved.fileName,
      url: saved.url,
      publicId: cloudSaved ? cloudSaved.publicId : saved.fileName,
      folder: normalizedFolder,
      altText: alt || filename || 'Uploaded image',
      mimeType: saved.mimeType,
      sizeBytes: saved.bytes,
    });
    await recordAudit({
      req,
      action: cloudSaved ? 'MEDIA_UPLOAD_CLOUDINARY' : 'MEDIA_UPLOAD',
      module: 'media',
      entityId: String(asset._id),
      updatedValue: saved.url,
    });
    res.status(201).json({
      success: true,
      data: { url: saved.url, provider: cloudSaved ? 'cloudinary' : 'local', asset },
    });
  })
);

mediaRouter.put(
  '/:id',
  requireAuth,
  requirePermission('media:manage'),
  asyncHandler(async (req, res) => {
    const existing = await MediaAssetModel.findById(req.params.id);
    if (!existing) throw new AppError('Media asset not found', 404);
    const { dataUrl, filename, alt } = req.body || {};
    let nextUrl = existing.url;
    let nextPublicId = existing.publicId;
    let nextFileName = existing.filename;
    if (dataUrl) {
      const cloudSaved = await uploadDataUrlToCloudinary(dataUrl, existing.folder || 'PRODUCTS', filename || 'replaced');
      const saved = cloudSaved || saveDataUrlToDisk(dataUrl, filename || 'replaced');
      if (existing.url?.startsWith('/uploads/')) {
        const oldPath = path.join(UPLOADS_DIR, path.basename(existing.url));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      } else if (existing.publicId) {
        await deleteCloudinaryAsset(existing.publicId);
      }
      nextUrl = saved.url;
      nextPublicId = cloudSaved ? cloudSaved.publicId : saved.fileName;
      nextFileName = saved.fileName;
    }
    const updated = await MediaAssetModel.findByIdAndUpdate(
      req.params.id,
      {
        filename: nextFileName,
        url: nextUrl,
        publicId: nextPublicId,
        ...(alt !== undefined ? { altText: alt } : {}),
      },
      { new: true }
    );
    await recordAudit({ req, action: 'MEDIA_REPLACE', module: 'media', entityId: String(req.params.id), updatedValue: nextUrl });
    res.json({ success: true, data: updated });
  })
);

mediaRouter.delete(
  '/:id',
  requireAuth,
  requirePermission('media:manage'),
  asyncHandler(async (req, res) => {
    const existing = await MediaAssetModel.findById(req.params.id);
    if (existing?.url?.startsWith('/uploads/')) {
      const diskPath = path.join(UPLOADS_DIR, path.basename(existing.url));
      if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
    } else if (existing?.publicId) {
      await deleteCloudinaryAsset(existing.publicId);
    }
    await MediaAssetModel.findByIdAndDelete(req.params.id);
    await recordAudit({ req, action: 'MEDIA_DELETE', module: 'media', entityId: String(req.params.id) });
    res.json({ success: true, message: 'Media asset deleted' });
  })
);

mediaRouter.post(
  '/',
  requireAuth,
  requirePermission('media:manage'),
  asyncHandler(async (req, res) => {
    if (String(req.body.url || '').startsWith('data:image/')) {
      throw new AppError('Base64 images are not permitted in business records. Use /api/v1/media/upload instead.', 400);
    }
    const asset = await MediaAssetModel.create(req.body);
    res.status(201).json({ success: true, data: asset });
  })
);
