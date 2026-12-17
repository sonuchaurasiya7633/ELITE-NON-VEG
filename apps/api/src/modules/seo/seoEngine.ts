import {
  BlogPostModel,
  CategoryModel,
  CmsPageModel,
  CmsSectionModel,
  FaqModel,
  ProductModel,
} from '../../database/models/index.js';
import { loadStorefrontCatalog, type StorefrontProduct } from '../catalog/storefrontCatalog.js';
import { categoryRoute } from '../catalog/websiteCategories.js';
import { BUILTIN_PAGE_SLUGS, isSectionUsed, loadSiteInfo, type SiteInfo } from '../cms/siteContent.js';
import { loadSeoSettings, type SeoSettings } from './seoSettings.js';
import {
  categoryTexts,
  cleanFaqs,
  countWords,
  liveFields,
  plain,
  productTexts,
  shorten,
  typedFields,
  withBrand,
  type RawSeo,
  type SeoFields,
} from './seoTexts.js';

export type SeoType = 'product' | 'category' | 'blog' | 'page';

/** A public page of the website with its search fields. */
export interface SeoItem {
  type: SeoType;
  id: string;
  name: string;
  path: string;
  updatedAt?: Date;
  custom: SeoFields;
  live: SeoFields;
  imageAlt: string;
  /** Length of the text customers read. Only counted for blog articles and the FAQ page. */
  words: number;
}

export interface SeoContext {
  seo: SeoSettings;
  site: SiteInfo;
  products: StorefrontProduct[];
}

/** Pages that only make sense for the customer who is looking at them. */
const PRIVATE_PAGES = new Set([
  'cart',
  'checkout',
  'orders',
  'track',
  'account',
  'wallet',
  'login',
  'signin',
  'signup',
  'register',
  'support',
  'tickets',
  'help',
  'service-unavailable',
  'offline',
]);

export async function loadSeoContext(): Promise<SeoContext> {
  const [seo, site, catalog] = await Promise.all([loadSeoSettings(), loadSiteInfo(), loadStorefrontCatalog()]);
  return { seo, site, products: catalog.products };
}

/** The products a shop page shows. Follows the filters of the website's shop page. */
export function productsForRoute(products: StorefrontProduct[], route: string): StorefrontProduct[] {
  return products.filter((p) => {
    if (route === 'all' || p.categorySlug === route || p.subcategorySlug === route) return true;
    if (route === 'seafood') return ['fish', 'prawns', 'crabs', 'seafood', 'freshwater'].includes(p.category);
    if (route === 'eggs') return /egg/i.test(p.name) || p.category === 'eggs';
    if (route === 'cold-cuts') return p.category === 'starters';
    if (route === 'boneless') {
      return /boneless|fillet|breast/i.test(`${p.name} ${p.desc}`) || p.cuts.some((c) => /boneless/i.test(c.label));
    }
    if (route === 'grocery') {
      return p.category.includes('grocery') || /masala|spice|ghee|oil|basmati|rice|paste|pantry/i.test(p.name);
    }
    return p.category === route;
  });
}

// ==================== ITEMS ====================
export function productItem(
  product: StorefrontProduct,
  doc: { seo?: RawSeo | null; primaryImage?: { alt?: string | null } | null; updatedAt?: Date } | null | undefined,
  seo: SeoSettings
): SeoItem {
  const custom = typedFields(doc?.seo);
  return {
    type: 'product',
    id: product.productId,
    name: product.name,
    path: `/product/${product.slug}`,
    updatedAt: doc?.updatedAt,
    custom,
    live: liveFields(custom, productTexts(product, seo)),
    imageAlt: doc?.primaryImage?.alt || '',
    words: 0,
  };
}

interface CategoryDoc {
  _id: unknown;
  name: string;
  slug: string;
  parentId?: unknown;
  description?: string;
  imageUrl?: string;
  imageAlt?: string;
  seo?: RawSeo | null;
  updatedAt?: Date;
}

export const categoryPath = (category: Pick<CategoryDoc, 'slug' | 'parentId'>) =>
  `/shop/${category.parentId ? category.slug : categoryRoute(category.slug)}`;

