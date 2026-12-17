import { z } from 'zod';
import { BlogPostModel, CategoryModel } from '../../database/models/index.js';
import { askOpenAi } from '../ai/openai.js';
import type { StorefrontProduct } from '../catalog/storefrontCatalog.js';
import { categoryPath, productsForRoute, type SeoContext, type SeoItem } from './seoEngine.js';
import { joinNames, plain } from './seoTexts.js';

/** Blog topics made from the shop's own categories and products, and first drafts for them. */

export interface ContentIdea {
  id: string;
  title: string;
  keyword: string;
  category: string;
  reason: string;
  headings: string[];
  productIds: string[];
}

/** Stands in an outline where the admin has to write. An article that still has it cannot be published. */
export const TO_WRITE = 'Write 3 to 5 sentences here.';

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const CATEGORY_TOPICS = [
  {
    title: (name: string, city: string) => `How to Buy Fresh ${name} Online in ${city}: A Simple Checklist`,
    keyword: (name: string, city: string) => `fresh ${name} online ${city}`,
    reason: 'People search this just before they order',
    headings: (name: string) => [`Signs of fresh ${name}`, 'Which pack size should you order?', 'Which cut should you choose?', 'What to check when it arrives'],
  },
  {
    title: (name: string) => `How to Store ${name} at Home and Keep It Fresh`,
    keyword: (name: string) => `how to store ${name}`,
    reason: 'A common question that AI search likes to answer',
    headings: (name: string) => ['Right after delivery', `Storing ${name} in the fridge`, `Freezing ${name}`, 'How to thaw it safely', 'When to throw it away'],
  },
  {
    title: (name: string) => `Which Cut of ${name} Is Best for Biryani, Curry and Fry?`,
    keyword: (name: string) => `best ${name} cut for biryani`,
    reason: 'Helps customers choose, and links to your products',
    headings: () => ['Best cut for biryani', 'Best cut for curry', 'Best cut for frying and grilling', 'How to choose your cut on our website'],
  },
];
/** Topics about cuts make no sense for these. */
const NO_CUTS = /egg|pickle|grocery|combo|starter|ready|cooked/i;

export async function contentIdeas({ seo, products }: SeoContext): Promise<ContentIdea[]> {
  const [categories, posts] = await Promise.all([
    CategoryModel.find({ isVisible: true, parentId: null }).sort({ displayOrder: 1 }).lean(),
    BlogPostModel.find({ status: { $ne: 'ARCHIVED' } }).select('title').lean(),
  ]);
  const written = new Set(posts.map((post) => slug(post.title)));
  const perCategory = categories.map((category) => {
    const shown = productsForRoute(products, categoryPath(category).slice('/shop/'.length));
    if (shown.length === 0) return [];
    return CATEGORY_TOPICS.filter((_, i) => i !== 2 || !NO_CUTS.test(`${category.name} ${category.slug}`)).map((topic) => {
      const title = topic.title(category.name, seo.city);
      return {
        id: slug(title),
        title,
        keyword: topic.keyword(category.name.toLowerCase(), seo.city.toLowerCase()),
        category: category.name,
        reason: topic.reason,
        headings: topic.headings(category.name.toLowerCase()),
        productIds: shown.slice(0, 4).map((p) => p.productId),
      };
    });
  });
  // One topic of every category first, then the second ones
  const ideas = CATEGORY_TOPICS.flatMap((_, i) => perCategory.flatMap((list) => list[i] || []));
  return ideas.filter((idea) => !written.has(idea.id)).slice(0, 24);
}

const draftAnswer = z.object({
  summary: z.string(),
  content: z.string(),
  metaDescription: z.string(),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
});
const DRAFT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'content', 'metaDescription', 'faqs'],
  properties: {
    summary: { type: 'string', description: 'The direct answer to the title in 40 to 60 words' },
    content: { type: 'string', description: 'Article of 600 to 800 words. ## for headings, - for lists, blank line between paragraphs' },
    metaDescription: { type: 'string', description: '120 to 155 characters' },
    faqs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['question', 'answer'],
        properties: { question: { type: 'string' }, answer: { type: 'string' } },
      },
    },
  },
};

const productFacts = (products: StorefrontProduct[]) =>
  products
    .map((p) => `- ${p.name}: ${plain(p.desc)} Packs: ${p.packs.map((k) => `${k.label} ₹${k.price}`).join(', ')}. Cuts: ${p.cuts.map((c) => c.label).join(', ') || 'none'}.`)
    .join('\n');

