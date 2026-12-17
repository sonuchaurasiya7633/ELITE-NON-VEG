'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { getCategoryRouteSlug, PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { getCompatibleCutsForProduct, isGroceryCategory, isSeafoodCategory } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';
import { TRENDING_SEARCHES, getHighlightParts, smartSearchProducts } from '../utils/smartSearch';

/** Design of the known shop pages. Names and photos from the admin panel are used first. */
const KNOWN_CATEGORIES = [
  { id: 'all', label: 'All', icon: 'fa-utensils', iconColor: 'text-stone-600', image: '/assets/images/explore-chicken.jpg' },
  { id: 'chicken', label: 'Chicken', icon: 'fa-drumstick-bite', iconColor: 'text-red-600', image: '/assets/images/explore-chicken.jpg' },
  { id: 'mutton', label: 'Mutton', icon: 'fa-bone', iconColor: 'text-red-700', image: '/assets/images/explore-mutton.jpg' },
  { id: 'seafood', label: 'Sea Food', icon: 'fa-water', iconColor: 'text-teal-600', image: '/assets/images/explore-sea-food.jpg' },
  { id: 'fish', label: 'Freshwater Fish', icon: 'fa-fish', iconColor: 'text-sky-600', image: '/assets/images/explore-fresh-water-fish.jpg' },
  { id: 'prawns', label: 'Prawns', icon: 'fa-shrimp', iconColor: 'text-orange-500', image: '/assets/images/explore-prawns.jpg' },
  { id: 'crabs', label: 'Crabs', icon: 'fa-fish-fins', iconColor: 'text-rose-600', image: '/assets/images/explore-crabs.jpg' },
  { id: 'starters', label: 'Ready to Cook', icon: 'fa-fire-burner', iconColor: 'text-amber-600', image: '/assets/images/explore-ready-to-cook.jpg' },
  { id: 'pickles', label: 'Pickles', icon: 'fa-pepper-hot', iconColor: 'text-green-600', image: '/assets/images/explore-pickles.jpg' },
  { id: 'eggs', label: 'Eggs', icon: 'fa-egg', iconColor: 'text-stone-600', image: '/assets/images/explore-chicken.jpg' },
  { id: 'combos', label: 'Combo', icon: 'fa-box-open', iconColor: 'text-stone-600', image: '/assets/images/explore-ready-to-fry.jpg' },
  { id: 'boneless', label: 'Boneless', icon: 'fa-drumstick-bite', iconColor: 'text-stone-600', image: '/assets/images/explore-chicken.jpg' },
];

const CUT_FILTERS = [
  { id: 'all', label: 'All Cuts' },
  { id: 'curry', label: 'Curry Cut' },
  { id: 'biryani', label: 'Biryani Cut' },
  { id: 'boneless', label: 'Boneless / Fillet' },
  { id: 'steaks', label: 'Steaks / Slices' },
  { id: 'cleaned', label: 'Cleaned & Deveined' },
  { id: 'whole', label: 'Whole' },
];

const PRICE_PRESETS = [
  { id: 'any', label: 'Any Price', min: 0, max: null },
  { id: 'under250', label: 'Under ₹250', min: 0, max: 250 },
  { id: '250to500', label: '₹250 – ₹500', min: 250, max: 500 },
  { id: 'above500', label: '₹500+', min: 500, max: null },
];

const normalizeCategory = (cat) => {
  const c = String(cat || 'all').toLowerCase().trim();
  if (c === 'ready-to-cook' || c === 'ready_to_cook' || c === 'ready-to-fry' || c === 'cooked-food') return 'starters';
  if (c === 'freshwater' || c === 'freshwater-fish') return 'fish';
  if (c === 'seawater-fish') return 'seafood';
  if (c === 'crab') return 'crabs';
  if (c === 'combo') return 'combos';
  if (c === 'coldcuts' || c === 'cold_cuts') return 'cold-cuts';
  return c;
};

