'use client';

import React, { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Skeleton } from '@elite/ui';
import { ProductCard, type StorefrontProduct } from '../components/ProductCard';
import { api } from '../services/api';

interface CatalogPageProps {
  title: string;
  subtitle?: string;
  slug?: string;
  initialQuery?: string;
  presetQuery?: Record<string, string>;
  initialProducts?: StorefrontProduct[];
}

export const CatalogPage: React.FC<CatalogPageProps> = ({
  title,
  subtitle,
  slug,
  initialQuery = '',
  presetQuery,
  initialProducts,
}) => {
  const [products, setProducts] = useState<StorefrontProduct[]>(initialProducts || []);
  const [loading, setLoading] = useState(!initialProducts?.length);
  const [sort, setSort] = useState('popular');
  const [cut, setCut] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [q, setQ] = useState(initialQuery);

  useEffect(() => {
    setQ(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (slug) params.set('category', slug);
    if (presetQuery) {
      Object.entries(presetQuery).forEach(([k, v]) => params.set(k, v));
    }
    if (q) params.set('q', q);
    if (sort) params.set('sort', sort);
    if (cut) params.set('cut', cut);
    if (maxPrice) params.set('maxPrice', maxPrice);

    setLoading(true);
    api
      .get<StorefrontProduct[]>(`/products?${params.toString()}`)
      .then((res) => setProducts(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [slug, q, sort, cut, maxPrice, JSON.stringify(presetQuery)]);

  function clearFilters() {
    setSort('popular');
    setCut('');
    setMaxPrice('');
    setQ('');
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0d263a]">
            {q ? `Search Results for "${q}"` : slug ? slug.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) : title}
          </h1>
          {subtitle && <p className="mt-1 text-sm text-[#64748B]">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="slate">{products.length} Products</Badge>
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-lg border border-[#E2E6EC] bg-white px-3 py-1.5 text-xs font-medium">
            <option value="popular">Sort: Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0d263a]">
          <SlidersHorizontal className="h-4 w-4 text-[#D32323]" /> Filters:
        </div>
        <select value={cut} onChange={(e) => setCut(e.target.value)} className="rounded-lg border border-[#E2E6EC] px-3 py-1.5 text-xs">
          <option value="">All Cutting Styles</option>
          <option value="Curry Cut">Curry Cut</option>
          <option value="Biryani Cut">Biryani Cut</option>
          <option value="Boneless">Boneless</option>
          <option value="Steaks">Fish Steaks</option>
          <option value="Fillet">Fish Fillet</option>
          <option value="Cleaned">Cleaned & Deveined</option>
        </select>
        <select value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="rounded-lg border border-[#E2E6EC] px-3 py-1.5 text-xs">
          <option value="">Any Price</option>
          <option value="300">Under ₹300</option>
          <option value="600">Under ₹600</option>
          <option value="1000">Under ₹1,000</option>
        </select>
        {(cut || maxPrice || q) && (
          <Button size="sm" variant="ghost" onClick={clearFilters}>
            Clear Filters
          </Button>
        )}
      </Card>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <Skeleton key={n} className="h-72" />)}</div>
      ) : products.length === 0 ? (
        <EmptyState
          title="No matching fresh cuts found"
          description="Try adjusting your filters or browse our popular Chicken, Mutton, and Seafood collections."
          action={<Button onClick={clearFilters}>Reset Filters</Button>}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p._id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
};