/** A first draft for the admin to check and finish. It is never published by itself. */
export async function writeDraft(
  topic: { title: string; keyword: string; category: string; headings: string[]; productIds: string[] },
  { seo, products }: SeoContext,
  userId: string
) {
  const related = products.filter((p) => topic.productIds.includes(p.productId));
  const answer = await askOpenAi({
    feature: 'CONTENT_WRITER',
    userId,
    maxTokens: 2500,
    schema: DRAFT_SCHEMA,
    messages: [
      {
        role: 'system',
        content: [
          `You write helpful blog articles for ${seo.brand}, an online meat and seafood shop in ${seo.city}, India.`,
          'Use simple English and short sentences. Start with the direct answer.',
          'Use only the shop facts you are given. Never invent prices, certificates, awards, reviews, delivery times or health claims.',
          'For storage and cooking safety give only widely accepted food safety advice.',
        ].join(' '),
      },
      {
        role: 'user',
        content: `Title: ${topic.title}\nMain search words: ${topic.keyword}\nHeadings: ${topic.headings.join(' | ')}\nShop products:\n${productFacts(related)}\nWrite 3 short questions with answers too.`,
      },
    ],
  });

  let written: z.infer<typeof draftAnswer> | null = null;
  try {
    written = answer ? draftAnswer.parse(JSON.parse(answer)) : null;
  } catch {
    // The answer was cut off: use the outline below
  }
  const names = related.map((p) => p.name);
  return {
    isAi: Boolean(written),
    post: {
      title: topic.title,
      category: topic.category,
      summary: written?.summary || '',
      content:
        written?.content ||
        // Without AI the admin gets the outline to fill in.
        topic.headings.map((heading) => `## ${heading}\n\n${TO_WRITE}`).join('\n\n') +
          (names.length > 0 ? `\n\n## Order it fresh\n\nYou can order ${joinNames(names)} on our website.` : ''),
      featuredImage: related[0]?.img || '',
      imageAlt: related[0]?.name || '',
      relatedProductIds: related.map((p) => p.productId),
      faqs: written?.faqs || [],
      seo: { primaryKeyword: topic.keyword, description: written?.metaDescription || '' },
    },
  };
}

const textAnswer = z.object({
  title: z.string(),
  description: z.string(),
  keyword: z.string(),
  answer: z.string(),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
});
const TEXT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'description', 'keyword', 'answer', 'faqs'],
  properties: {
    title: { type: 'string', description: '35 to 60 characters' },
    description: { type: 'string', description: '120 to 155 characters' },
    keyword: { type: 'string', description: 'The 2 to 5 words customers type into Google for this page' },
    answer: { type: 'string', description: 'What this is, in 40 to 60 words' },
    faqs: DRAFT_SCHEMA.properties.faqs,
  },
};

/** The words of a page's name that people would type, e.g. "Chicken Curry Cut (500g)" -> "chicken curry cut". */
const simpleKeyword = (item: SeoItem, city: string) => {
  const name = item.name.replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  return item.type === 'product' || item.type === 'category' ? `${name} online ${city.toLowerCase()}` : name;
};

/** Suggested search texts for one page. Nothing is saved until the admin saves the form. */
export async function suggestTexts(item: SeoItem, { seo }: SeoContext, userId: string) {
  const answer = await askOpenAi({
    feature: 'CONTENT_WRITER',
    userId,
    schema: TEXT_SCHEMA,
    messages: [
      {
        role: 'system',
        content: `You write search texts for ${seo.brand}, an online meat and seafood shop in ${seo.city}, India. Use simple English. Use only the facts you are given and never invent prices, certificates, reviews or health claims. Do not put prices in the title. Write 3 questions that customers really ask.`,
      },
      {
        role: 'user',
        content: `Page: ${item.name} (${item.type})\nAutomatic description: ${item.live.description}\nFacts: ${item.live.answer}\n${item.live.faqs.map((f) => `${f.question} ${f.answer}`).join('\n')}`,
      },
    ],
  });
  try {
    if (answer) return { source: 'ai' as const, ...textAnswer.parse(JSON.parse(answer)) };
  } catch {
    // The answer was cut off: use the automatic texts
  }
  return {
    source: 'automatic' as const,
    title: item.live.title,
    description: item.live.description,
    keyword: item.live.keyword || simpleKeyword(item, seo.city),
    answer: item.live.answer,
    faqs: item.live.faqs,
  };
}

export { simpleKeyword };
