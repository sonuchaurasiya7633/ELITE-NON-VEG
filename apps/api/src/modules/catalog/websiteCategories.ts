import { CategoryModel } from '../../database/models/index.js';

/** Admin category slug -> the category name the website's products and filters use. */
const PRODUCT_CATEGORY: Record<string, string> = {
  'freshwater-fish': 'fish',
  'seawater-fish': 'fish',
  crab: 'crabs',
  'ready-to-cook': 'starters',
  'ready-to-fry': 'starters',
  'cooked-food': 'starters',
};
export const productCategory = (slug: string) => PRODUCT_CATEGORY[slug] || slug;

/** Admin category slug -> its page on the website, /shop/<name>. Sea fish is part of the larger Sea Food page. */
export const categoryRoute = (slug: string) => (slug === 'seawater-fish' ? 'seafood' : productCategory(slug));

/** Shop pages that collect products from several categories and have no category of their own. */
export const COLLECTION_ROUTES: Record<string, string> = {
  seafood: 'Sea Food',
  starters: 'Ready to Cook',
  fish: 'Freshwater Fish',
  combos: 'Combos',
  boneless: 'Boneless',
  eggs: 'Eggs',
  exotic: 'Exotic',
  'cold-cuts': 'Cold Cuts',
  grocery: 'Grocery',
};

/** The category behind a shop page: the one with that exact slug, else the first one that opens this page. */
export async function findCategoryByRoute(route: string) {
  const categories = await CategoryModel.find({ isVisible: true }).sort({ parentId: 1, displayOrder: 1 }).lean();
  return (
    categories.find((c) => c.slug === route) || categories.find((c) => !c.parentId && categoryRoute(c.slug) === route) || null
  );
}
