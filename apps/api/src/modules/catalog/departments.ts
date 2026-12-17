import { CategoryModel, ProductModel } from '../../database/models/index.js';

/** The two counters of the shop. The main category of a product decides, never words in its name. */
export type Department = 'MEAT' | 'GROCERY';

const GROCERY_CATEGORY = /\b(grocery|groceries|pantry|pickles?|eggs?|masalas?|spices?|oils?|ghee|rice|atta|flours?|dals?|pulses|sauces?)\b/i;

export const isGroceryCategory = (category: { name?: string | null; slug?: string | null } | null | undefined) =>
  Boolean(category && GROCERY_CATEGORY.test(`${category.name || ''} ${category.slug || ''}`));

export interface ProductGroup {
  category: string;
  department: Department;
}

/** Product id -> its main category and department. A product that is gone is missing here. */
export async function loadProductGroups(productIds: unknown[]): Promise<Map<string, ProductGroup>> {
  const ids = [...new Set(productIds.filter(Boolean).map(String))];
  if (ids.length === 0) return new Map();
  const [products, categories] = await Promise.all([
    ProductModel.find({ _id: { $in: ids } }).select('categoryId').lean(),
    CategoryModel.find().select('name slug parentId').lean(),
  ]);
  const byId = new Map(categories.map((c) => [String(c._id), c]));
  return new Map(
    products.flatMap((product) => {
      const own = byId.get(String(product.categoryId));
      const main = (own?.parentId && byId.get(String(own.parentId))) || own;
      if (!main) return [];
      return [[String(product._id), { category: main.name, department: isGroceryCategory(main) ? ('GROCERY' as const) : ('MEAT' as const) }]];
    })
  );
}

/** Adds `department` to an order and its items. An order with both kinds of items is "MIXED". */
export async function withDepartments<T extends { items: Array<{ productId?: unknown }> }>(orders: T[]) {
  const groups = await loadProductGroups(orders.flatMap((o) => o.items.map((item) => item.productId)));
  return orders.map((order) => {
    const items = order.items.map((item) => ({ ...item, department: groups.get(String(item.productId))?.department || 'MEAT' }));
    const found = new Set(items.map((item) => item.department));
    return { ...order, items, department: found.size > 1 ? 'MIXED' : [...found][0] || 'MEAT' };
  });
}
