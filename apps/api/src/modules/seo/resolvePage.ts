import {
  BlogPostModel,
  CategoryModel,
  CmsPageModel,
  CmsSectionModel,
  FaqModel,
  ProductModel,
  ReviewModel,
} from '../../database/models/index.js';
import type { StorefrontProduct } from '../catalog/storefrontCatalog.js';
import { COLLECTION_ROUTES, findCategoryByRoute } from '../catalog/websiteCategories.js';
import { BUILTIN_PAGE_SLUGS, isInSchedule, isSectionUsed, presentSection } from '../cms/siteContent.js';
import { CMS_USER_PAGES } from '../../database/seedCmsPages.js';
import { cleanPath, findRedirect } from './redirects.js';
import {
  blogItem,
  categoryItem,
  categoryPath,
  isLivePost,
  loadSeoContext,
  pageItem,
  productItem,
  productsForRoute,
  type SeoContext,
  type SeoItem,
} from './seoEngine.js';
import { absolute, cleanFaqs, joinNames, plain, shorten, websiteUrl, withBrand, type Faq } from './seoTexts.js';

/**
 * Everything search engines and AI assistants read about one address of the website: title, description, structured
 * data and the main text. The website puts it into the first HTML, because many of them do not run JavaScript.
 */
export interface ResolvedPage {
  status: 'ok' | 'redirect' | 'not_found';
  redirectTo?: string;
  permanent?: boolean;
  path: string;
  title: string;
  description: string;
  canonical: string;
  image: string;
  noindex: boolean;
  kind: string;
  heading: string;
  answer: string;
  faqs: Faq[];
  breadcrumbs: Crumb[];
  paragraphs: string[];
  sections: Array<{ title: string; body: string }>;
  links: Array<{ label: string; path: string; note?: string }>;
  jsonLd: Record<string, unknown> | null;
  verification: { google: string; bing: string };
}
interface Crumb {
  name: string;
  path: string;
}
type Schema = Record<string, unknown>;

/** Second addresses of pages, all shown under one main address. */
const PAGE_ALIASES: Record<string, string> = {
  '/track': '/orders',
  '/wallet': '/offers',
  '/contact-us': '/contact',
  '/signin': '/login',
  '/signup': '/login',
  '/register': '/login',
  '/b2b': '/bulk-orders',
  '/tickets': '/support',
  '/help': '/support',
  '/delivery-team': '/careers',
  '/guides': '/blog',
};

const businessId = () => `${websiteUrl()}/#business`;

function businessSchema({ site, seo }: SeoContext): Schema {
  const postalCode = site.address.match(/\b\d{6}\b/)?.[0];
  return {
    '@type': 'GroceryStore',
    '@id': businessId(),
    name: site.name,
    url: `${websiteUrl()}/`,
    image: absolute(seo.defaultImage || '/assets/images/elite-logo.png'),
    logo: absolute('/assets/images/elite-logo.png'),
    telephone: site.phone || undefined,
    email: site.email || undefined,
    address: site.address
      ? { '@type': 'PostalAddress', streetAddress: site.address, addressLocality: seo.city, addressCountry: 'IN', postalCode }
      : undefined,
    areaServed: { '@type': 'City', name: seo.city },
    sameAs: [site.facebook, site.instagram, site.x, site.youtube].filter((link) => /^https?:/i.test(link)),
  };
}

const listSchema = (name: string, products: StorefrontProduct[]): Schema => ({
  '@type': 'ItemList',
  name,
  numberOfItems: products.length,
  itemListElement: products.slice(0, 30).map((product, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: product.name,
    url: absolute(`/product/${product.slug}`),
  })),
});

const breadcrumbSchema = (crumbs: Crumb[]): Schema => ({
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Home', path: '/' }, ...crumbs].map((crumb, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: crumb.name,
    item: absolute(crumb.path),
  })),
});

const faqSchema = (faqs: Faq[]): Schema => ({
  '@type': 'FAQPage',
  mainEntity: faqs.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: { '@type': 'Answer', text: faq.answer },
  })),
});

/** Only approved reviews of real customers count. Search engines punish ratings that no customer gave. */
async function ratingSchema(productId: string): Promise<Schema | undefined> {
  const reviews = await ReviewModel.find({ productId, status: 'APPROVED', isDemoData: { $ne: true } }).select('rating').lean();
  if (reviews.length === 0) return undefined;
  const average = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
  return { '@type': 'AggregateRating', ratingValue: Math.round(average * 10) / 10, reviewCount: reviews.length };
}

const productLinks = (products: StorefrontProduct[]) =>
  products.map((p) => ({
    label: p.name,
    path: `/product/${p.slug}`,
    note: `${p.unit}, ₹${p.price}${p.inStock ? '' : ' (out of stock)'}`,
  }));

type PageParts = Partial<Pick<ResolvedPage, 'heading' | 'faqs' | 'breadcrumbs' | 'paragraphs' | 'sections' | 'links'>> & {
  schema?: Array<Schema>;
};

