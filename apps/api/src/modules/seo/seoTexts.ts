import { env } from '../../config/env.js';
import type { StorefrontProduct } from '../catalog/storefrontCatalog.js';
import type { SeoSettings } from './seoSettings.js';

/** Texts for search engines that are made from live shop data, so prices, packs and cuts in them are never old. */

export interface Faq {
  question: string;
  answer: string;
}

/** Search fields of one page. */
export interface SeoFields {
  title: string;
  description: string;
  keyword: string;
  answer: string;
  faqs: Faq[];
  image: string;
  noindex: boolean;
}

export interface RawSeo {
  title?: string | null;
  description?: string | null;
  primaryKeyword?: string | null;
  keywords?: string[] | null;
  answer?: string | null;
  faqs?: Array<{ question?: string | null; answer?: string | null }> | null;
  ogImage?: string | null;
  robots?: string | null;
}

type AutoTexts = Pick<SeoFields, 'title' | 'description' | 'image' | 'answer' | 'faqs'>;

export const websiteUrl = () => env.storefrontUrl.replace(/\/$/, '');
export const absolute = (path: string) =>
  /^https?:\/\//i.test(path) ? path : `${websiteUrl()}${path.startsWith('/') ? '' : '/'}${path}`;

export const plain = (text: unknown) =>
  String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#*_`>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Cuts at a word, so a text never ends in the middle of one. */
export function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[\s,;:–-]+$/, '')}…`;
}

export const countWords = (text: string) => plain(text).split(' ').filter(Boolean).length;
export const joinNames = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0] || '';
const sentence = (text: string) => {
  const clean = plain(text).replace(/[.\s]+$/, '');
  return clean ? `${clean}. ` : '';
};

export function withBrand(title: string, brand: string): string {
  if (title.toLowerCase().includes(brand.toLowerCase())) return title;
  const full = `${title} | ${brand}`;
  return full.length <= 65 ? full : title;
}

export const cleanFaqs = (faqs: RawSeo['faqs']): Faq[] =>
  (faqs || [])
    .map((faq) => ({ question: String(faq.question || '').trim(), answer: String(faq.answer || '').trim() }))
    .filter((faq) => faq.question && faq.answer);

/** What the admin typed. */
export function typedFields(seo: RawSeo | null | undefined): SeoFields {
  return {
    title: seo?.title?.trim() || '',
    description: seo?.description?.trim() || '',
    keyword: seo?.primaryKeyword?.trim() || seo?.keywords?.[0]?.trim() || '',
    answer: seo?.answer?.trim() || '',
    faqs: cleanFaqs(seo?.faqs),
    image: seo?.ogImage?.trim() || '',
    noindex: /noindex/i.test(seo?.robots || ''),
  };
}

/** What the website shows: the typed text, else the automatic text. */
export const liveFields = (typed: SeoFields, auto: AutoTexts): SeoFields => ({
  title: typed.title || auto.title,
  description: typed.description || auto.description,
  keyword: typed.keyword,
  answer: typed.answer || auto.answer,
  faqs: typed.faqs.length > 0 ? typed.faqs : auto.faqs,
  image: typed.image || auto.image,
  noindex: typed.noindex,
});

export function productTexts(product: StorefrontProduct, seo: SeoSettings): AutoTexts {
  const packs = product.packs.map((pack) => `${pack.label} (₹${pack.price})`);
  const cuts = product.cuts.map((cut) => cut.label);
  const about = sentence(product.desc || product.description);
  const delivery =
    product.fulfilmentType === 'seafood_prebook'
      ? `It is pre-booked: order before 10:00 PM for delivery in ${seo.city} the next morning between 8:00 AM and 12:00 PM.`
      : `It is prepared after you order and delivered chilled in ${seo.city} the same day.`;
  return {
    title: withBrand(`Buy ${product.name} Online in ${seo.city}`, seo.brand),
    description: shorten(
      `Order ${product.name} online in ${seo.city} from ₹${Math.min(...product.packs.map((p) => p.price))}. ${about}Prepared after you order and delivered chilled.`,
      160
    ),
    image: product.img,
    answer: `${about}${product.name} comes in ${packs.length > 1 ? 'packs of' : 'a pack of'} ${joinNames(packs)}. ${delivery}`,
    faqs: [
      {
        question: `What is the price of ${product.name} in ${seo.city}?`,
        answer: `${product.name} costs ${joinNames(packs)} at ${seo.brand}.`,
      },
      ...(cuts.length > 0
        ? [
            {
              question: `Which cuts can I choose for ${product.name}?`,
              answer: `You can choose ${joinNames(cuts)}. We prepare the cut after you place your order.`,
            },
          ]
        : []),
      { question: `How is ${product.name} delivered?`, answer: `${delivery} It is packed at 0–4°C.` },
    ],
  };
}

export function categoryTexts(
  name: string,
  about: string,
  products: StorefrontProduct[],
  seo: SeoSettings,
  image: string
): AutoTexts {
  const cheapest = products.length > 0 ? Math.min(...products.map((p) => p.price)) : 0;
  const lower = name.toLowerCase();
  return {
    title: withBrand(`Buy ${name} Online in ${seo.city}`, seo.brand),
    description: shorten(
      `Order ${lower} online in ${seo.city}${cheapest ? ` from ₹${cheapest}` : ''}. ${sentence(about)}Prepared after you order and delivered chilled at 0–4°C.`,
      160
    ),
    image,
    answer: products.length
      ? `${seo.brand} delivers ${products.length} ${lower} product${products.length === 1 ? '' : 's'} in ${seo.city}, from ₹${cheapest}. ${sentence(about)}Popular choices are ${joinNames(products.slice(0, 4).map((p) => p.name))}.`
      : '',
    faqs: products.length
      ? [
          {
            question: `Which ${lower} can I order online in ${seo.city}?`,
            answer: `You can order ${joinNames(products.slice(0, 8).map((p) => p.name))}.`,
          },
          {
            question: `What does ${lower} cost at ${seo.brand}?`,
            answer: `Prices start at ₹${cheapest}. For example: ${joinNames(products.slice(0, 4).map((p) => `${p.name} (${p.unit}) for ₹${p.price}`))}.`,
          },
        ]
      : [],
  };
}
