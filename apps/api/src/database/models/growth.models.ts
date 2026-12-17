import mongoose, { Schema } from 'mongoose';
import { seoFields } from './seoFields.js';

const campaignSchema = new Schema(
  {
    name: { type: String, required: true },
    channel: { type: String, enum: ['WHATSAPP', 'SMS', 'EMAIL', 'WEB_PUSH', 'MOBILE_PUSH', 'IN_APP'], required: true },
    audienceSegment: { type: String, default: 'ALL_OPTED_IN' },
    templateId: { type: String },
    subject: { type: String },
    messageBody: { type: String, required: true },
    scheduledAt: { type: Date },
    status: { type: String, enum: ['DRAFT', 'PENDING_APPROVAL', 'SCHEDULED', 'SENDING', 'SENT', 'FAILED', 'CANCELLED'], default: 'DRAFT' },
    metrics: {
      targeted: { type: Number, default: 0 },
      sent: { type: Number, default: 0 },
      delivered: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      conversions: { type: Number, default: 0 },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const CampaignModel = mongoose.model('Campaign', campaignSchema);

const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    riderId: { type: Schema.Types.ObjectId, ref: 'Rider', index: true },
    targetRole: { type: String, enum: ['CUSTOMER', 'RIDER', 'ADMIN', 'ALL'], default: 'CUSTOMER', index: true },
    channel: { type: String, enum: ['WHATSAPP', 'SMS', 'EMAIL', 'WEB_PUSH', 'MOBILE_PUSH', 'IN_APP'], required: true },
    eventType: { type: String, required: true, index: true },
    recipient: { type: String },
    recipientPhone: { type: String, index: true },
    orderNumber: { type: String, index: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    url: { type: String, default: '/' },
    meta: { type: Schema.Types.Mixed, default: {} },
    sound: { type: Boolean, default: true },
    status: { type: String, enum: ['QUEUED', 'SENT', 'DELIVERED', 'FAILED', 'READ'], default: 'QUEUED' },
    errorMessage: { type: String },
    readAt: { type: Date },
  },
  { timestamps: true }
);
export const NotificationModel = mongoose.model('Notification', notificationSchema);

const automationRuleSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    triggerEvent: { type: String, required: true, index: true },
    conditions: { type: Schema.Types.Mixed, default: {} },
    actionType: { type: String, required: true },
    channel: { type: String, default: 'WHATSAPP' },
    delayMinutes: { type: Number, default: 0 },
    scheduleCron: { type: String },
    templateBody: { type: String, default: '' },
    requiresApproval: { type: Boolean, default: false },
    isEnabled: { type: Boolean, default: true },
    lastTriggeredAt: { type: Date },
    runCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
export const AutomationRuleModel = mongoose.model('AutomationRule', automationRuleSchema);

const automationLogSchema = new Schema(
  {
    ruleCode: { type: String, required: true, index: true },
    triggerEvent: { type: String, required: true },
    entityId: { type: String },
    status: { type: String, enum: ['SUCCESS', 'SKIPPED', 'FAILED', 'QUEUED'], required: true },
    message: { type: String },
    payload: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
export const AutomationLogModel = mongoose.model('AutomationLog', automationLogSchema);

const socialPostSchema = new Schema(
  {
    title: { type: String, required: true },
    contentType: {
      type: String,
      enum: ['FRESH_CATCH', 'WEEKEND_BIRYANI', 'FISH_PREBOOK', 'FESTIVE', 'LAUNCH', 'HYGIENE', 'RECIPE', 'OFFER'],
      default: 'FRESH_CATCH',
    },
    productId: { type: Schema.Types.ObjectId, ref: 'Product' },
    headline: { type: String, required: true },
    caption: { type: String, required: true },
    hashtags: { type: [String], default: [] },
    seoKeywords: { type: [String], default: [] },
    mediaUrl: { type: String },
    channels: { type: [String], default: ['INSTAGRAM', 'FACEBOOK'] },
    status: { type: String, enum: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'FAILED', 'REJECTED'], default: 'DRAFT', index: true },
    scheduledAt: { type: Date },
    publishedAt: { type: Date },
    providerResponse: { type: Schema.Types.Mixed },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const SocialPostModel = mongoose.model('SocialPost', socialPostSchema);

const blogPostSchema = new Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    category: { type: String, default: 'Freshness & Recipes', index: true },
    authorName: { type: String, default: 'Elite Nonveg Editorial' },
    featuredImage: { type: String },
    imageAlt: { type: String, default: '' },
    summary: { type: String, default: '' },
    content: { type: String, required: true },
    tags: { type: [String], default: [] },
    relatedProductIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    faqs: [{ question: String, answer: String }],
    seo: seoFields(),
    status: { type: String, enum: ['DRAFT', 'PENDING_APPROVAL', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'], default: 'DRAFT', index: true },
    isAiGenerated: { type: Boolean, default: false },
    scheduledAt: { type: Date },
    publishedAt: { type: Date },
    revisions: [{ title: String, content: String, savedAt: { type: Date, default: Date.now } }],
    isDemoData: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const BlogPostModel = mongoose.model('BlogPost', blogPostSchema);

const cmsPageSchema = new Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    routePath: { type: String, default: '/' },
    icon: { type: String, default: 'file' },
    pageOrder: { type: Number, default: 0, index: true },
    content: { type: String, default: '' },
    pageType: { type: String, enum: ['STATIC', 'POLICY', 'LANDING', 'STOREFRONT'], default: 'STOREFRONT' },
    isPublished: { type: Boolean, default: true },
    seo: seoFields(),
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);
export const CmsPageModel = mongoose.model('CmsPage', cmsPageSchema);

const cmsSectionSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    pageSlug: { type: String, default: 'home', index: true, lowercase: true },
    sectionType: { type: String, required: true },
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    displayOrder: { type: Number, default: 0, index: true },
    isVisible: { type: Boolean, default: true },
    showOnDesktop: { type: Boolean, default: true },
    showOnMobile: { type: Boolean, default: true },
    backgroundColor: { type: String, default: '#FFFFFF' },
    layout: { type: String, default: 'GRID' },
    ctaLabel: { type: String },
    ctaUrl: { type: String },
    config: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['DRAFT', 'PUBLISHED'], default: 'PUBLISHED' },
    startsAt: { type: Date },
    expiresAt: { type: Date },
    revisions: [{ snapshot: Schema.Types.Mixed, savedAt: { type: Date, default: Date.now } }],
  },
  { timestamps: true }
);
export const CmsSectionModel = mongoose.model('CmsSection', cmsSectionSchema);

const navigationMenuSchema = new Schema(
  {
    location: {
      type: String,
      enum: ['HEADER', 'FOOTER_QUICK', 'FOOTER_POLICIES', 'MOBILE', 'SITE_MOBILE', 'SITE_FOOTER_LINKS', 'SITE_FOOTER_SERVICES', 'SITE_FOOTER_HELP'],
      required: true,
      unique: true,
    },
    title: { type: String },
    items: [
      {
        label: { type: String, required: true },
        url: { type: String, required: true },
        icon: { type: String },
        badge: { type: String },
        order: { type: Number, default: 0 },
        isVisible: { type: Boolean, default: true },
        children: [{ label: String, url: String }],
      },
    ],
  },
  { timestamps: true }
);
export const NavigationMenuModel = mongoose.model('NavigationMenu', navigationMenuSchema);

const bannerSchema = new Schema(
  {
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    badge: { type: String },
    desktopImageUrl: { type: String, required: true },
    mobileImageUrl: { type: String },
    ctaPrimaryLabel: { type: String, default: 'Shop Now' },
    ctaPrimaryUrl: { type: String, default: '/products' },
    ctaSecondaryLabel: { type: String },
    ctaSecondaryUrl: { type: String },
    textPosition: { type: String, enum: ['LEFT', 'CENTER', 'RIGHT'], default: 'LEFT' },
    overlayOpacity: { type: Number, default: 45 },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    startsAt: { type: Date },
    expiresAt: { type: Date },
  },
  { timestamps: true }
);
export const BannerModel = mongoose.model('Banner', bannerSchema);

const mediaAssetSchema = new Schema(
  {
    filename: { type: String, required: true },
    url: { type: String, required: true },
    publicId: { type: String },
    folder: {
      type: String,
      enum: ['PRODUCTS', 'CATEGORIES', 'BANNERS', 'BLOGS', 'SOCIAL', 'CMS', 'BRANDING'],
      default: 'PRODUCTS',
      index: true,
    },
    mimeType: { type: String, default: 'image/jpeg' },
    sizeBytes: { type: Number, default: 0 },
    altText: { type: String, default: '' },
    tags: { type: [String], default: [] },
    usageCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
export const MediaAssetModel = mongoose.model('MediaAsset', mediaAssetSchema);

const redirectRuleSchema = new Schema(
  {
    fromPath: { type: String, required: true, unique: true },
    toPath: { type: String, required: true },
    statusCode: { type: Number, enum: [301, 302], default: 301 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const RedirectRuleModel = mongoose.model('RedirectRule', redirectRuleSchema);

const integrationSettingSchema = new Schema(
  {
    provider: { type: String, required: true, unique: true },
    displayName: { type: String, required: true },
    category: { type: String, required: true },
    isEnabled: { type: Boolean, default: false },
    mode: { type: String, enum: ['TEST', 'LIVE'], default: 'TEST' },
    status: {
      type: String,
      enum: ['CONNECTED', 'DISCONNECTED', 'TEST_MODE', 'CONFIGURATION_REQUIRED', 'ERROR'],
      default: 'CONFIGURATION_REQUIRED',
    },
    publicConfig: { type: Schema.Types.Mixed, default: {} },
    lastCheckedAt: { type: Date },
    lastSuccessAt: { type: Date },
    lastError: { type: String },
  },
  { timestamps: true }
);
export const IntegrationSettingModel = mongoose.model('IntegrationSetting', integrationSettingSchema);

const webhookEventSchema = new Schema(
  {
    provider: { type: String, required: true, index: true },
    eventId: { type: String, required: true, unique: true },
    eventType: { type: String, required: true },
    verified: { type: Boolean, default: false },
    processed: { type: Boolean, default: false },
    payload: { type: Schema.Types.Mixed },
    error: { type: String },
  },
  { timestamps: true }
);
export const WebhookEventModel = mongoose.model('WebhookEvent', webhookEventSchema);

const aiUsageLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    feature: { type: String, required: true, index: true },
    modelName: { type: String, required: true },
    tokensUsed: { type: Number, default: 0 },
    estimatedCostUsd: { type: Number, default: 0 },
    fallbackUsed: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
export const AiUsageLogModel = mongoose.model('AiUsageLog', aiUsageLogSchema);

const faqSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
    category: { type: String, default: 'General' },
    displayOrder: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const FaqModel = mongoose.model('Faq', faqSchema);

const testimonialSchema = new Schema(
  {
    customerName: { type: String, required: true },
    location: { type: String, default: 'Hyderabad' },
    rating: { type: Number, default: 5, min: 1, max: 5 },
    quote: { type: String, required: true },
    isPublished: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);
export const TestimonialModel = mongoose.model('Testimonial', testimonialSchema);

const subscriberSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    source: { type: String, default: 'HOMEPAGE' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
export const SubscriberModel = mongoose.model('Subscriber', subscriberSchema);

const pushDeviceSchema = new Schema(
  {
    token: { type: String, required: true, unique: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    riderId: { type: Schema.Types.ObjectId, ref: 'Rider', index: true },
    appRole: { type: String, enum: ['CUSTOMER', 'RIDER', 'ADMIN'], default: 'CUSTOMER', index: true },
    phone: { type: String, index: true },
    orderNumbers: { type: [String], default: [], index: true },
    platform: { type: String, enum: ['WEB', 'ANDROID', 'IOS'], default: 'WEB' },
    userAgent: { type: String },
    topics: { type: [String], default: ['all', 'offers'] },
    isActive: { type: Boolean, default: true, index: true },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
export const PushDeviceModel = mongoose.model('PushDevice', pushDeviceSchema);

const visitorSessionSchema = new Schema(
  {
    visitorId: { type: String, required: true, unique: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    customerName: { type: String, default: 'Guest' },
    customerPhone: { type: String, index: true },
    deviceLabel: { type: String, default: 'Web Browser' },
    locality: { type: String, default: 'Hyderabad' },
    pincode: { type: String },
    source: { type: String, default: 'Direct' },
    currentPage: { type: String, default: '/' },
    stage: {
      type: String,
      enum: ['BROWSING', 'PRODUCT_VIEW', 'IN_CART', 'CHECKOUT', 'PURCHASED'],
      default: 'BROWSING',
      index: true,
    },
    cartCount: { type: Number, default: 0 },
    cartValuePaise: { type: Number, default: 0 },
    cartSummary: { type: String, default: '—' },
    viewedCategories: { type: [String], default: [] },
    viewedProducts: { type: [String], default: [] },
    consentAnalytics: { type: Boolean, default: true },
    consentRetargeting: { type: Boolean, default: false, index: true },
    lastEventName: { type: String, default: 'page_view' },
    lastEventId: { type: String },
    eventCount: { type: Number, default: 1 },
    pageViews: { type: Number, default: 1 },
    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);
visitorSessionSchema.index({ lastSeenAt: -1 });
export const VisitorSessionModel = mongoose.model('VisitorSession', visitorSessionSchema);
