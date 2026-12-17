import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { BlogPostModel, CategoryModel, CmsPageModel, ProductModel, RedirectRuleModel } from '../../database/models/index.js';
import { recordAudit } from '../../middlewares/audit.js';
import { requireAuth, requirePermission } from '../../middlewares/auth.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import { validateBody } from '../../middlewares/validate.js';
import { contentIdeas, simpleKeyword, suggestTexts, writeDraft } from './contentIdeas.js';
import { checkRedirect } from './redirects.js';
import { resolvePage } from './resolvePage.js';
import { listSeoItems, loadSeoContext, scoreItems, type SeoType } from './seoEngine.js';
import { loadSeoSettings, saveSeoSettings, seoSettingsSchema } from './seoSettings.js';
import { absolute, websiteUrl } from './seoTexts.js';

export const seoRouter = Router();
const canView = [requireAuth, requirePermission('seo:view', 'seo:manage')];
const canEdit = [requireAuth, requirePermission('seo:manage')];

// ==================== READ BY THE WEBSITE, SEARCH ENGINES AND AI ====================
seoRouter.get(
  '/page',
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await resolvePage(String(req.query.path || '/')) });
  })
);

const escapeXml = (text: string) =>
  text.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

seoRouter.get(
  '/sitemap.xml',
  asyncHandler(async (_req, res) => {
    const items = (await listSeoItems(await loadSeoContext())).filter((item) => !item.live.noindex);
    const urls = items.map((item) => {
      const changed = item.updatedAt ? `<lastmod>${item.updatedAt.toISOString().slice(0, 10)}</lastmod>` : '';
      const priority =
        item.path === '/'
          ? '1.0'
          : item.type === 'category'
            ? '0.9'
            : item.type === 'product'
              ? '0.8'
              : item.type === 'blog'
                ? '0.7'
                : '0.6';
      const changefreq = item.path === '/' || item.type === 'category' || item.type === 'product' ? 'daily' : 'weekly';
      return `  <url><loc>${escapeXml(encodeURI(absolute(item.path)))}</loc>${changed}<changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
    });
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
    );
  })
);

const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'CCBot'];

seoRouter.get(
  '/robots.txt',
  asyncHandler(async (_req, res) => {
    const settings = await loadSeoSettings();
    const lines = !settings.allowIndexing
      ? ['User-agent: *', 'Disallow: /']
      : [
          ...(settings.allowAiBots ? [] : [...AI_BOTS.map((bot) => `User-agent: ${bot}`), 'Disallow: /', '']),
          'User-agent: *',
          'Allow: /',
          ...[
            '/cart',
            '/checkout',
            '/account',
            '/orders',
            '/track',
            '/wallet',
            '/login',
            '/signin',
            '/signup',
            '/register',
            '/support',
            '/tickets',
            '/service-unavailable',
            '/offline',
            '/api/',
          ].map((path) => `Disallow: ${path}`),
          '',
          `Sitemap: ${websiteUrl()}/sitemap.xml`,
        ];
    res.type('text/plain').send(`${lines.join('\n')}\n`);
  })
);

/** A short guide to the website for AI assistants (llmstxt.org). */
seoRouter.get(
  '/llms.txt',
  asyncHandler(async (_req, res) => {
    const context = await loadSeoContext();
    const { seo, site } = context;
    if (!seo.allowIndexing || !seo.allowAiBots) {
      res.type('text/plain').send(`# ${site.name}\n`);
      return;
    }
    const items = (await listSeoItems(context)).filter((item) => !item.live.noindex);
    const group = (title: string, type: SeoType) => {
      const lines = items.filter((item) => item.type === type).map((item) => `- [${item.name}](${absolute(item.path)}): ${item.live.description}`);
      return lines.length > 0 ? `\n## ${title}\n\n${lines.join('\n')}\n` : '';
    };
    const contact = [site.phone && `Phone: ${site.phone}`, site.email && `Email: ${site.email}`, site.address && `Address: ${site.address}`, site.hours && `Hours: ${site.hours}`];
    res
      .type('text/plain')
      .send(
        `# ${site.name}\n\n> ${seo.defaultDescription}\n\n${contact.filter(Boolean).join('\n')}\n` +
          group('Categories', 'category') + group('Products', 'product') + group('Guides', 'blog') + group('Pages', 'page')
      );
  })
);

// ==================== ADMIN: OVERVIEW & PAGES ====================
const isLocal = () => /localhost|127\.0\.0\.1/.test(env.storefrontUrl);

seoRouter.get(
  '/overview',
  ...canView,
  asyncHandler(async (_req, res) => {
    const context = await loadSeoContext();
    const items = scoreItems((await listSeoItems(context)).filter((item) => !item.live.noindex));
    const { seo, site } = context;
    const byType = (['product', 'category', 'page', 'blog'] as const).map((type) => {
      const own = items.filter((item) => item.type === type);
      return { type, count: own.length, score: own.length ? Math.round(own.reduce((sum, item) => sum + item.score, 0) / own.length) : 0 };
    });

    // The same problem on many pages is one task for the admin.
    const tasks = new Map<string, { id: string; fix: string; pages: number; points: number }>();
    for (const item of items) {
      for (const check of item.todo) {
        const task = tasks.get(check.id) || { id: check.id, fix: check.fix.replace(/ \(now \d+\)/, ''), pages: 0, points: 0 };
        task.pages += 1;
        task.points += check.points;
        tasks.set(check.id, task);
      }
    }

    const setup = [
      { id: 'indexing', ok: seo.allowIndexing, text: 'Google is allowed to show the website', fix: 'Turn on "Show the website in Google" in Settings' },
      { id: 'domain', ok: !isLocal(), text: 'The website has its real address', fix: 'STOREFRONT_URL is still localhost. Set your real domain in .env when you deploy' },
      { id: 'google', ok: Boolean(seo.googleVerification), text: 'Google Search Console is connected', fix: 'Paste the Google verification code in Settings' },
      { id: 'contact', ok: Boolean(site.phone && site.address && site.email), text: 'Phone, email and address are filled in', fix: 'Complete Business Details in Website CMS' },
      { id: 'social', ok: Boolean(site.facebook || site.instagram || site.youtube || site.x), text: 'A social media page is linked', fix: 'Add your Instagram or Facebook link in Business Details' },
      { id: 'faq', ok: (items.find((item) => item.path === '/faq')?.live.faqs.length || 0) >= 5, text: 'The FAQ page has at least 5 questions', fix: 'Add questions in the AI Answers tab' },
      { id: 'blog', ok: items.filter((item) => item.type === 'blog').length >= 3, text: 'At least 3 blog articles are published', fix: 'Write articles from the Content tab' },
    ];
    res.json({
      success: true,
      data: {
        score: items.length ? Math.round(items.reduce((sum, item) => sum + item.score, 0) / items.length) : 0,
        pages: items.length,
        byType,
        setup,
        tasks: [...tasks.values()].sort((a, b) => b.points - a.points).slice(0, 8),
        links: { sitemap: `${websiteUrl()}/sitemap.xml`, robots: `${websiteUrl()}/robots.txt`, llms: `${websiteUrl()}/llms.txt` },
      },
    });
  })
);

seoRouter.get(
  '/items',
  ...canView,
  asyncHandler(async (_req, res) => {
    const items = scoreItems(await listSeoItems(await loadSeoContext()));
    res.json({ success: true, data: items, meta: { website: websiteUrl() } });
  })
);

const faqList = z
  .array(z.object({ question: z.string().trim().min(5, 'Enter the question').max(300), answer: z.string().trim().min(5, 'Enter the answer').max(2000) }))
  .max(15);
const itemSchema = z.object({
  title: z.string().trim().max(120).default(''),
  description: z.string().trim().max(320).default(''),
  keyword: z.string().trim().max(100).default(''),
  answer: z.string().trim().max(1200).default(''),
  faqs: faqList.default([]),
  image: z.string().trim().max(500).default(''),
  noindex: z.boolean().default(false),
  imageAlt: z.string().trim().max(200).optional(),
});

/** Where each kind of page keeps its search fields. */
const MODELS = { product: ProductModel, category: CategoryModel, blog: BlogPostModel, page: CmsPageModel } as const;

seoRouter.put(
  '/items/:type/:id',
  ...canEdit,
  validateBody(itemSchema),
  asyncHandler(async (req, res) => {
    const type = String(req.params.type) as SeoType;
    const model = MODELS[type];
    if (!model || !/^[0-9a-f]{24}$/i.test(String(req.params.id))) throw new AppError('Page not found', 404);
    const { title, description, keyword, answer, faqs, image, noindex, imageAlt } = req.body as z.infer<typeof itemSchema>;
    const set: Record<string, unknown> = {
      'seo.title': title,
      'seo.description': description,
      'seo.primaryKeyword': keyword,
      'seo.answer': answer,
      'seo.ogImage': image,
      'seo.robots': noindex ? 'noindex,follow' : 'index,follow',
      [type === 'blog' ? 'faqs' : 'seo.faqs']: faqs,
    };
    if (imageAlt !== undefined && type === 'product') set['primaryImage.alt'] = imageAlt;
    if (imageAlt !== undefined && (type === 'category' || type === 'blog')) set.imageAlt = imageAlt;
    const result = await (model as typeof ProductModel).updateOne({ _id: req.params.id }, { $set: set });
    if (result.matchedCount === 0) throw new AppError('Page not found', 404);
    await recordAudit({ req, action: 'SEO_UPDATE', module: 'seo', entityId: String(req.params.id), updatedValue: { type, title, keyword } });
    res.json({ success: true, message: 'Saved' });
  })
);

async function findItem(type: string, id: string) {
  const context = await loadSeoContext();
  const item = (await listSeoItems(context)).find((entry) => entry.type === type && entry.id === id);
  if (!item) throw new AppError('Page not found', 404);
  return { item, context };
}

seoRouter.post(
  '/items/:type/:id/suggest',
  ...canEdit,
  asyncHandler(async (req, res) => {
    const { item, context } = await findItem(String(req.params.type), String(req.params.id));
    res.json({ success: true, data: await suggestTexts(item, context, req.user!.id) });
  })
);

/** Fills in search words and photo descriptions where they are missing. Never changes what an admin typed. */
seoRouter.post(
  '/fill-missing',
  ...canEdit,
  asyncHandler(async (req, res) => {
    const context = await loadSeoContext();
    const items = (await listSeoItems(context)).filter((item) => !item.live.noindex && /^[0-9a-f]{24}$/i.test(item.id));
    let changed = 0;
    for (const item of items) {
      const set: Record<string, string> = {};
      if (!item.custom.keyword && item.type !== 'page') set['seo.primaryKeyword'] = simpleKeyword(item, context.seo.city);
      if (!item.imageAlt && item.type === 'product') set['primaryImage.alt'] = item.name;
      if (!item.imageAlt && item.type === 'blog') set.imageAlt = item.name;
      if (Object.keys(set).length === 0) continue;
      await (MODELS[item.type] as typeof ProductModel).updateOne({ _id: item.id }, { $set: set });
      changed += 1;
    }
    await recordAudit({ req, action: 'SEO_FILL_MISSING', module: 'seo', updatedValue: { pages: changed } });
    res.json({ success: true, data: { changed } });
  })
);

// ==================== ADMIN: CONTENT IDEAS ====================
seoRouter.get(
  '/ideas',
  ...canView,
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await contentIdeas(await loadSeoContext()), meta: { hasAi: Boolean(env.openaiApiKey) } });
  })
);