function matchesCategory(p, category) {
  if (category === 'all' || p.categorySlug === category || p.subcategorySlug === category) return true;
  if (category === 'seafood') return isSeafoodCategory(p.category);
  if (category === 'eggs') return /egg/i.test(p.name) || p.category === 'eggs';
  if (category === 'grocery') return isGroceryCategory(p);
  if (category === 'exotic') return p.category === 'exotic' && !/egg/i.test(p.name);
  if (category === 'boneless') {
    const cuts = getCompatibleCutsForProduct(p);
    return /boneless|fillet|breast/i.test(`${p.name} ${p.desc}`) || cuts.some((c) => /boneless/i.test(c.label));
  }
  if (category === 'cold-cuts') {
    return p.category === 'starters' || /tenders|tikka|cold|chilled/i.test(`${p.name} ${p.desc}`);
  }
  return String(p.category || '').toLowerCase() === category;
}

function matchesCut(p, cutFilter) {
  if (cutFilter === 'all') return true;
  const cuts = getCompatibleCutsForProduct(p);
  const text = `${p.name} ${p.desc} ${cuts.map((c) => `${c.label}`).join(' ')}`.toLowerCase();
  if (cutFilter === 'curry') return /curry/.test(text);
  if (cutFilter === 'biryani') return /biryani/.test(text);
  if (cutFilter === 'boneless') return /boneless|fillet|breast|cubes/.test(text);
  if (cutFilter === 'steaks') return /steak|slice|bengali/.test(text);
  if (cutFilter === 'cleaned') return /clean|devein|peel/.test(text);
  if (cutFilter === 'whole') return /whole/.test(text);
  return true;
}

