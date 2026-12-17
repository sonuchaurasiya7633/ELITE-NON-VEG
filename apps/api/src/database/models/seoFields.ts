/** Search settings that products, categories, blog posts and pages all have. Empty means "use the automatic text". */
export const seoFields = () => ({
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  primaryKeyword: { type: String, default: '' },
  keywords: { type: [String], default: [] },
  canonicalUrl: { type: String, default: '' },
  ogImage: { type: String, default: '' },
  robots: { type: String, default: 'index,follow' },
  /** 40 to 60 words that answer "what is this?". Shown on the page and read by AI search tools. */
  answer: { type: String, default: '' },
  faqs: [{ _id: false, question: String, answer: String }],
});