const topicSchema = z.object({
  title: z.string().trim().min(8, 'Enter the title').max(160),
  keyword: z.string().trim().max(100).default(''),
  category: z.string().trim().max(80).default('Guides'),
  headings: z.array(z.string().trim().max(160)).max(10).default([]),
  productIds: z.array(z.string()).max(10).default([]),
});

seoRouter.post(
  '/ideas/draft',
  requireAuth,
  requirePermission('blogs:manage'),
  validateBody(topicSchema),
  asyncHandler(async (req, res) => {
    const topic = req.body as z.infer<typeof topicSchema>;
    if (topic.headings.length === 0) topic.headings = ['The short answer', 'What to look for', 'Tips for your kitchen'];
    const { post, isAi } = await writeDraft(topic, await loadSeoContext(), req.user!.id);
    const base = topic.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'article';
    const slug = (await BlogPostModel.exists({ slug: base })) ? `${base}-${Date.now().toString(36)}` : base;
    const created = await BlogPostModel.create({ ...post, slug, isAiGenerated: isAi, status: isAi ? 'PENDING_APPROVAL' : 'DRAFT' });
    await recordAudit({ req, action: 'BLOG_DRAFT', module: 'blogs', entityId: String(created._id), updatedValue: created.title });
    res.status(201).json({ success: true, data: created, meta: { isAi } });
  })
);