export function categoryItem(category: CategoryDoc, shown: StorefrontProduct[], seo: SeoSettings): SeoItem {
  const custom = typedFields(category.seo);
  const image = category.imageUrl || shown[0]?.img || '';
  return {
    type: 'category',
    id: String(category._id),
    name: category.name,
    path: categoryPath(category),
    updatedAt: category.updatedAt,
    custom,
    live: liveFields(custom, categoryTexts(category.name, category.description || '', shown, seo, image)),
    imageAlt: category.imageAlt || category.name,
    words: 0,
  };
}

interface BlogDoc {
  _id: unknown;
  title: string;
  slug: string;
  summary?: string;
  content: string;
  featuredImage?: string | null;
  imageAlt?: string;
  faqs?: RawSeo['faqs'];
  seo?: RawSeo | null;
  updatedAt?: Date;
}

export function blogItem(post: BlogDoc, seo: SeoSettings): SeoItem {
  const custom = { ...typedFields(post.seo), faqs: cleanFaqs(post.faqs) };
  const summary = plain(post.summary || post.content);
  return {
    type: 'blog',
    id: String(post._id),
    name: post.title,
    path: `/blog/${post.slug}`,
    updatedAt: post.updatedAt,
    custom,
    live: liveFields(custom, {
      title: withBrand(post.title, seo.brand),
      description: shorten(summary, 160),
      image: post.featuredImage || '',
      answer: shorten(summary, 320),
      faqs: [],
    }),
    imageAlt: post.imageAlt || '',
    words: countWords(post.content),
  };
}

interface PageDoc {
  _id: unknown;
  title: string;
  slug: string;
  routePath: string;
  content: string;
  seo?: RawSeo | null;
  updatedAt?: Date;
}
interface SectionDoc {
  title: string;
  subtitle: string;
  config?: unknown;
}

export function pageItem(page: PageDoc, sections: SectionDoc[], seo: SeoSettings): SeoItem {
  const typed = typedFields(page.seo);
  const custom = { ...typed, noindex: typed.noindex || PRIVATE_PAGES.has(page.slug) };
  const hero = sections[0];
  const isHome = page.slug === 'home';
  // The content of a built-in page is a note for the admin, not text for customers.
  const about = (BUILTIN_PAGE_SLUGS.has(page.slug) ? '' : plain(page.content)) || (isHome ? '' : plain(hero?.subtitle));
  return {
    type: 'page',
    id: String(page._id),
    name: page.title,
    path: page.routePath,
    updatedAt: page.updatedAt,
    custom,
    live: liveFields(custom, {
      title: withBrand(isHome ? `Fresh Meat & Seafood Online in ${seo.city}` : hero?.title || page.title, seo.brand),
      description: shorten(about.length >= 60 ? about : seo.defaultDescription, 160),
      image: (hero?.config as { imageUrl?: string } | undefined)?.imageUrl || seo.defaultImage,
      answer: about || (isHome ? seo.defaultDescription : ''),
      faqs: [],
    }),
    imageAlt: page.title,
    words: 0,
  };
}

/** Published, or scheduled for a time that has come. */
export const isLivePost = (post: { status: string; scheduledAt?: Date | null }) =>
  post.status === 'PUBLISHED' ||
  (post.status === 'SCHEDULED' && Boolean(post.scheduledAt && post.scheduledAt <= new Date()));

