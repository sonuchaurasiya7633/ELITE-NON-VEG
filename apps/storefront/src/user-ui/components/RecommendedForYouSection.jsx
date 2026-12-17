'use client';
import React, { useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { isSeafoodCategory } from '../data/storefrontData';

const RECOMMENDATION_FILTERS = [
  { id: 'all', label: 'All Picks', icon: 'fa-wand-magic-sparkles' },
  { id: 'biryani', label: 'Biryani & Curry', icon: 'fa-fire-flame-curved' },
  { id: 'seafood', label: 'Coastal Seafood', icon: 'fa-fish-fins' },
  { id: 'ready', label: 'Ready-to-Cook & Pickles', icon: 'fa-bolt' },
];

export default function RecommendedForYouSection({ cmsSection }) {
  const {
    catalog,
    cart,
    recentlyViewed,
    wishlist,
    toggleWishlist,
    openProductConfigurator,
    addToCart,
    navigate,
    getCmsSection,
  } = useStore();

  const [activeFilter, setActiveFilter] = useState('all');

  const recommended = useMemo(() => {
    const list = Array.isArray(catalog) ? catalog : [];
    const recentSet = new Set(recentlyViewed || []);
    const filtered = list.filter((p) => {
      const cat = String(p.category || '').toLowerCase();
      if (activeFilter === 'all') return true;
      if (activeFilter === 'biryani') return ['mutton', 'chicken', 'combos'].includes(cat);
      if (activeFilter === 'seafood') return isSeafoodCategory(cat);
      if (activeFilter === 'ready') return ['starters', 'pickles', 'ready-to-cook', 'ready-to-fry'].includes(cat);
      return true;
    });
    const prioritized = [
      ...filtered.filter((p) => recentSet.has(p.id)),
      ...filtered.filter((p) => !recentSet.has(p.id)),
    ];
    return prioritized.slice(0, 4);
  }, [activeFilter, catalog, recentlyViewed]);

  const liveSec = getCmsSection('recommended_products', cmsSection || {});
  if (liveSec.isVisible === false) return null;
  if (!recommended.length) return null;

  const badgeText = liveSec.badge || 'Curated Freshness';
  const heading = liveSec.title || 'Recommended for You';
  const subtitle =
    liveSec.subtitle ||
    'Hand-picked fresh cuts, coastal catch & chef specials tailored to your kitchen.';
  const ctaLabel = liveSec.ctaLabel || 'Explore Full Menu';
  const ctaUrl = liveSec.ctaUrl || '/shop';

  const getCartQty = (product) =>
    (cart || [])
      .filter((c) => c.id === product.id || c.name === product.name)
      .reduce((sum, c) => sum + (Number(c.qty) || 1), 0);

  return (
    <section
      id="recommended-for-you"
      data-cms-key="recommended_products"
      aria-labelledby="recommended-for-you-title"
      className="recommended-home-section py-9 sm:py-11 px-4 sm:px-8 bg-white"
    >
      <div className="max-w-[1240px] mx-auto space-y-6">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="min-w-0 text-left">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#D32323]">
                <i className="fa-solid fa-wand-magic-sparkles text-[10px]" aria-hidden="true" />
                {badgeText}
              </span>
              <h2
                id="recommended-for-you-title"
                data-cms-title
                className="text-2xl sm:text-[2rem] font-black text-[#0d263a] tracking-tight leading-tight mt-1 text-left"
              >
                {heading}
              </h2>
              <span className="block w-12 h-[3px] rounded-full bg-[#D32323] mt-2" aria-hidden="true" />
              <p className="text-xs sm:text-sm text-stone-600 mt-2">{subtitle}</p>
            </div>

            <button
              type="button"
              onClick={() => navigate(ctaUrl)}
              className="self-start sm:self-end inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0d263a] text-white text-xs font-extrabold shadow-sm shrink-0"
            >
              <span>{ctaLabel}</span>
              <i className="fa-solid fa-arrow-right text-[10px]" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {RECOMMENDATION_FILTERS.map((tab) => {
              const isActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-all ${
                    isActive
                      ? 'bg-[#D32323] text-white shadow-sm'
                      : 'bg-[#F6F8FB] text-[#0d263a] border border-stone-200 hover:border-[#D32323] hover:text-[#D32323]'
                  }`}
                >
                  <i className={`fa-solid ${tab.icon} text-[10px]`} aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {recommended.map((p) => {
            const qtyInCart = getCartQty(p);
            const isWished = (wishlist || []).includes(p.id);
            const price = Number(p.price);
            const mrp = Number(p.regularPrice) || 0;
            const pctOff = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
            const seafood = isSeafoodCategory(p.category);

            return (
              <article
                key={p.id}
                className="group bg-white rounded-2xl border border-stone-200/90 overflow-hidden shadow-[0_4px_18px_rgba(13,38,58,0.06)] hover:shadow-[0_16px_34px_rgba(13,38,58,0.12)] hover:border-stone-300 transition-all duration-300 flex flex-col justify-between"
              >
                <div className="relative h-44 bg-[#F6F7F9] overflow-hidden">
                  <img
                    src={p.img || '/assets/images/hero-chicken.png'}
                    alt={p.name}
                    loading="lazy"
                    decoding="async"
                    onClick={() => openProductConfigurator(p)}
                    className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-[#0d263a]/90 text-white text-[10px] font-extrabold">
                      {p.weight || p.unit || '500g'}
                    </span>
                    {pctOff > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#D32323] text-white text-[10px] font-extrabold">
                        {pctOff}% OFF
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(p.id)}
                    aria-label={`Save ${p.name} to wishlist`}
                    className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full inline-flex items-center justify-center shadow transition ${
                      isWished
                        ? 'bg-[#D32323] text-white'
                        : 'bg-white/95 text-stone-600 hover:text-[#D32323]'
                    }`}
                  >
                    <i className={`fa-${isWished ? 'solid' : 'regular'} fa-heart text-xs`} aria-hidden="true" />
                  </button>
                  <span
                    className={`absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      seafood ? 'bg-[#0d263a]/90 text-[#ffd666]' : 'bg-emerald-600/95 text-white'
                    }`}
                  >
                    {seafood ? 'Before 10 PM • 8 AM–12 PM' : '90–180 Min Express'}
                  </span>
                </div>

                <div className="p-4 flex flex-1 flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-stone-500">
                      <span className="uppercase tracking-wider">{p.category || 'Fresh Cut'}</span>
                      <span className="inline-flex items-center gap-1 text-[#0d263a]">
                        <i className="fa-solid fa-star text-[#D32323] text-[10px]" aria-hidden="true" />
                        {p.rating || '4.9'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openProductConfigurator(p)}
                      className="mt-1 text-left font-black text-sm text-[#0d263a] hover:text-[#D32323] line-clamp-2 leading-snug"
                    >
                      {p.name}
                    </button>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-stone-100">
                    <div className="flex items-baseline justify-between">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-lg font-black text-[#0d263a]">₹{price}</span>
                        {mrp > price && (
                          <span className="text-xs font-semibold text-stone-400 line-through">₹{mrp}</span>
                        )}
                      </div>
                      {qtyInCart > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FFF1F1] text-[#D32323] text-[10px] font-extrabold">
                          {qtyInCart} in Cart
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openProductConfigurator(p)}
                        className="h-9 rounded-xl border border-stone-200 bg-[#F6F7F9] hover:border-[#0d263a] text-[#0d263a] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition"
                      >
                        <i className="fa-solid fa-scissors text-[10px]" aria-hidden="true" />
                        <span>Cuts</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          addToCart({
                            id: p.id,
                            sku: p.sku,
                            name: p.name,
                            price,
                            img: p.img,
                            category: p.category,
                            weight: p.weight || p.unit || '500g',
                            cut: 'Curry Cut',
                            qty: 1,
                          })
                        }
                        className="h-9 rounded-xl bg-[#D32323] hover:bg-[#A91818] text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-sm transition active:scale-95"
                      >
                        <i className="fa-solid fa-plus text-[10px]" aria-hidden="true" />
                        <span>{qtyInCart > 0 ? 'Add More' : 'Add'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