// ==================== ADMIN: SETTINGS & REDIRECTS ====================
seoRouter.get(
  '/settings',
  ...canView,
  asyncHandler(async (_req, res) => {
    const [settings, redirects] = await Promise.all([loadSeoSettings(), RedirectRuleModel.find().sort({ createdAt: -1 }).lean()]);
    res.json({ success: true, data: { settings, redirects } });
  })
);

seoRouter.put(
  '/settings',
  ...canEdit,
  validateBody(seoSettingsSchema),
  asyncHandler(async (req, res) => {
    const saved = await saveSeoSettings(req.body, req.user!.id);
    await recordAudit({ req, action: 'SEO_SETTINGS_UPDATE', module: 'seo', updatedValue: saved });
    res.json({ success: true, data: saved });
  })
);

seoRouter.post(
  '/redirects',
  ...canEdit,
  asyncHandler(async (req, res) => {
    const rule = await checkRedirect(req.body || {});
    const saved = await RedirectRuleModel.findOneAndUpdate({ fromPath: rule.fromPath }, rule, { upsert: true, new: true });
    await recordAudit({ req, action: 'REDIRECT_SAVE', module: 'seo', entityId: String(saved._id), updatedValue: rule });
    res.status(201).json({ success: true, data: saved });
  })
);

seoRouter.delete(
  '/redirects/:id',
  ...canEdit,
  asyncHandler(async (req, res) => {
    const rule = await RedirectRuleModel.findByIdAndDelete(req.params.id).lean();
    await recordAudit({ req, action: 'REDIRECT_DELETE', module: 'seo', entityId: String(req.params.id), previousValue: rule?.fromPath });
    res.json({ success: true, message: 'Redirect deleted' });
  })
);