export default function ShopPage({ initialCategory = 'all' }) {
  const {
    currentPath,
    catalog,
    catalogStatus,
    navigate,
    wishlist,
    toggleWishlist,
    addToCart,
    serviceHolds,
    addNotifyRequest,
    trackEvent,
    canOrder,
    user,
    setActiveModal,
    cms,
  } = useStore();

  // The main categories in the admin's order, then the collections that gather products from several of them
  const SHOP_CATEGORIES = useMemo(() => {
    const own = new Map();
    for (const c of cms.categories || []) {
      const id = getCategoryRouteSlug(c.slug);
      // Of two categories on one page, the one with the page's own name gives the title.
      if (own.has(id) && c.slug !== id) continue;
      const known = KNOWN_CATEGORIES.find((k) => k.id === id);
      own.set(id, { icon: 'fa-utensils', iconColor: 'text-stone-600', ...known, id, label: c.name, image: c.imageUrl || known?.image });
    }
    if (own.size === 0) return KNOWN_CATEGORIES;
    const collections = KNOWN_CATEGORIES.filter((k) => !own.has(k.id) && catalog.some((p) => matchesCategory(p, k.id)));
    return [KNOWN_CATEGORIES[0], ...own.values(), ...collections.filter((k) => k.id !== 'all')];
  }, [cms.categories, catalog]);

  const [category, setCategory] = useState(() => normalizeCategory(initialCategory));
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') || '';
  });
  const [fulfilmentFilter, setFulfilmentFilter] = useState('all');
  const [cutFilter, setCutFilter] = useState('all');
  const [pricePreset, setPricePreset] = useState('any');
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(null); // null: no limit
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onOfferOnly, setOnOfferOnly] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [notifyContact, setNotifyContact] = useState('');

  const highestPrice = useMemo(
    () => Math.ceil(Math.max(1200, ...catalog.map((p) => p.price)) / 100) * 100,
    [catalog]
  );

  // Keep category synced with route
  useEffect(() => {
    const norm = normalizeCategory(initialCategory);
    setCategory(norm);
    trackEvent('view_category', { category: norm });
  }, [initialCategory, trackEvent]);

  // Keep searchQuery synced when navigating via Navbar SmartSearchBar (?q=...)
  useEffect(() => {
    const [, qs = ''] = String(currentPath || '').split('?');
    const qParam = new URLSearchParams(qs).get('q');
    if (qParam !== null) {
      setSearchQuery(qParam);
    }
  }, [currentPath]);

  const activeHold = useMemo(
    () => serviceHolds.find((h) => h.target === category || (category === 'seafood' && h.target === 'fish')),
    [category, serviceHolds]
  );

  // Live count per category pill
  const categoryCounts = useMemo(() => {
    const counts = {};
    for (const c of SHOP_CATEGORIES) {
      counts[c.id] = catalog.filter((p) => matchesCategory(p, c.id)).length;
    }
    return counts;
  }, [catalog, SHOP_CATEGORIES]);

  // Smart search + multi-facet filtering + sorting
  const { filteredProducts, smartMatchMode } = useMemo(() => {
    const scored = searchQuery.trim()
      ? smartSearchProducts(catalog, searchQuery)
      : catalog.map((item) => ({ item, score: 1, matchType: 'all' }));

    const filtered = scored.filter(({ item: p }) => {
      if (!matchesCategory(p, category)) return false;
      if (!matchesCut(p, cutFilter)) return false;
      if (fulfilmentFilter !== 'all' && p.fulfilmentType !== fulfilmentFilter) return false;
      const price = Number(p.price) || 0;
      if (price < minPrice || (maxPrice !== null && price > maxPrice)) return false;
      if (inStockOnly && p.inStock === false) return false;
      if (onOfferOnly && !(Number(p.regularPrice) > price)) return false;
      return true;
    });

    const mode =
      searchQuery.trim() && filtered.length > 0 && filtered[0].matchType !== 'exact'
        ? filtered[0].matchType
        : null;

    let items = filtered.map((x) => x.item);
    if (sortBy === 'price-low') items = [...items].sort((a, b) => Number(a.price) - Number(b.price));
    else if (sortBy === 'price-high') items = [...items].sort((a, b) => Number(b.price) - Number(a.price));
    else if (sortBy === 'rating') items = [...items].sort((a, b) => (b.rating || 4.8) - (a.rating || 4.8));
    else if (sortBy === 'discount') {
      const disc = (p) => (Number(p.regularPrice) > Number(p.price) ? (p.regularPrice - p.price) / p.regularPrice : 0);
      items = [...items].sort((a, b) => disc(b) - disc(a));
    }

    return { filteredProducts: items, smartMatchMode: mode };
  }, [catalog, category, cutFilter, fulfilmentFilter, inStockOnly, maxPrice, minPrice, onOfferOnly, searchQuery, sortBy]);

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (searchQuery.trim()) chips.push({ key: 'q', label: `Search: "${searchQuery.trim()}"`, clear: () => setSearchQuery('') });
    if (category !== 'all') chips.push({ key: 'cat', label: `Category: ${SHOP_CATEGORIES.find((c) => c.id === category)?.label || category}`, clear: () => { setCategory('all'); navigate('/shop'); } });
    if (cutFilter !== 'all') chips.push({ key: 'cut', label: `Cut: ${CUT_FILTERS.find((c) => c.id === cutFilter)?.label}`, clear: () => setCutFilter('all') });
    if (fulfilmentFilter !== 'all') chips.push({ key: 'ful', label: fulfilmentFilter === 'same_day_meat' ? 'Same-Day Express' : 'Seafood Pre-Book', clear: () => setFulfilmentFilter('all') });
    if (minPrice > 0 || maxPrice !== null) chips.push({ key: 'price', label: maxPrice === null ? `₹${minPrice}+` : `₹${minPrice} – ₹${maxPrice}`, clear: () => { setPricePreset('any'); setMinPrice(0); setMaxPrice(null); } });
    if (inStockOnly) chips.push({ key: 'stock', label: 'In Stock Only', clear: () => setInStockOnly(false) });
    if (onOfferOnly) chips.push({ key: 'offer', label: 'On Offer', clear: () => setOnOfferOnly(false) });
    return chips;
  }, [category, cutFilter, fulfilmentFilter, inStockOnly, maxPrice, minPrice, navigate, onOfferOnly, searchQuery, SHOP_CATEGORIES]);

  const resetAllFilters = () => {
    setCategory('all');
    setSearchQuery('');
    setFulfilmentFilter('all');
    setCutFilter('all');
    setPricePreset('any');
    setMinPrice(0);
    setMaxPrice(null);
    setInStockOnly(false);
    setOnOfferOnly(false);
    setSortBy('relevance');
    navigate('/shop');
  };

  const applyPricePreset = (preset) => {
    setPricePreset(preset.id);
    setMinPrice(preset.min);
    setMaxPrice(preset.max);
  };

  const renderFilterControls = () => (
    <div className="space-y-5 text-xs">
      {/* Smart In-Shop Search */}
      <div>
        <label className="font-extrabold uppercase tracking-wider text-stone-500 block mb-1.5">
          Smart Cut Search
        </label>
        <div className="relative">
          <i className="fa-solid fa-magnifying-glass text-stone-400 text-xs absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Try vanjram, jhinga, biryani..."
            className="w-full h-10 pl-8 pr-8 rounded-xl border border-stone-200 focus:border-[#D32323] bg-stone-50 focus:bg-white outline-none font-medium"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#D32323]"
              aria-label="Clear search"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          )}
        </div>
      </div>

      {/* Cut Style Filter Chips */}
      <div>
        <label className="font-extrabold uppercase tracking-wider text-stone-500 block mb-2">
          Cutting Style
        </label>
        <div className="flex flex-wrap gap-1.5">
          {CUT_FILTERS.map((cf) => {
            const active = cutFilter === cf.id;
            return (
              <button
                key={cf.id}
                type="button"
                onClick={() => setCutFilter(cf.id)}
                className={`px-2.5 py-1.5 rounded-xl font-bold text-[11px] border transition ${
                  active
                    ? 'bg-[#D32323] text-white border-[#D32323]'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-[#D32323]/40'
                }`}
              >
                {cf.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Range Quick Presets + Slider */}
      <div>
        <div className="flex justify-between font-extrabold uppercase tracking-wider text-stone-500 mb-2">
          <span>Price Range</span>
          <span className="text-[#D32323]">₹{minPrice} – ₹{maxPrice ?? highestPrice}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 mb-2.5">
          {PRICE_PRESETS.map((pr) => (
            <button
              key={pr.id}
              type="button"
              onClick={() => applyPricePreset(pr)}
              className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold transition ${
                pricePreset === pr.id
                  ? 'bg-[#FFF1F1] border-[#D32323] text-[#D32323]'
                  : 'bg-stone-50 border-stone-200 text-stone-700 hover:border-stone-300'
              }`}
            >
              {pr.label}
            </button>
          ))}
        </div>
        <input
          type="range"
          min={100}
          max={highestPrice}
          step={25}
          value={maxPrice ?? highestPrice}
          onChange={(e) => {
            setPricePreset('custom');
            setMaxPrice(Number(e.target.value));
          }}
          className="w-full accent-[#D32323]"
        />
      </div>

      {/* Delivery Fulfilment */}
      <div>
        <label className="font-extrabold uppercase tracking-wider text-stone-500 block mb-2">
          Delivery Type
        </label>
        <div className="space-y-1.5">
          {[
            { id: 'all', label: 'All Delivery Options' },
            { id: 'same_day_meat', label: 'Same-Day Express (≤180 mins)' },
            { id: 'seafood_prebook', label: 'Seafood Pre-Book (Before 10 PM · 8 AM–12 PM)' },
          ].map((opt) => (
            <label key={opt.id} className="flex items-center gap-2 cursor-pointer text-stone-700 font-semibold py-0.5">
              <input
                type="radio"
                name="fulfilFilter"
                checked={fulfilmentFilter === opt.id}
                onChange={() => setFulfilmentFilter(opt.id)}
                className="accent-[#D32323]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Quick Toggles */}
      <div className="space-y-2 pt-2 border-t border-stone-100">
        <label className="flex items-center justify-between cursor-pointer font-bold text-stone-700">
          <span>In Stock Only</span>
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="w-4 h-4 accent-[#D32323]"
          />
        </label>
        <label className="flex items-center justify-between cursor-pointer font-bold text-stone-700">
          <span>Discounted / Offers Only</span>
          <input
            type="checkbox"
            checked={onOfferOnly}
            onChange={(e) => setOnOfferOnly(e.target.checked)}
            className="w-4 h-4 accent-[#D32323]"
          />
        </label>
      </div>

      {/* Reset All */}
      <button
        type="button"
        onClick={resetAllFilters}
        className="w-full py-2.5 px-3 rounded-xl border border-stone-200 bg-stone-100 hover:bg-[#0d263a] hover:text-white text-[#0d263a] font-extrabold text-xs transition"
      >
        Reset All Filters
      </button>
    </div>
  );

  // A subcategory has no button of its own, so its name comes from its address.
  const pageName =
    SHOP_CATEGORIES.find((c) => c.id === category)?.label || category.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

  return (
    <div className="bg-[#F6F7F9] min-h-screen">
      <PageBanner
        cmsKey={category === 'all' ? 'shop_header' : undefined}
        title={pageName}
        crumbs={[{ label: pageName }]}
        image={SHOP_CATEGORIES.find((c) => c.id === category)?.image}
        images={(() => {
          const catBannerMap = {
            all: ['/assets/images/all-banner.jpg'],
            chicken: ['/assets/images/chicken-banner.jpg'],
            mutton: ['/assets/images/mutton-banner.jpg'],
            seafood: ['/assets/images/fish-banner.jpg'],
            fish: ['/assets/images/fish-banner.jpg'],
            prawns: ['/assets/images/fish-banner.jpg'],
            crabs: ['/assets/images/crabs-banner.jpg'],
            starters: ['/assets/images/starters-banner.jpg'],
            pickles: ['/assets/images/pickles-banner.jpg'],
            eggs: ['/assets/images/eggs-banner.jpg'],
            exotic: ['/assets/images/chicken-banner.jpg'],
            combos: ['/assets/images/all-banner.jpg'],
            boneless: ['/assets/images/boneless-banner.jpg'],
            'cold-cuts': ['/assets/images/starters-banner.jpg'],
          };
          const photo = SHOP_CATEGORIES.find((c) => c.id === category)?.image;
          return catBannerMap[category] || (photo && [photo]) || ['/assets/images/all-banner.jpg'];
        })()}
        imageAlt={SHOP_CATEGORIES.find((c) => c.id === category)?.label}
      />
      <CustomCmsSections pageSlug="shop" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
        {!canOrder && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <div>
              <strong>Browse-Only Mode:</strong> Verify a serviceable Hyderabad PIN code (`500001`–`500115`) to place your order.
            </div>
            <button
              type="button"
              onClick={() => setActiveModal('location')}
              className="px-4 py-2 rounded-full bg-[#D32323] text-white font-bold shrink-0"
            >
              Verify Hyderabad PIN
            </button>
          </div>
        )}

        {/* Horizontal Scrollable Category Pills with Live Counts */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {SHOP_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.id);
                  navigate(cat.id === 'all' ? '/shop' : `/shop/${cat.id}`);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition shrink-0 ${
                  active
                    ? 'bg-[#D32323] text-white border-[#D32323] shadow-sm'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-[#D32323]/40 hover:text-[#D32323]'
                }`}
              >
                <i className={`fa-solid ${cat.icon} text-[11px] ${active ? 'text-white' : cat.iconColor}`} aria-hidden="true" />
                <span>{cat.label}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${active ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-500'}`}>
                  {categoryCounts[cat.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Service Hold Notice */}
        {activeHold && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-extrabold text-amber-900 text-sm">
                <i className="fa-solid fa-clock mr-1.5" /> {activeHold.targetLabel}: {activeHold.state}
              </div>
              <p className="text-amber-800">{activeHold.reason}</p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!notifyContact.trim()) return;
                addNotifyRequest(activeHold.targetLabel, notifyContact.trim());
                setNotifyContact('');
              }}
              className="flex gap-2 shrink-0"
            >
              <input
                type="text"
                value={notifyContact}
                onChange={(e) => setNotifyContact(e.target.value)}
                placeholder="Phone / email for Notify Me"
                className="px-3 py-2 rounded-xl border border-amber-300 bg-white"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 text-white font-bold">
                Notify Me
              </button>
            </form>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Desktop Sticky Smart Filter Sidebar */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="bg-white rounded-3xl border border-stone-200/90 p-5 shadow-xs sticky top-[126px]">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-stone-100">
                <h2 className="font-black text-sm text-[#0d263a] inline-flex items-center gap-2">
                  <i className="fa-solid fa-sliders text-[#D32323]" />
                  <span>Smart Filters</span>
                </h2>
                {activeFilterChips.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FFF1F1] text-[#D32323] text-[10px] font-black">
                    {activeFilterChips.length} active
                  </span>
                )}
              </div>
              {renderFilterControls()}
            </div>
          </aside>

          {/* Main Product Results */}
          <div className="lg:col-span-9 space-y-4">
            {/* Top Results, Mobile Filter Trigger & Sort Bar */}
            <div className="bg-white rounded-2xl border border-stone-200/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(true)}
                  className="lg:hidden h-9 px-3.5 rounded-full bg-[#0d263a] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <i className="fa-solid fa-sliders text-[11px]" />
                  <span>Filters</span>
                  {activeFilterChips.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#D32323] text-white text-[10px]">
                      {activeFilterChips.length}
                    </span>
                  )}
                </button>
                <span className="text-xs font-extrabold text-[#0d263a]">
                  {filteredProducts.length} Fresh {filteredProducts.length === 1 ? 'Cut' : 'Cuts'}
                </span>
                {smartMatchMode && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold">
                    <i className="fa-solid fa-wand-magic-sparkles mr-1" />
                    {smartMatchMode === 'synonym' ? 'Smart Synonym Match' : 'Typo Auto-Corrected'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-stone-400 hidden sm:inline">Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-[#0d263a] outline-none focus:border-[#D32323]"
                >
                  <option value="relevance">Smart Relevance</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="rating">Customer Rating</option>
                  <option value="discount">Biggest Discount</option>
                </select>
              </div>
            </div>

            {/* Active Filter Chips */}
            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.clear}
                    className="px-3 py-1 rounded-full bg-[#FFF1F1] border border-[#D32323]/25 text-[#D32323] text-[11px] font-bold inline-flex items-center gap-1.5 hover:bg-[#D32323] hover:text-white transition"
                  >
                    <span>{chip.label}</span>
                    <i className="fa-solid fa-xmark text-[10px]" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-2.5 py-1 text-[11px] font-extrabold text-stone-500 hover:text-[#D32323] underline"
                >
                  Clear All
                </button>
              </div>
            )}

            {/* Empty State with Smart Recommendations */}
            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-8 text-center space-y-5">
                <div className="space-y-1.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#FFF1F1] text-[#D32323] mx-auto inline-flex items-center justify-center text-lg">
                    <i className="fa-solid fa-magnifying-glass" />
                  </div>
                  <h3 className="font-black text-base text-[#0d263a]">{catalog.length === 0 && catalogStatus !== 'ready' ? 'Loading products…' : 'No exact cuts match those filters'}</h3>
                  <p className="text-xs text-stone-500">Try clearing a filter or explore these trending cuts in Hyderabad:</p>
                </div>

                <div className="flex flex-wrap justify-center gap-1.5">
                  {TRENDING_SEARCHES.slice(0, 6).map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        resetAllFilters();
                        setSearchQuery(term);
                      }}
                      className="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-[#FFF1F1] hover:text-[#D32323] text-xs font-bold text-stone-700 transition"
                    >
                      {term}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="h-10 px-6 rounded-full bg-[#D32323] hover:bg-[#A91818] text-white text-xs font-extrabold transition"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredProducts.map((product) => {
                  const saved = wishlist.includes(product.id);
                  const cuts = getCompatibleCutsForProduct(product);
                  const seafood = isSeafoodCategory(product.category);
                  const isOutOfStock =
                    product.inStock === false ||
                    serviceHolds.some(
                      (h) =>
                        h.target === product.id &&
                        ['Temporarily Unavailable', 'Scheduled Hold', 'Maintenance'].includes(h.state)
                    );
                  const titleParts = getHighlightParts(product.name, searchQuery);

                  return (
                    <article key={product.id} className="shop-showcase-card flex flex-col">
                      <div className="h-48 shrink-0" aria-hidden="true" />
                      <div className="shop-showcase-photo">
                        <img
                          src={product.img.startsWith('http') || product.img.startsWith('/') ? product.img : `/${product.img}`}
                          alt={product.name}
                          loading="lazy"
                          className={isOutOfStock ? 'is-out-of-stock' : ''}
                        />
                        <div onClick={() => navigate(`/product/${product.id}`)} className="shop-showcase-overlay">
                          <span className="shop-showcase-overlay-name">{product.name}</span>
                          <div className="w-full flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="shop-showcase-overlay-price">₹{product.price}</span>
                              {isOutOfStock && (
                                <span className="px-2 py-0.5 rounded bg-[#0d263a]/90 border border-white/25 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                                  Out of Stock
                                </span>
                              )}
                            </div>
                            {isOutOfStock ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  addNotifyRequest(product.name, user?.phone || user?.email || 'your mobile/email');
                                }}
                                className="shop-showcase-cart-btn"
                                aria-label={`Notify me when ${product.name} is back in stock`}
                              >
                                <i className="fa-regular fa-bell text-base" aria-hidden="true" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  addToCart(product);
                                }}
                                className="shop-showcase-cart-btn"
                                aria-label={`Add ${product.name} to cart`}
                              >
                                <i className="fa-solid fa-cart-plus text-base" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWishlist(product.id);
                        }}
                        className={`absolute top-3 right-3 z-20 w-8 h-8 rounded-full flex items-center justify-center shadow ${
                          saved ? 'bg-[#D32323] text-white' : 'bg-white/95 text-stone-700 hover:text-[#D32323]'
                        }`}
                        aria-label={`Save ${product.name}`}
                      >
                        <i className={saved ? 'fa-solid fa-heart text-xs' : 'fa-regular fa-heart text-xs'} />
                      </button>

                      <span
                        className={`absolute top-3 left-3 z-20 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          isOutOfStock
                            ? 'bg-[#0d263a] text-white border border-red-400/50'
                            : seafood
                            ? 'bg-sky-600 text-white'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {isOutOfStock ? 'Out of Stock' : seafood ? 'Seafood Pre-Book' : '180-Min Same Day'}
                      </span>

                      <div className="shop-showcase-info p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-center justify-between text-[11px] text-stone-500 font-bold">
                            <span className="uppercase">{product.category} • {product.sku}</span>
                            <span className="text-amber-500">★ {product.rating || 4.8}</span>
                          </div>
                          <h3
                            onClick={() => navigate(`/product/${product.id}`)}
                            className="mt-1 font-extrabold text-base text-[#0d263a] cursor-pointer hover:text-[#D32323]"
                          >
                            {titleParts.map((pt, i) =>
                              pt.hit ? (
                                <mark key={i} className="bg-rose-100 text-[#D32323] rounded px-0.5">
                                  {pt.text}
                                </mark>
                              ) : (
                                <span key={i}>{pt.text}</span>
                              )
                            )}
                          </h3>
                          <p className="mt-1 text-xs text-stone-500 line-clamp-2">{product.desc}</p>
                          {cuts.length > 0 && (
                            <div className="mt-2 text-[11px] text-stone-500">{cuts.length} cutting styles available</div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
                          <div className="whitespace-nowrap shrink-0">
                            <span className="text-lg font-black text-[#D32323]">₹{product.price}</span>
                            {Number(product.regularPrice) > Number(product.price) && (
                              <span className="text-xs text-stone-400 line-through ml-1.5">₹{product.regularPrice}</span>
                            )}
                            <span className="text-xs text-stone-500 ml-1">/ {product.unit}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => navigate(`/product/${product.id}`)}
                              className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold whitespace-nowrap transition"
                            >
                              Details
                            </button>
                            {isOutOfStock ? (
                              <button
                                type="button"
                                onClick={() => addNotifyRequest(product.name, user?.phone || user?.email || 'your mobile/email')}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-bold whitespace-nowrap transition"
                              >
                                Notify Me
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => addToCart(product)}
                                className="px-3 py-1.5 rounded-lg bg-[#D32323] hover:bg-[#A91818] text-white text-xs font-bold whitespace-nowrap transition"
                              >
                                + Add
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Slide-Up Smart Filter Drawer */}
      {mobileFilterOpen && (
        <div className="lg:hidden fixed inset-0 z-[1560] flex items-end bg-[#0d263a]/55 backdrop-blur-xs" role="dialog" aria-modal="true">
          <div className="fixed inset-0" onClick={() => setMobileFilterOpen(false)} />
          <div className="relative z-10 w-full max-h-[84vh] bg-white rounded-t-3xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
              <h3 className="font-black text-base text-[#0d263a] inline-flex items-center gap-2">
                <i className="fa-solid fa-sliders text-[#D32323]" />
                <span>Smart Filters</span>
              </h3>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="w-8 h-8 rounded-full bg-stone-100 text-stone-600 inline-flex items-center justify-center"
                aria-label="Close filters"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{renderFilterControls()}</div>
            <div className="p-4 border-t border-stone-200 bg-white">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="w-full h-11 rounded-full bg-[#D32323] text-white font-extrabold text-sm shadow-md"
              >
                Show {filteredProducts.length} Fresh Cuts
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
