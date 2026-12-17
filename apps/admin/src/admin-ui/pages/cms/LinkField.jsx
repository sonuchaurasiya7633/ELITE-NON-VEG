'use client';
import React, { useId } from 'react';
import { Field, inputClass } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';

const PAGES = [
  ['/', 'Home'],
  ['/shop', 'All products'],
  ['/offers', 'Offers & coupons'],
  ['/membership', 'Membership'],
  ['/blog', 'Blog'],
  ['/contact', 'Contact'],
  ['/about', 'About us'],
  ['/faq', 'FAQ'],
  ['/bulk-orders', 'Bulk orders'],
  ['/delivery-zones', 'Delivery areas'],
  ['/how-to-order', 'How to order'],
  ['/careers', 'Careers'],
];
/** Category slugs whose shop page has another address. The same list is in the API (websiteCategories.ts). */
const ROUTES = { 'freshwater-fish': 'fish', 'seawater-fish': 'seafood', crab: 'crabs', 'ready-to-cook': 'starters', 'ready-to-fry': 'starters', 'cooked-food': 'starters' };

/** An address with suggestions: the pages, categories and products of the website. */
export default function LinkField({ label, value, onChange, hint }) {
  const listId = useId();
  const { dbCategories, products } = useAdmin();
  const seen = new Set();
  const options = [
    ...PAGES,
    ...dbCategories.map((c) => [`/shop/${c.parentId ? c.slug : ROUTES[c.slug] || c.slug}`, `Category: ${c.name}`]),
    ...products.filter((p) => p.slug).map((p) => [`/product/${p.slug}`, `Product: ${p.name}`]),
  ].filter(([url]) => !seen.has(url) && seen.add(url));
  return (
    <Field label={label} hint={hint || 'Type to find a page, or paste a full https:// link'}>
      {(id) => (
        <>
          <input id={id} list={listId} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="/shop" className={inputClass} />
          <datalist id={listId}>
            {options.map(([url, name]) => (
              <option key={url} value={url}>
                {name}
              </option>
            ))}
          </datalist>
        </>
      )}
    </Field>
  );
}