export async function resolvePage(rawPath: string): Promise<ResolvedPage> {
  const path = cleanPath(rawPath);
  const context = await loadSeoContext();
  const { seo } = context;

  const notFound: ResolvedPage = {
    status: 'not_found',
    path,
    title: withBrand('Page not found', seo.brand),
    description: seo.defaultDescription,
    canonical: '',
    image: absolute(seo.defaultImage),
    noindex: true,
    kind: 'none',
    heading: 'Page not found',
    answer: '',
    faqs: [],
    breadcrumbs: [],
    paragraphs: [],
    sections: [],
    links: [],
    jsonLd: null,
    verification: { google: seo.googleVerification, bing: seo.bingVerification },
  };

  const rule = await findRedirect(path);
  if (rule) return { ...notFound, status: 'redirect', redirectTo: rule.toPath, permanent: rule.statusCode !== 302 };

  const found = await findPage(path, context);
  if (!found) return notFound;

  const { item, parts } = found;
  const { schema = [], ...visible } = parts;
  const faqs = visible.faqs || item.live.faqs;
  const breadcrumbs = visible.breadcrumbs || [];
  const graph = [
    ...schema,
    ...(breadcrumbs.length > 0 ? [breadcrumbSchema(breadcrumbs)] : []),
    ...(faqs.length > 0 ? [faqSchema(faqs)] : []),
  ];
  return {
    ...notFound,
    status: 'ok',
    title: item.live.title,
    description: item.live.description,
    canonical: absolute(item.path),
    image: absolute(item.live.image || seo.defaultImage),
    noindex: item.live.noindex || !seo.allowIndexing,
    kind: item.type,
    heading: item.name,
    answer: item.live.answer,
    ...visible,
    faqs,
    jsonLd: graph.length > 0 ? { '@context': 'https://schema.org', '@graph': graph } : null,
  };
}

async function findPage(path: string, context: SeoContext): Promise<{ item: SeoItem; parts: PageParts } | null> {
  if (path.startsWith('/product/')) return findProduct(path.slice('/product/'.length), context);
  if (path.startsWith('/shop/')) return findShopPage(path.slice('/shop/'.length), context);
  if (path.startsWith('/blog/')) return findArticle(path.slice('/blog/'.length), context);
  return findWebsitePage(PAGE_ALIASES[path] || path, context);
}

async function findProduct(id: string, { seo, products }: SeoContext) {
  // Older links use the product's first website id ("p1") instead of its name.
  const product = products.find((p) => p.slug === id || p.id.toLowerCase() === id || p.productId === id);
  if (!product) return null;
  const [doc, category, aggregateRating] = await Promise.all([
    ProductModel.findById(product.productId).select('seo primaryImage updatedAt').lean(),
    CategoryModel.findOne({ slug: product.categorySlug }).select('name slug parentId').lean(),
    ratingSchema(product.productId),
  ]);
  const item = productItem(product, doc, seo);
  const prices = product.packs.map((pack) => pack.price);
  const description = product.description || product.desc;
  const similar = products.filter((p) => p.category === product.category && p.slug !== product.slug);
  return {
    item,
    parts: {
      breadcrumbs: [
        { name: 'Shop', path: '/shop' },
        ...(category ? [{ name: category.name, path: categoryPath(category) }] : []),
        { name: product.name, path: item.path },
      ],
      paragraphs: description ? [plain(description)] : [],
      sections: [
        { title: 'Packs and prices', body: product.packs.map((pack) => `${pack.label}: ₹${pack.price}`).join('; ') },
        ...(product.cuts.length > 0 ? [{ title: 'Cutting styles', body: joinNames(product.cuts.map((cut) => cut.label)) }] : []),
      ],
      links: productLinks(similar.slice(0, 8)),
      schema: [
        {
          '@type': 'Product',
          name: product.name,
          description: plain(description) || item.live.description,
          sku: product.sku,
          image: [product.img, ...product.gallery].filter(Boolean).map(absolute),
          brand: { '@type': 'Brand', name: seo.brand },
          category: category?.name,
          offers: {
            '@type': 'AggregateOffer',
            priceCurrency: 'INR',
            lowPrice: Math.min(...prices),
            highPrice: Math.max(...prices),
            offerCount: prices.length,
            availability: `https://schema.org/${product.inStock ? 'InStock' : 'OutOfStock'}`,
            url: absolute(item.path),
          },
          aggregateRating,
        },
      ],
    },
  };
}

async function findShopPage(route: string, { seo, products }: SeoContext) {
  const category = await findCategoryByRoute(route);
  if (!category && !COLLECTION_ROUTES[route]) return null;
  const shown = productsForRoute(products, route);
  const item = categoryItem(category || { _id: route, name: COLLECTION_ROUTES[route], slug: route, parentId: 'none' }, shown, seo);
  if (shown.length === 0) item.live.noindex = true;
  return {
    item,
    parts: {
      breadcrumbs: [
        { name: 'Shop', path: '/shop' },
        { name: item.name, path: item.path },
      ],
      paragraphs: category?.description ? [plain(category.description)] : [],
      links: productLinks(shown.slice(0, 60)),
      schema: shown.length > 0 ? [listSchema(item.name, shown)] : [],
    },
  };
}

