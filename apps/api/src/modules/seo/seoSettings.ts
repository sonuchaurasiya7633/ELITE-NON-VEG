import { z } from 'zod';
import { SystemSettingModel } from '../../database/models/index.js';

const KEY = 'seo_settings';

/** Accepts the bare code or the whole <meta> tag that Google and Bing show. */
const verificationCode = z
  .string()
  .trim()
  .max(400)
  .default('')
  .transform((value) => value.match(/content=["']([^"']+)["']/i)?.[1] || value)
  .refine((value) => /^[\w-]*$/.test(value), 'Paste the verification code or the whole meta tag');

export const seoSettingsSchema = z.object({
  /** Added after the page title, e.g. "Fresh Chicken | Elite Nonveg" */
  brand: z.string().trim().min(2, 'Enter the brand name').max(40),
  city: z.string().trim().min(2, 'Enter the city').max(60),
  defaultDescription: z.string().trim().max(300).default(''),
  defaultImage: z.string().trim().max(500).default(''),
  googleVerification: verificationCode,
  bingVerification: verificationCode,
  allowIndexing: z.boolean().default(true),
  allowAiBots: z.boolean().default(true),
});
export type SeoSettings = z.infer<typeof seoSettingsSchema>;

const DEFAULTS: SeoSettings = {
  brand: 'Elite Nonveg',
  city: 'Hyderabad',
  defaultDescription:
    'Order fresh-cut chicken, mutton, fish, prawns, ready-to-cook starters and pickles online in Hyderabad. Cut after you order and delivered chilled.',
  defaultImage: '/assets/images/hero-prawns.png',
  googleVerification: '',
  bingVerification: '',
  allowIndexing: true,
  allowAiBots: true,
};

export async function loadSeoSettings(): Promise<SeoSettings> {
  const saved = await SystemSettingModel.findOne({ key: KEY }).lean();
  return { ...DEFAULTS, ...((saved?.value as Partial<SeoSettings>) || {}) };
}

export async function saveSeoSettings(value: SeoSettings, userId: string): Promise<SeoSettings> {
  await SystemSettingModel.findOneAndUpdate(
    { key: KEY },
    { key: KEY, category: 'SEO', value, updatedBy: userId },
    { upsert: true }
  );
  return value;
}