/** Every public page of the website. Used by the admin list, the score and the sitemap. */
export async function listSeoItems(context: SeoContext): Promise<SeoItem[]> {
  const { seo, products } = context;
  const [productDocs, categories, posts, pages, sections, faqs] = await Promise.all([
    ProductModel.find({ status: { $in: ['ACTIVE', 'OUT_OF_STOCK'] }, deletedAt: null })
      .select('seo primaryImage updatedAt')
      .lean(),
    CategoryModel.find({ isVisible: true }).sort({ parentId: 1, displayOrder: 1 }).lean(),
    BlogPostModel.find({ status: { $in: ['PUBLISHED', 'SCHEDULED'] } }).select('-revisions').sort({ publishedAt: -1 }).lean(),
    // "product" is the template of all product pages and has no address of its own.
    CmsPageModel.find({ isPublished: true, slug: { $nin: ['global', 'product'] } }).sort({ pageOrder: 1 }).lean(),
    CmsSectionModel.find({ status: 'PUBLISHED', isVisible: { $ne: false } })
      .select('key pageSlug title subtitle config')
      .sort({ displayOrder: 1 })
      .lean(),
    FaqModel.find({ isPublished: true }).select('question answer').lean(),
  ]);

  const docs = new Map(productDocs.map((doc) => [String(doc._id), doc]));
  const items = products.map((product) => productItem(product, docs.get(product.productId), seo));

  const usedPaths = new Set<string>();
  // Of two categories on one page, the one with the page's own name comes first (as in findCategoryByRoute).
  const ranked = [...categories].sort((a, b) => Number(categoryPath(b) === `/shop/${b.slug}`) - Number(categoryPath(a) === `/shop/${a.slug}`));
  for (const category of ranked) {
    const path = categoryPath(category);
    if (usedPaths.has(path)) continue; // Two admin categories can share one shop page
    usedPaths.add(path);
    const shown = productsForRoute(products, path.slice('/shop/'.length));
    // Search engines rate a shop page without products as poor quality.
    if (shown.length > 0) items.push(categoryItem(category, shown, seo));
  }

  items.push(...posts.filter(isLivePost).map((post) => blogItem(post, seo)));

  for (const page of pages) {
    const own = sections.filter((s) => (s.pageSlug || 'home') === page.slug && isSectionUsed(s.key));
    const item = pageItem(page, own, seo);
    if (page.slug === 'faq') item.live.faqs = [...item.live.faqs, ...cleanFaqs(faqs)];
    items.push(item);
  }
  return items;
}

// ==================== SCORE ====================
export interface SeoCheck {
  id: string;
  points: number;
  /** What to do about it. */
  fix: string;
}

function hasWords(text: string, phrase: string): boolean {
  const split = (value: string) => value.toLowerCase().split(/[^\p{L}\p{N}]+/u);
  const words = new Set(split(plain(text)));
  return split(phrase)
    .filter((word) => word.length > 2)
    .every((word) => words.has(word));
}

/** A score out of 100 for every page, with what is still missing. */
export function scoreItems(items: SeoItem[]) {
  const titles = new Map<string, number>();
  for (const { live } of items) titles.set(live.title.toLowerCase(), (titles.get(live.title.toLowerCase()) || 0) + 1);

  return items.map((item) => {
    const { live } = item;
    const title = live.title.length;
    const description = live.description.length;
    const hasKeyword = Boolean(live.keyword);
    const checks: Array<SeoCheck & { ok: boolean }> = [
      { id: 'title', points: 15, ok: title >= 25 && title <= 65, fix: `Make the title 25 to 65 letters long (now ${title})` },
      { id: 'unique', points: 5, ok: titles.get(live.title.toLowerCase()) === 1, fix: 'Another page has the same title. Make this one different' },
      { id: 'description', points: 15, ok: description >= 70 && description <= 165, fix: `Make the description 70 to 165 letters long (now ${description})` },
      { id: 'keyword', points: 15, ok: hasKeyword, fix: 'Add the words customers type in Google for this page' },
      { id: 'keyword_title', points: 10, ok: hasKeyword && hasWords(live.title, live.keyword), fix: 'Use the search words in the title' },
      { id: 'keyword_text', points: 5, ok: hasKeyword && hasWords(`${live.description} ${live.answer}`, live.keyword), fix: 'Use the search words in the description or the quick answer' },
      { id: 'photo', points: 10, ok: Boolean(live.image), fix: 'Add a photo' },
      { id: 'photo_text', points: 5, ok: Boolean(item.imageAlt), fix: 'Describe the photo in a few words' },
      { id: 'answer', points: 10, ok: countWords(live.answer) >= 15, fix: 'Write a quick answer of at least 15 words for AI search' },
      item.type === 'blog'
        ? { id: 'length', points: 10, ok: item.words >= 300, fix: `Write at least 300 words (now ${item.words})` }
        : { id: 'faqs', points: 10, ok: live.faqs.length >= 2, fix: 'Add at least 2 questions with answers' },
    ];
    return {
      ...item,
      score: checks.reduce((sum, check) => sum + (check.ok ? check.points : 0), 0),
      todo: checks.filter((check) => !check.ok).map(({ ok: _ok, ...check }) => check),
    };
  });
}