async function findArticle(slug: string, { seo, products }: SeoContext) {
  const post = await BlogPostModel.findOne({ slug }).select('-revisions').lean();
  if (!post || !isLivePost(post)) return null;
  const item = blogItem(post, seo);
  const related = new Set(post.relatedProductIds.map(String));
  return {
    item,
    parts: {
      breadcrumbs: [
        { name: 'Blog', path: '/blog' },
        { name: post.title, path: item.path },
      ],
      paragraphs: post.content.split(/\n+/).map(plain).filter(Boolean),
      links: productLinks(products.filter((p) => related.has(p.productId))),
      schema: [
        {
          '@type': 'BlogPosting',
          headline: shorten(post.title, 110),
          description: item.live.description,
          image: item.live.image ? [absolute(item.live.image)] : undefined,
          datePublished: post.publishedAt || post.scheduledAt || post.createdAt,
          dateModified: post.updatedAt,
          author: { '@type': 'Person', name: post.authorName },
          publisher: { '@type': 'Organization', name: seo.brand, url: `${websiteUrl()}/` },
          mainEntityOfPage: absolute(item.path),
        },
      ],
    },
  };
}

/** Pages of the website that are not in the page list of the admin panel. */
const FIXED_PAGES: Record<string, { title: string; noindex: boolean }> = {
  '/sitemap': { title: 'Sitemap', noindex: false },
  '/service-unavailable': { title: 'Service unavailable', noindex: true },
};

async function findWebsitePage(routePath: string, context: SeoContext): Promise<{ item: SeoItem; parts: PageParts } | null> {
  const { seo, products } = context;
  const fixed = FIXED_PAGES[routePath];
  if (fixed) {
    const item = pageItem({ _id: routePath, title: fixed.title, slug: routePath, routePath, content: '' }, [], seo);
    item.live.noindex = fixed.noindex;
    return { item, parts: {} };
  }

  const isHome = routePath === '/';
  // Built-in pages always exist, also when the database has no record of them.
  const builtIn = CMS_USER_PAGES.find((p) => (isHome ? p.slug === 'home' : p.routePath === routePath && !['global', 'product'].includes(p.slug)));
  const saved = await CmsPageModel.findOne(builtIn ? { slug: builtIn.slug } : { routePath, isPublished: true }).lean();
  const page = saved || (builtIn ? { ...builtIn, _id: builtIn.slug } : null);
  if (!page) return null;

  const now = new Date();
  const sections = (await CmsSectionModel.find({ pageSlug: page.slug, status: 'PUBLISHED' }).select('-revisions').sort({ displayOrder: 1 }).lean())
    .filter((section) => section.isVisible !== false && isSectionUsed(section.key) && isInSchedule(section, now))
    .map(presentSection);
  const item = pageItem(page, sections, seo);
  const parts: PageParts = {
    breadcrumbs: isHome ? [] : [{ name: page.title, path: page.routePath }],
    paragraphs: BUILTIN_PAGE_SLUGS.has(page.slug) ? [] : page.content.split(/\n+/).map(plain).filter(Boolean),
    sections: sections
      .flatMap((section) => {
        const items = (section.config as { items?: Array<Record<string, string>> }).items || [];
        return [
          { title: section.title, body: section.subtitle },
          ...items.map((entry) => ({ title: entry.title || '', body: entry.body || entry.subtitle || entry.desc || '' })),
        ];
      })
      .filter((entry) => entry.title || entry.body),
  };

  if (isHome) {
    const categories = await CategoryModel.find({ isVisible: true, parentId: null }).sort({ displayOrder: 1 }).lean();
    parts.heading = `Fresh Meat & Seafood Online in ${seo.city}`;
    parts.links = [
      ...categories.map((c) => ({ label: c.name, path: categoryPath(c), note: c.description || undefined })),
      ...productLinks(products.slice(0, 24)),
    ];
    parts.schema = [
      businessSchema(context),
      { '@type': 'WebSite', name: context.site.name, url: `${websiteUrl()}/`, publisher: { '@id': businessId() } },
    ];
  } else if (page.slug === 'shop') {
    parts.links = productLinks(products.slice(0, 100));
    parts.schema = products.length > 0 ? [listSchema(page.title, products)] : [];
  } else if (page.slug === 'blog') {
    const posts = await BlogPostModel.find({ status: { $in: ['PUBLISHED', 'SCHEDULED'] } })
      .select('title slug summary status scheduledAt')
      .sort({ publishedAt: -1 })
      .limit(50)
      .lean();
    parts.links = posts.filter(isLivePost).map((post) => ({ label: post.title, path: `/blog/${post.slug}`, note: post.summary || undefined }));
  } else if (page.slug === 'faq') {
    const faqs = await FaqModel.find({ isPublished: true }).sort({ displayOrder: 1, createdAt: 1 }).lean();
    parts.faqs = [...cleanFaqs(faqs), ...item.live.faqs];
  } else if (page.slug === 'contact' || page.slug === 'about') {
    parts.schema = [businessSchema(context)];
  }
  return { item, parts };
}
