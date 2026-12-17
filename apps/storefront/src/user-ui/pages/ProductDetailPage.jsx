'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import {
  getCompatibleCutsForProduct,
  getWeightVariantsForProduct,
  isSeafoodCategory,
} from '../data/storefrontData';
import { useStore } from '../context/StoreContext';
import { useProductReviews } from '../utils/useProductReviews';

const PRODUCT_PROFILES = {
  p1: {
    cut: 'Bone-in biryani pieces',
    description: 'Goat pieces trimmed for Hyderabadi dum biryani. The bone-in pieces also work well in slow-cooked mutton gravies.',
    preparation: 'Trimmed into bone-in pieces for biryani or slow cooking.',
  },
  p2: {
    cut: 'Whole fillets',
    description: 'Our boneless, skinless chicken breast fillets are lean and trimmed for easy preparation. We cut them to your chosen style after you order. Choose whole fillets for grilling, butterfly cuts for pan-searing, or tikka cubes for skewers. Thin strips cook quickly in stir-fries, curry pieces work well in gravies, and minced breast is ideal for kebabs.',
    preparation: 'Cut after you order, in your selected style.',
  },
  p3: {
    cut: 'Whole-slice center steaks',
    description: 'Descaled center slices of seer fish, also called Vanjaram or king fish. The steak shape works well for coating with masala and shallow-frying.',
    preparation: 'Descaled and cut into center steaks.',
  },
  p4: {
    cut: 'Peeled and deveined, tails on',
    description: 'Cleaned white tiger prawns with the tails left on. Use them in prawn masala or leave the tails on for skewers and tempura.',
    preparation: 'Shells peeled and veins removed. Tails are left on.',
  },
  p5: {
    cut: 'Freshwater fish steaks',
    description: 'Murrel, known locally as Korameenu, comes sliced into steaks. Its firm flesh suits Telangana-style pulusu and masala fry.',
    preparation: 'Cut across the fish into steaks.',
  },
  p6: {
    cut: 'Dressed quail, sold as a four-bird pack',
    description: 'Dressed quail (Battay) for roasting or making a spiced curry. Each pack contains four birds.',
    preparation: 'Supplied dressed as a four-bird pack.',
  },
  p7: {
    cut: 'Cleaned boti and liver pieces',
    description: 'A mixed pack of cleaned goat boti and liver pieces for Hyderabadi boti curry. The mix gives you both cuts in one pack.',
    preparation: 'Cleaned boti and liver are cut and packed together.',
  },
  p8: {
    cut: 'Country chicken curry pieces',
    description: 'Natu Kodi country chicken cut into curry pieces. Its firmer texture suits slow-cooked gravies and Telangana-style pulusu.',
    preparation: 'Country chicken cut into curry pieces.',
  },
  p9: {
    cut: 'Whole cleaned mud crab',
    description: 'Whole mud crabs supplied cleaned and shell-on. Use them in crab masala or a pepper roast.',
    preparation: 'Cleaned and supplied whole with the shell on.',
  },
  p10: {
    cut: 'Breaded chicken breast strips',
    description: 'Chicken breast strips coated in seasoned panko crumbs. Cook before serving and pair with a dip or use in wraps.',
    preparation: 'Breast strips are coated in seasoned panko. Cook before serving.',
  },
  p11: {
    cut: 'Boneless mutton pieces in pickle',
    description: 'Hyderabadi-style pickle made with boneless mutton pieces and gingelly oil. Serve a small spoonful alongside rice, dal or flatbread.',
    preparation: 'Boneless mutton pieces are prepared in a spiced gingelly-oil pickle.',
  },
  p12: {
    cut: 'Six brown eggs in the shell',
    description: 'A six-egg pack of brown farm eggs. Use them for everyday breakfasts, egg curry or baking.',
    preparation: 'Packed as six eggs in the shell.',
  },
};

const CUTTING_STYLE_SVG_PATHS = [
  [/whole\s*fillets?/i, 'M4 16Q2 11 10 5Q17 1 20 7Q22 15 13 19Q7 22 4 16Z'],
  [/butterfly/i, 'M12 17Q3 20 3 10Q3 3 11 9L12 12L13 9Q21 3 21 10Q21 20 12 17Z'],
  [/thin\s*slices?/i, 'M4 16L13 4M8 19L17 7M12 21L21 9'],
  [/stir-?fry/i, 'M3 6L17 3L18 6L4 9ZM5 13L19 10L20 13L6 16ZM7 20L21 17'],
  [/curry/i, 'M3 5L10 4L11 11L4 12ZM14 6L20 8L18 14L12 12ZM8 15L14 16L13 21L6 20Z'],
  [/tikka|cubes?/i, 'M4 7L12 3L20 7L12 11ZM4 7V16L12 21L20 16V7M12 11V21'],
  [/small\s*dice/i, 'M3 4H9V10H3ZM14 4H20V10H14ZM3 14H9V20H3ZM14 14H20V20H14Z'],
  [/keema|minced/i, 'M3 7Q6 3 9 7T15 7T21 7M3 12Q6 8 9 12T15 12T21 12M3 17Q6 13 9 17T15 17T21 17'],
  [/bengali/i, 'M4 12C4 6 8 3 12 3s8 3 8 9-4 9-8 9-8-3-8-9ZM8 7Q6 12 8 17M16 7Q18 12 16 17M11 12h2'],
  [/boneless/i, 'M7 8a2.5 2.5 0 1 1 1-4 2.5 2.5 0 0 1 3 3l6 6a2.5 2.5 0 0 1 3 3 2.5 2.5 0 1 1-4 1L7 8ZM4 20 20 4'],
  [/normal/i, 'M3 16 16 3h5v4L9 19H3ZM9 19l-2 2H3v-2'],
  [/no\s*tail/i, 'M4 15c2 4 8 5 12 1 2-2 2-5 0-7L8 4M7 12l3 3m2-5 3 3M17 4l4 4m0-4-4 4'],
  [/thirds|1\/3/i, 'M3 7h18v10H3zM9 7v10m6-10v10'],
  [/skinless/i, 'M4 17c0-5 3-9 8-10 4-1 7 0 8 3s-1 7-5 8c-4 1-7 1-11-1ZM8 14c3 1 7 0 9-2'],
  [/with\s*skin/i, 'M4 6h16v12H4zM4 10q2 4 4 0 2 4 4 0 2 4 4 0 2 4 4 0M4 14q2 4 4 0 2 4 4 0 2 4 4 0 2 4 4 0'],
  [/head\s*remov/i, 'M3 12q4-5 9-4v8q-5 1-9-4ZM12 8l4 1 4-3v12l-4-3-4 1M12 4v2m0 12v2M7 12h.1'],
  [/strip|lengthwise|lines/i, 'M4 7l15-4 1 3-15 4zM4 13l15-4 1 3-15 4zM4 19l15-4 1 3-15 4z'],
  [/devein/i, 'M4 15c1 5 9 6 13 1 3-4 1-9-4-10L6 4M7 14c2 2 5 2 8-1M8 7l1 1m2 1 1 1'],
  [/slice|steak/i, 'M4 15l6-9 10 3-6 9zM4 15v3l10 3 6-9V9M14 18v3'],
];

function getCutSvgPath(label) {
  return (
    CUTTING_STYLE_SVG_PATHS.find(([pattern]) => pattern.test(String(label || '')))?.[1] ||
    'M4 7L12 3L20 7L12 11ZM4 7V16L12 21L20 16V7M12 11V21'
  );
}

function CutStyleIcon({ label }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-5 h-5 shrink-0 text-[#D32323]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={getCutSvgPath(label)} />
    </svg>
  );
}

function getNutritionHighlights(product) {
  if (!product) return [];
  const cat = String(product.category || '').toLowerCase();
  if (cat === 'pickles') {
    return ['Check serving size', 'Check calories', 'Check sodium', 'Check total fat', 'Check protein per serving'];
  }
  if (cat === 'starters') {
    return ['Protein from chicken', 'Check sodium', 'Check total fat', 'Check serving size', 'Check allergen label'];
  }
  if (product.id === 'p12' || cat === 'eggs' || /egg/i.test(product.name || '')) {
    return ['Protein', 'Choline', 'Vitamin B12', 'Fat in the yolk', 'Serving varies by egg size'];
  }
  if (product.id === 'p2') {
    return ['Protein', 'Vitamin B12', 'Choline', 'Lean cut', 'Skinless breast'];
  }
  if (['fish', 'freshwater', 'seafood', 'prawns', 'crabs'].includes(cat)) {
    return ['Protein', 'Vitamin B12', 'Choline', 'Omega-3 content varies', 'Serving size affects totals'];
  }
  if (['chicken', 'mutton', 'exotic'].includes(cat)) {
    return ['Protein', 'Vitamin B12', 'Choline', 'Fat varies by cut', 'Serving size affects totals'];
  }
  return ['Check serving size', 'Check calories', 'Check sodium', 'Check total fat', 'Check protein per serving'];
}

export default function ProductDetailPage({ productId }) {
  const {
    catalog,
    catalogStatus,
    cart,
    navigate,
    addToCart,
    wishlist,
    toggleWishlist,
    serviceHolds,
    addNotifyRequest,
    trackEvent,
    canOrder,
    setActiveModal,
    notifyToast,
  } = useStore();

  const product = useMemo(
    () => catalog.find((p) => p.id === productId || p.slug === productId || p.productId === productId),
    [catalog, productId]
  );

  const variants = useMemo(() => (product ? getWeightVariantsForProduct(product) : []), [product]);
  const cutOptions = useMemo(() => getCompatibleCutsForProduct(product), [product]);
  const currentId = product?.id;
  const { reviews, sendReview } = useProductReviews(product?.productId);

  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [selectedCutIdx, setSelectedCutIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState('description');
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [notifyContact, setNotifyContact] = useState('');
  const [activeSlide, setActiveSlide] = useState(0);
  const [isCutOpen, setIsCutOpen] = useState(false);
  const [reviewSeed, setReviewSeed] = useState(0);
  const [upsellPaused, setUpsellPaused] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const upsellRef = useRef(null);
  const tabsRef = useRef(null);

  useEffect(() => {
    const el = upsellRef.current;
    if (!el || upsellPaused) return;
    const id = window.setInterval(() => {
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: 300, behavior: 'smooth' });
      }
    }, 2800);
    return () => window.clearInterval(id);
  }, [upsellPaused]);

  useEffect(() => {
    setActiveSlide(0);
    setIsCutOpen(false);
    setSelectedCutIdx(0);
  }, [productId]);

  useEffect(() => {
    if (!product) return;
    setSelectedVariantId((variants.find((v) => v.label === product.unit) || variants[0])?.id || null);
    setSelectedCutIdx(0);
    setIsCutOpen(false);
    setQty(1);
    trackEvent('view_item', { id: product.id, name: product.name, category: product.category });
    // Only for another product: a price update must not undo the customer's choices.
  }, [currentId, trackEvent]);

  const upsells = useMemo(() => {
    if (!product) return [];
    const picked = (product.upsells || [])
      .map((id) => catalog.find((p) => p.id === id))
      .filter((p) => p && p.id !== product.id && p.inStock !== false);
    const seen = new Set([product.id, ...picked.map((p) => p.id)]);
    const others = catalog.filter((p) => !seen.has(p.id) && p.inStock !== false);
    const related = others.filter(
      (p) => p.category === product.category || ['pickles', 'starters', 'combos'].includes(p.category)
    );
    return [...new Set([...picked, ...related, ...others])].slice(0, 12);
  }, [catalog, product]);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto p-10 text-center space-y-4">
        <p className="font-bold text-stone-700">
          {catalogStatus === 'ready' ? 'This product is not available any more.' : 'Loading product details…'}
        </p>
        {catalogStatus === 'ready' && (
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-5 py-2.5 rounded-full bg-[#D32323] text-white text-xs font-extrabold"
          >
            See all products
          </button>
        )}
      </div>
    );
  }

  const profile = PRODUCT_PROFILES[product.id] || {};
  const activeVariant = variants.find((v) => v.id === selectedVariantId) || variants[0];
  const activeCut = cutOptions[selectedCutIdx] || cutOptions[0] || null;
  const variantPrice = activeVariant?.price ?? product.price;
  const cutSurcharge = activeCut ? activeCut.surcharge : 0;
  const unitTotal = variantPrice + cutSurcharge;
  const baseRegularPrice = activeVariant?.regularPrice > variantPrice ? activeVariant.regularPrice + cutSurcharge : 0;
  const discountPct = baseRegularPrice > unitTotal
    ? Math.round(((baseRegularPrice - unitTotal) / baseRegularPrice) * 100)
    : 0;
  const qtyInCart = (cart || [])
    .filter((c) => c.id === product.id || c.name === product.name)
    .reduce((sum, c) => sum + (Number(c.qty) || 1), 0);
  const isSeafood = isSeafoodCategory(product.category);
  const saved = wishlist.includes(product.id);
  const nutritionItems = product.nutrition?.length ? product.nutrition : getNutritionHighlights(product);
  const profileDescription = product.description || profile.description || product.desc;
  const profilePreparation =
    selectedCutIdx > 0 && activeCut
      ? `Selected cutting style: ${activeCut.label}.`
      : product.preparation || profile.preparation || product.desc;

  const blockingHold =
    serviceHolds.find(
      (h) =>
        (h.target === product.category || h.target === product.id) &&
        ['Temporarily Unavailable', 'Scheduled Hold', 'Maintenance'].includes(h.state)
    ) ||
    (product.inStock === false
      ? {
          state: 'Out of Stock',
          reason: 'This cut is currently sold out for today’s batch. Enter your phone or email below for an instant restock alert.',
        }
      : null);

  const imgSrc = product.img.startsWith('http') || product.img.startsWith('/') ? product.img : `/${product.img}`;

  const categorySlideMap = {
    chicken: ['/assets/images/chicken-fresh-poster.jpg', '/assets/images/explore-chicken.jpg'],
    mutton: ['/assets/images/mutton-fresh-poster.jpg', '/assets/images/explore-mutton.jpg'],
    fish: ['/assets/images/fish-fresh-poster.jpg', '/assets/images/explore-fresh-water-fish.jpg'],
    seafood: ['/assets/images/fish-fresh-poster.jpg', '/assets/images/explore-sea-food.jpg'],
    prawns: ['/assets/images/prawns-fresh-poster.jpg', '/assets/images/explore-prawns.jpg'],
    crabs: ['/assets/images/fish-fresh-poster.jpg', '/assets/images/explore-crabs.jpg'],
    starters: ['/assets/images/ready-to-cook-fresh-poster.jpg', '/assets/images/explore-ready-to-cook.jpg'],
    pickles: ['/assets/images/pickles-fresh-poster.jpg', '/assets/images/explore-pickles.jpg'],
  };
  const extraSlides = categorySlideMap[String(product.category || '').toLowerCase()] || [
    '/assets/images/chicken-fresh-poster.jpg',
    '/assets/images/order-steps-fitted.jpg',
  ];
  // The shop's own photos; general category photos only while there is just one.
  const slides = [imgSrc, ...(product.gallery?.length ? product.gallery : extraSlides)];

  return (
    <div className="bg-[#F6F8FB]">
      <PageBanner
        title={product.name}
        crumbs={[
          { label: 'Shop', path: '/shop' },
          { label: product.category, path: `/shop/${product.category}` },
          { label: product.name },
        ]}
        image={(() => {
          const cat = String(product.category || '').toLowerCase();
          const map = {
            chicken: '/assets/images/chicken-banner.jpg',
            mutton: '/assets/images/mutton-banner.jpg',
            fish: '/assets/images/fish-banner.jpg',
            seafood: '/assets/images/fish-banner.jpg',
            prawns: '/assets/images/fish-banner.jpg',
            crabs: '/assets/images/crabs-banner.jpg',
            starters: '/assets/images/starters-banner.jpg',
            pickles: '/assets/images/pickles-banner.jpg',
            eggs: '/assets/images/eggs-banner.jpg',
            exotic: '/assets/images/chicken-banner.jpg',
            combos: '/assets/images/all-banner.jpg',
          };
          return map[cat] || '/assets/images/all-banner.jpg';
        })()}
        imageAlt={product.name}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-9 space-y-8 sm:space-y-10">
        {/* Compact Quick Back + Freshness Promise Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate(`/shop/${product.category}`)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-[#0d263a]/12 text-xs font-extrabold text-[#0d263a] hover:border-[#D32323] hover:text-[#D32323] shadow-2xs transition"
          >
            <i className="fa-solid fa-arrow-left text-[11px]" aria-hidden="true" />
            <span className="capitalize">Back to {product.category}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#0d263a]">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#0d263a]/10 shadow-2xs">
              <i className="fa-solid fa-snowflake text-[#D32323]" aria-hidden="true" />
              0–4°C Chilled Pack
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#0d263a]/10 shadow-2xs">
              <i className="fa-solid fa-check-double text-[#D32323]" aria-hidden="true" />
              Net Weight After Cleaning
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 xl:gap-9 items-start">
          {/* Left Sticky Gallery + Cold-Chain Trust Micro-Grid */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            <div className="rounded-[28px] bg-white p-3 border border-[#0d263a]/10 shadow-[0_16px_40px_rgba(13,38,58,0.08)] space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-[#eef2f6] aspect-[4/3] sm:aspect-square group">
                <div
                  className="flex h-full transition-transform duration-500 ease-out"
                  style={{ transform: `translateX(-${activeSlide * 100}%)` }}
                >
                  {slides.map((src, idx) => (
                    <img
                      key={`${product.id}-slide-${idx}`}
                      src={src}
                      alt={`${product.name} view ${idx + 1}`}
                      className={`w-full h-full object-cover shrink-0 ${
                        idx === 0 && product.inStock === false ? 'grayscale contrast-105 brightness-90' : ''
                      }`}
                    />
                  ))}
                </div>

                {/* Top Left Status Pill */}
                <span className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D32323] text-white text-[11px] font-extrabold uppercase tracking-wider shadow-md">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
                  {isSeafood ? 'Coastal Catch' : 'Fresh Cut to Order'}
                </span>

                <button
                  type="button"
                  onClick={() => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 hover:bg-[#D32323] text-[#0d263a] hover:text-white shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
                  aria-label="Previous slide"
                >
                  <i className="fa-solid fa-chevron-left text-xs" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 hover:bg-[#D32323] text-[#0d263a] hover:text-white shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
                  aria-label="Next slide"
                >
                  <i className="fa-solid fa-chevron-right text-xs" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className={`absolute top-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-105 ${
                    saved ? 'bg-[#D32323] text-white' : 'bg-white text-[#0d263a] hover:text-[#D32323]'
                  }`}
                  aria-label="Toggle wishlist"
                >
                  <i className={saved ? 'fa-solid fa-heart' : 'fa-regular fa-heart'} />
                </button>
                <span className="absolute bottom-3.5 left-3.5 px-3 py-1 rounded-full bg-[#0d263a]/85 backdrop-blur-xs text-white text-[11px] font-bold">
                  SKU: {product.sku}
                </span>
                <div className="absolute bottom-3.5 right-3.5 flex items-center gap-1.5 bg-[#0d263a]/65 backdrop-blur-xs px-2.5 py-1.5 rounded-full">
                  {slides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      className={`h-2 rounded-full transition-all ${
                        activeSlide === idx ? 'w-5 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
                      }`}
                      aria-label={`Go to slide ${idx + 1}`}
                    />
                  ))}
                </div>
              </div>

              <div className={`grid gap-2.5 ${slides.length >= 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
                {slides.map((src, idx) => (
                  <button
                    key={`${product.id}-thumb-${idx}`}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    className={`rounded-xl overflow-hidden border-2 aspect-[4/3] transition-all ${
                      activeSlide === idx
                        ? 'border-[#D32323] ring-2 ring-[#D32323]/20 shadow-sm'
                        : 'border-stone-200 opacity-75 hover:opacity-100 hover:border-[#0d263a]/40'
                    }`}
                  >
                    <img src={src} alt={`${product.name} thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            {/* Freshness & Sourcing Assurance Strip */}
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { icon: 'fa-shield-halved', title: '100% Halal', sub: 'FSSAI Certified' },
                { icon: 'fa-scissors', title: 'Cut Fresh', sub: 'After Your Order' },
                { icon: 'fa-temperature-low', title: '0–4°C Pack', sub: 'Vacuum Sealed' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white border border-[#0d263a]/10 p-3 text-center shadow-2xs"
                >
                  <span className="w-8 h-8 mx-auto rounded-xl bg-[#FFF1F1] text-[#D32323] inline-flex items-center justify-center text-xs mb-1.5">
                    <i className={`fa-solid ${item.icon}`} aria-hidden="true" />
                  </span>
                  <div className="text-[11px] font-black text-[#0d263a] leading-tight">{item.title}</div>
                  <div className="text-[10px] font-semibold text-stone-500 mt-0.5">{item.sub}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Configurator */}
          <div className="lg:col-span-7 bg-white rounded-[28px] border border-[#0d263a]/10 p-5 sm:p-8 space-y-6 shadow-[0_18px_46px_rgba(13,38,58,0.08)]">
            {/* Top Category, Delivery Window & Ratings Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#FFF1F1] border border-[#D32323]/20 text-[#D32323] text-[11px] font-extrabold uppercase tracking-wider">
                {product.category}
              </span>
              {isSeafood ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0d263a] text-white text-[11px] font-bold">
                  <i className="fa-regular fa-clock text-[#ffd666]" aria-hidden="true" />
                  Before 10 PM → 8 AM–12 PM Tomorrow
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                  <i className="fa-solid fa-bolt text-emerald-600" aria-hidden="true" />
                  Hyderabad Express • 90–180 Mins
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveTab('reviews');
                  tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="ml-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F9FC] border border-[#0d263a]/10 text-xs font-extrabold text-[#0d263a] hover:border-[#D32323] transition"
              >
                <i className="fa-solid fa-star text-[#ffb703] text-[11px]" aria-hidden="true" />
                <span>{reviews.length ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1) : 'New'}</span>
                <span className="text-stone-500 font-semibold">({reviews.length} review{reviews.length === 1 ? '' : 's'})</span>
              </button>
            </div>

            {/* Product Title + Dynamic Price Banner */}
            <div className="space-y-3">
              <div>
                <h2 className="text-2xl sm:text-[2rem] font-black text-[#0d263a] tracking-tight leading-tight">
                  {product.name}
                </h2>
                {profile.cut && (
                  <p className="text-xs sm:text-sm font-semibold text-stone-500 mt-1">
                    {profile.cut} &bull; {isSeafood ? 'Fresh Coastal & River Sourcing' : '100% Antibiotic-Free Fresh Cut'}
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-[#F7F9FC] border border-[#0d263a]/10 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-3xl font-black text-[#D32323] tracking-tight">₹{unitTotal}</span>
                  {baseRegularPrice > unitTotal && (
                    <del className="text-sm text-stone-400 font-bold">₹{baseRegularPrice}</del>
                  )}
                  <span className="text-xs font-extrabold text-[#0d263a]">
                    / {activeVariant?.label || product.unit}
                  </span>
                  {discountPct > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#D32323] text-white text-[10px] font-extrabold uppercase tracking-wider">
                      Save {discountPct}%
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {qtyInCart > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-[#FFF1F1] border border-[#D32323]/25 text-[#D32323] text-[11px] font-extrabold">
                      {qtyInCart} in Cart
                    </span>
                  )}
                  <span className="text-[11px] font-bold text-stone-500">Incl. of all taxes</span>
                </div>
              </div>
            </div>

            {blockingHold && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-2 text-xs">
                <div className="font-extrabold text-amber-900">{blockingHold.state}: {blockingHold.reason}</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={notifyContact}
                    onChange={(e) => setNotifyContact(e.target.value)}
                    placeholder="Phone / email for Notify Me"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (notifyContact.trim()) {
                        addNotifyRequest(product.name, notifyContact.trim());
                        setNotifyContact('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold"
                  >
                    Notify Me
                  </button>
                </div>
              </div>
            )}

            {/* Weight Selector */}
            {variants.length > 1 && (() => {
              const getPackMeta = (v) => {
                const saving = v.regularPrice > v.price ? Math.round((1 - v.price / v.regularPrice) * 100) : 0;
                return {
                  serves: v.grams && /\d\s*k?g$/i.test(v.label) ? `₹${Math.round((v.price * 100) / v.grams)} / 100 g` : '',
                  badge: !v.inStock ? 'Out of stock' : saving > 0 ? `Save ${saving}%` : null,
                  tone: v.inStock ? 'red' : 'navy',
                };
              };
              const activeMeta = activeVariant ? getPackMeta(activeVariant) : null;

              return (
                <div className="rounded-2xl bg-[#F7F9FC] border border-[#0d263a]/10 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[#0d263a]">
                      <i className="fa-solid fa-weight-scale text-[#D32323]" aria-hidden="true" />
                      <span>Select Pack Weight</span>
                    </div>
                    {activeVariant && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#D32323]/20 text-[11px] font-extrabold text-[#0d263a] shadow-2xs">
                        <span className="text-[#D32323]">{activeVariant.label}</span>
                        {activeMeta?.serves && (
                          <>
                            <span className="text-stone-300">&bull;</span>
                            <span className="text-stone-600 font-bold">{activeMeta.serves}</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {variants.map((v) => {
                      const active = activeVariant?.id === v.id;
                      const meta = getPackMeta(v);

                      return (
                        <button
                          key={v.id}
                          type="button"
                          disabled={!v.inStock}
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`disabled:opacity-55 disabled:cursor-not-allowed group relative rounded-2xl p-3.5 text-left flex flex-col justify-between overflow-hidden transition-all duration-200 ${
                            active
                              ? 'bg-white border-2 border-[#D32323] shadow-[0_10px_24px_rgba(211,35,35,0.14)] -translate-y-0.5'
                              : 'bg-white border border-[#0d263a]/12 hover:border-[#D32323]/50 hover:-translate-y-0.5 hover:shadow-md'
                          }`}
                        >
                          {/* Top accent strip */}
                          <span
                            aria-hidden="true"
                            className={`absolute inset-x-0 top-0 h-1 transition-opacity ${
                              active
                                ? 'bg-[#D32323] opacity-100'
                                : 'bg-[#0d263a]/20 opacity-0 group-hover:opacity-100'
                            }`}
                          />

                          <div className="flex items-start justify-between gap-1.5 pt-0.5">
                            <div className="min-w-0">
                              <div className="text-sm font-black text-[#0d263a] leading-tight">
                                {v.label}
                              </div>
                              {meta.badge && (
                                <span
                                  className={`mt-1 inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider ${
                                    meta.tone === 'red'
                                      ? 'bg-[#FFF1F1] text-[#D32323] border border-[#D32323]/20'
                                      : 'bg-[#0d263a]/8 text-[#0d263a]'
                                  }`}
                                >
                                  {meta.badge}
                                </span>
                              )}
                            </div>

                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 border transition-colors ${
                                active
                                  ? 'bg-[#D32323] border-[#D32323] text-white'
                                  : 'bg-white border-stone-300 group-hover:border-[#D32323]/50'
                              }`}
                            >
                              {active && <i className="fa-solid fa-check text-[9px]" />}
                            </span>
                          </div>

                          <div className="mt-3 pt-2 border-t border-stone-100 flex flex-wrap items-baseline justify-between gap-x-1">
                            <span
                              className={`text-base font-black tracking-tight ${
                                active ? 'text-[#D32323]' : 'text-[#0d263a]'
                              }`}
                            >
                              ₹{v.price}
                            </span>
                            <span className="text-[10px] font-semibold text-stone-500 truncate">
                              {meta.serves}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Cutting Style + Primary Purchase Dock */}
            <div className="space-y-4">
              {cutOptions.length > 0 ? (
                <div className="rounded-2xl bg-[#F7F9FC] border border-[#0d263a]/10 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#0d263a]">
                      Choose Your Cutting Style
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-[11px] font-extrabold text-emerald-700 whitespace-nowrap shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                      Cut to Order
                    </span>
                  </div>
                  {activeCut && (
                    <button
                      type="button"
                      onClick={() => setIsCutOpen((o) => !o)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#0d263a]/15 bg-white shadow-2xs flex items-center justify-between gap-3 text-sm font-bold hover:border-[#D32323] transition-all"
                      aria-expanded={isCutOpen}
                    >
                      <span className="inline-flex items-center gap-2.5 text-[#0d263a] min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-[#FFF1F1] border border-[#D32323]/15 flex items-center justify-center shrink-0">
                          <CutStyleIcon label={activeCut.label} />
                        </span>
                        <span className="truncate font-extrabold">{activeCut.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-2.5 text-[#D32323] font-extrabold shrink-0">
                        <span className="px-2.5 py-1 rounded-lg bg-[#FFF1F1] text-xs font-black">
                          ₹{variantPrice + (activeCut.surcharge || 0)}
                        </span>
                        <i
                          className={`fa-solid fa-chevron-down text-xs text-[#0d263a]/60 transition-transform duration-200 ${
                            isCutOpen ? 'rotate-180 text-[#D32323]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  )}
                  {isCutOpen && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {cutOptions.map((cut, idx) => {
                        const active = selectedCutIdx === idx;
                        const cutPrice = variantPrice + (cut.surcharge || 0);
                        return (
                          <button
                            key={cut.id}
                            type="button"
                            onClick={() => {
                              setSelectedCutIdx(idx);
                              setIsCutOpen(false);
                            }}
                            className={`px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-all ${
                              active
                                ? 'border-[#D32323] bg-white ring-2 ring-[#D32323]/20 shadow-xs'
                                : 'border-stone-200 bg-white/90 hover:border-[#D32323]/55'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2.5 min-w-0">
                              <span className="w-8 h-8 rounded-xl bg-[#FFF1F1] flex items-center justify-center shrink-0">
                                <CutStyleIcon label={cut.label} />
                              </span>
                              <span className="text-xs font-bold text-[#0d263a] truncate">{cut.label}</span>
                            </span>
                            <span className="text-xs font-black text-[#D32323] shrink-0">₹{cutPrice}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-[#F7F9FC] border border-[#0d263a]/10 text-xs font-semibold text-[#0d263a]">
                  Pre-packed SKU ({product.unit}) — hygienically sealed at source for peak flavour.
                </div>
              )}

              {!canOrder && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs flex flex-wrap items-center justify-between gap-2 text-amber-950">
                  <span><strong>Browse-Only Mode:</strong> Ordering is enabled only for Hyderabad PIN codes (500001–500115).</span>
                  <button type="button" onClick={() => setActiveModal('location')} className="px-3.5 py-1.5 rounded-xl bg-[#D32323] text-white font-extrabold">
                    Enter Hyderabad PIN
                  </button>
                </div>
              )}

              {/* Primary Action Bar (Packs Quantity + Add to Cart + Wishlist) */}
              <div className="rounded-2xl bg-[#0d263a]/[0.03] border border-[#0d263a]/10 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-[0.12em] text-[#0d263a]">
                  <span>Packs Quantity</span>
                  <span className="text-[#D32323]">Total: ₹{unitTotal * qty}</span>
                </div>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
                  <div className="order-1 inline-flex items-center border border-[#0d263a]/15 bg-white rounded-xl overflow-hidden h-12 shrink-0 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      disabled={qty <= 1}
                      className="w-10 h-full font-black text-base text-[#D32323] bg-[#FFF5F5] hover:bg-[#ffe3e3] disabled:opacity-40 transition"
                      aria-label="Remove one pack"
                    >
                      −
                    </button>
                    <span className="w-11 text-center font-black text-sm text-[#0d263a]">{qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(20, q + 1))}
                      disabled={qty >= 20}
                      className="w-10 h-full font-black text-base text-[#D32323] bg-[#FFF5F5] hover:bg-[#ffe3e3] disabled:opacity-40 transition"
                      aria-label="Add one pack"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(blockingHold)}
                    onClick={() => {
                      const added = addToCart({
                        id: product.id,
                        name: product.name,
                        img: product.img,
                        weight: activeVariant?.label || product.unit,
                        cut: activeCut?.label || null,
                        qty,
                      });
                      if (added) navigate('/cart');
                    }}
                    className="order-3 sm:order-2 basis-full sm:basis-auto sm:flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#D32323] hover:bg-[#b51b1b] disabled:bg-stone-300 text-white font-extrabold text-sm leading-tight whitespace-nowrap shadow-lg shadow-[#D32323]/25 inline-flex items-center justify-center gap-2.5 transition-all"
                  >
                    <i className="fa-solid fa-bag-shopping text-sm shrink-0" aria-hidden="true" />
                    <span>
                      {blockingHold
                        ? 'Out of Stock'
                        : canOrder
                        ? `Add to Cart • ₹${unitTotal * qty}`
                        : `Check Hyderabad PIN • ₹${unitTotal * qty}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                    className={`order-2 sm:order-3 ml-auto sm:ml-0 w-12 h-12 rounded-xl border inline-flex items-center justify-center shrink-0 transition ${
                      saved
                        ? 'bg-[#FFF1F1] border-[#D32323] text-[#D32323]'
                        : 'bg-white border-[#0d263a]/15 text-[#0d263a] hover:border-[#D32323] hover:text-[#D32323]'
                    }`}
                  >
                    <i className={`${saved ? 'fa-solid' : 'fa-regular'} fa-heart text-base`} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Description & Nutrition Section */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-1">
              <div className="md:col-span-6 rounded-2xl bg-[#F7F9FC] border border-[#0d263a]/10 p-4 space-y-1.5">
                <h3 className="text-sm font-black uppercase tracking-wider text-[#0d263a] flex items-center gap-2">
                  <i className="fa-regular fa-file-lines text-[#D32323]" aria-hidden="true" />
                  Description
                </h3>
                <p className="text-xs sm:text-[13px] text-stone-600 leading-relaxed">{profileDescription}</p>
              </div>

              {nutritionItems.length > 0 && (
                <div className="md:col-span-6 rounded-2xl bg-[#F7F9FC] border border-[#0d263a]/10 p-4 space-y-2.5">
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#0d263a] flex items-center gap-2">
                    <i className="fa-solid fa-heart-pulse text-[#D32323]" aria-hidden="true" />
                    Nutrition Highlights
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {nutritionItems.map((n) => (
                      <span
                        key={n}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#0d263a]/12 text-[#0d263a] text-[11px] font-bold"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D32323]" aria-hidden="true" />
                        {n}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Preparation & Product Code */}
            <div className="p-4 rounded-2xl bg-[#FFF6F6] border border-[#D32323]/15 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="sm:col-span-2">
                <div className="font-extrabold text-[#0d263a] flex items-center gap-1.5">
                  <i className="fa-solid fa-utensils text-[#D32323] text-[11px]" aria-hidden="true" />
                  Preparation Notes
                </div>
                <div className="text-stone-600 mt-0.5 leading-relaxed">{profilePreparation}</div>
              </div>
              <div className="sm:border-l sm:border-[#D32323]/15 sm:pl-4 flex flex-col justify-center">
                <div className="font-extrabold text-[#0d263a]">Product Code</div>
                <div className="text-[#D32323] font-black mt-0.5 tracking-wide">{product.sku}</div>
              </div>
            </div>

            {/* Share */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-stone-100 text-xs">
              <span className="font-extrabold text-[#0d263a] uppercase tracking-wider text-[11px]">
                Share this fresh cut
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-9 h-9 rounded-full border border-stone-200 bg-white flex items-center justify-center text-[#0d263a] hover:!bg-[#D32323] hover:!border-[#D32323] hover:!text-white hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
                  aria-label="Share on Facebook"
                >
                  <i className="fa-brands fa-facebook-f" aria-hidden="true" />
                </a>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-9 h-9 rounded-full border border-stone-200 bg-white flex items-center justify-center text-[#0d263a] hover:!bg-[#D32323] hover:!border-[#D32323] hover:!text-white hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
                  aria-label="Share on LinkedIn"
                >
                  <i className="fa-brands fa-linkedin-in" aria-hidden="true" />
                </a>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${product.name} - ${window.location.href}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-9 h-9 rounded-full border border-stone-200 bg-white flex items-center justify-center text-[#0d263a] hover:!bg-[#D32323] hover:!border-[#D32323] hover:!text-white hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
                  aria-label="Share on WhatsApp"
                >
                  <i className="fa-brands fa-whatsapp" aria-hidden="true" />
                </a>
                <a
                  href="https://www.instagram.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="w-9 h-9 rounded-full border border-stone-200 bg-white flex items-center justify-center text-[#0d263a] hover:!bg-[#D32323] hover:!border-[#D32323] hover:!text-white hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
                  aria-label="Share on Instagram"
                >
                  <i className="fa-brands fa-instagram" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href);
                    setLinkCopied(true);
                    notifyToast?.('Product link copied!');
                    window.setTimeout(() => setLinkCopied(false), 2200);
                  }}
                  className="px-4 h-9 rounded-full border border-[#0d263a]/15 bg-[#F7F9FC] font-extrabold text-[#0d263a] hover:!bg-[#D32323] hover:!border-[#D32323] hover:!text-white hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 inline-flex items-center gap-1.5"
                >
                  <i className={`fa-solid ${linkCopied ? 'fa-check' : 'fa-link'} text-[11px]`} aria-hidden="true" />
                  <span>{linkCopied ? 'Copied!' : 'Copy Link'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Product Info Tabs */}
        <div ref={tabsRef} className="bg-white rounded-[28px] border border-[#0d263a]/10 overflow-hidden shadow-[0_12px_34px_rgba(13,38,58,0.06)]">
          <div className="p-2.5 bg-[#F7F9FC] border-b border-[#0d263a]/10 grid grid-cols-3 gap-2 text-xs sm:text-sm font-bold">
            {[
              { id: 'description', label: 'Description & Quality', icon: 'fa-regular fa-file-lines' },
              { id: 'delivery', label: 'Shipping & Delivery', icon: 'fa-solid fa-truck-fast' },
              { id: 'reviews', label: `Reviews (${reviews.length})`, icon: 'fa-regular fa-star' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-3 px-3 rounded-2xl inline-flex items-center justify-center gap-2 transition-all ${
                  activeTab === t.id
                    ? 'bg-[#D32323] text-white shadow-md shadow-[#D32323]/25 font-extrabold'
                    : 'text-[#0d263a]/75 hover:text-[#0d263a] hover:bg-white'
                }`}
              >
                <i className={`${t.icon} text-xs`} aria-hidden="true" />
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>

          <div className="p-5 sm:p-7">
            {activeTab === 'description' && (() => {
              const cat = String(product.category || '').toLowerCase();
              const catQualityMap = {
                chicken: { icon: 'fa-drumstick-bite', title: 'Hygienically Prepared Chicken', desc: 'Our specialists prepare chicken in the selected cut.' },
                mutton: { icon: 'fa-bone', title: 'Hygienically Prepared Mutton', desc: 'Our specialists prepare mutton in the selected cut.' },
                fish: { icon: 'fa-fish', title: 'Never-Frozen Fish, Cleaned by Specialists', desc: 'Our specialists clean and prepare fresh fish hygienically.' },
                seafood: { icon: 'fa-water', title: 'Seafood Cleaned by Specialists', desc: 'Our specialists handle and prepare seafood hygienically.' },
                prawns: { icon: 'fa-shrimp', title: 'Prawns Cleaned by Specialists', desc: 'Our specialists prepare prawns in the style shown on the product page.' },
                crabs: { icon: 'fa-fish-fins', title: 'Crabs Cleaned by Specialists', desc: 'Our specialists clean and prepare crabs for cooking.' },
                starters: { icon: 'fa-utensils', title: 'Ready-to-Cook Preparation', desc: 'Prepared for you to cook at home.' },
                pickles: { icon: 'fa-pepper-hot', title: 'Carefully Packed Pickles', desc: 'Prepared as a spiced accompaniment for your meals.' },
                exotic: { icon: 'fa-egg', title: 'Hygienically Prepared & Packed', desc: 'Freshly dressed and packed for cooking.' },
              };
              const catCard = catQualityMap[cat] || {
                icon: 'fa-box',
                title: 'Careful Preparation and Packing',
                desc: 'Prepared and packed for delivery.',
              };
              const qualityRows = [
                { icon: 'fa-scale-balanced', title: 'Pay only for the meat you eat' },
                { icon: 'fa-shield-halved', title: 'Raised without antibiotics or hormones' },
                { icon: 'fa-check', title: 'Fresh, tender and halal', desc: 'We prepare your chosen cut after you order.' },
                { icon: 'fa-ban', title: 'No artificial preservatives or flavours', desc: 'We don’t use chlorine or nitrites to extend shelf life, add weight or mask odours.' },
                { icon: 'fa-warehouse', title: 'Well-maintained slaughterhouses' },
                { icon: 'fa-award', title: 'Carefully selected breeds', desc: 'We select breeds for flavour and tenderness.' },
                { icon: 'fa-clipboard-check', title: 'Strict quality checks', desc: 'We discard any product that falls short of our standards.' },
                catCard,
              ];
              return (
                <div className="space-y-4">
                  <h3 className="text-lg sm:text-xl font-extrabold text-[#0d263a]">Our Quality Standards</h3>
                  <div className="rounded-2xl border border-stone-200 overflow-hidden grid grid-cols-1 md:grid-cols-2">
                    {qualityRows.map((item, idx) => (
                      <div
                        key={item.title}
                        className={`group px-4 py-2.5 flex ${item.desc ? 'items-start' : 'items-center'} gap-3 border-stone-200 hover:bg-rose-50/45 transition-colors duration-200 ${
                          idx % 2 === 0 ? 'md:border-r' : ''
                        } ${idx < qualityRows.length - 2 ? 'border-b' : idx === qualityRows.length - 2 ? 'border-b md:border-b-0' : ''}`}
                      >
                        <span className="w-9 h-9 rounded-xl bg-[#FFF1F1] text-[#D32323] flex items-center justify-center shrink-0 text-sm group-hover:bg-[#D32323] group-hover:text-white group-hover:scale-105 transition-all duration-200">
                          <i className={`fa-solid ${item.icon}`} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-[#0d263a] group-hover:text-[#D32323] transition-colors duration-200">{item.title}</div>
                          {item.desc && <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">{item.desc}</p>}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Which Cut Should I Choose? (Bottom Reference Section) */}
                  {(() => {
                    const guideByProduct = {
                      p1: {
                        photo: '/assets/images/quality-mutton.jpg',
                        caption: 'Bone-in mutton cut reference',
                        tips: [
                          ['Dum Biryani', 'Choose the standard bone-in pieces for layering with spiced rice.'],
                          ['Mutton Curry', 'Use the biryani pieces as packed for a slow-cooked gravy.'],
                          ['Mutton Pulao', 'Remove the bones after cooking and fold the shredded meat into rice.'],
                        ],
                      },
                      p2: {
                        photo: '/assets/images/showcase-chicken-tikka.jpg',
                        caption: 'Serving idea: Chicken tikka',
                        tips: [
                          ['Grilling or Pan-Searing', 'Choose whole fillets or a butterfly cut for a broad, flat piece.'],
                          ['Tikka or Curry', 'Choose tikka cubes for skewers or curry pieces for a gravy.'],
                          ['Stir-Fries or Kebabs', 'Choose strips for stir-fries or minced breast for seekh kebabs.'],
                        ],
                      },
                      p3: {
                        photo: '/assets/images/hero-fish.png',
                        caption: 'Fish steak presentation reference',
                        tips: [
                          ['Tawa Fry', 'Choose sliced Vanjaram for even masala coating and easy turning.'],
                          ['Fish Pulusu', 'Use whole-slice steaks so the pieces hold their shape in the gravy.'],
                          ['Skewers', 'Choose boneless pieces for easier threading onto skewers.'],
                        ],
                      },
                      p4: {
                        photo: '/assets/images/quality-prawns.jpg',
                        caption: 'Cleaned prawn presentation reference',
                        tips: [
                          ['Grilled Skewers', 'Keep the tails on for a neat presentation and easy handling.'],
                          ['Prawn Masala', 'Choose No Tail if you prefer to eat the prawns directly with rice.'],
                          ['Tempura', 'Use the cleaned, deveined prawns with their tails on for dipping and serving.'],
                        ],
                      },
                      p5: {
                        photo: '/assets/images/live-murrel.jpg',
                        caption: 'Live Murrel species reference',
                        tips: [
                          ['Korameenu Pulusu', 'Keep the steaks whole for a firm piece in the tamarind gravy.'],
                          ['Masala Fish Fry', 'Use sliced steaks so the masala coats both faces.'],
                          ['Flaked Fish Filling', 'Remove the bones from the cooked steaks and flake the flesh.'],
                        ],
                      },
                      p7: {
                        photo: '/assets/images/quality-mutton.jpg',
                        caption: 'Goat meat preparation reference',
                        tips: [
                          ['Hyderabadi Boti Curry', 'Use the boti and liver pieces together for a mixed curry.'],
                          ['Dry Masala Fry', 'Dice larger pieces at home for a smaller bite.'],
                          ['Liver Masala', 'Separate the liver pieces if you want to cook and season them separately.'],
                        ],
                      },
                      p8: {
                        photo: '/assets/images/raw-chicken-board.png',
                        caption: 'Chicken curry cut reference',
                        tips: [
                          ['Natu Kodi Pulusu', 'Choose the standard curry pieces for a slow-cooked pulusu.'],
                          ['Country Chicken Curry', 'Choose skinless pieces if you prefer the skin removed.'],
                          ['Pepper Fry', 'Shred the cooked chicken or use smaller pieces for a dry finish.'],
                        ],
                      },
                      p9: {
                        photo: '/assets/images/explore-crabs.jpg',
                        caption: 'Crab presentation reference',
                        tips: [
                          ['Whole Crab Roast', 'Choose the whole cleaned crab for a shell-on roast.'],
                          ['Crab Masala', 'Divide the crab into sections at home so the masala coats the exposed pieces.'],
                          ['Crab Curry', 'Use shell-on pieces in the gravy and crack the claws when serving.'],
                        ],
                      },
                    };
                    const standardGuide = guideByProduct[product.id] || {
                      photo: imgSrc,
                      caption: `${product.name} preparation reference`,
                      tips: [
                        ['Preparation', profilePreparation],
                        ['Freshly Cut', 'Trimmed hygienically to order and packed in 0–4°C chilled pouches.'],
                        ['Serving Tip', 'Cook with your favorite Hyderabadi spices or marinade.'],
                      ],
                    };
                    // The photo chosen in the admin panel comes first
                    const guide = product.detailPhoto ? { ...standardGuide, photo: product.detailPhoto, caption: product.name } : standardGuide;
                    const tipIcons = ['fa-fire', 'fa-utensils', 'fa-bowl-food'];
                    return (
                      <div className="pt-4 border-t border-stone-200 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                        <div className="md:col-span-5 img-shine-hover relative rounded-2xl overflow-hidden border border-stone-200 shadow-sm aspect-[4/3] bg-stone-100">
                          <img src={guide.photo} alt={guide.caption} className="w-full h-full object-cover" loading="lazy" />
                          <span className="absolute z-20 bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate px-3 py-1 rounded-full bg-white/95 text-stone-800 text-[11px] font-bold shadow">
                            {guide.caption}
                          </span>
                        </div>
                        <div className="md:col-span-7 space-y-4">
                          <h3 className="text-xl font-extrabold text-[#0d263a]">Which Cut Should I Choose?</h3>
                          <div className="space-y-3.5">
                            {guide.tips.map(([heading, detail], i) => (
                              <div key={heading} className="flex items-start gap-3">
                                <span className="w-7 h-7 rounded-lg bg-[#FFF1F1] text-[#D32323] flex items-center justify-center shrink-0 text-xs mt-0.5">
                                  <i className={`fa-solid ${tipIcons[i % tipIcons.length]}`} aria-hidden="true" />
                                </span>
                                <div>
                                  <div className="text-sm font-extrabold text-[#0d263a]">{heading}</div>
                                  <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">{detail}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })()}

          {activeTab === 'delivery' && (
            <div className="space-y-4">
              <h3 className="text-xl font-extrabold text-[#0d263a]">Delivery in Hyderabad</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="group rounded-2xl border border-[#D32323]/15 bg-[#FFF6F6] p-6 space-y-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-[#D32323]/40">
                  <span className="w-10 h-10 rounded-xl bg-[#FFF1F1] text-[#D32323] flex items-center justify-center text-base transition-transform duration-300 group-hover:scale-110">
                    <i className="fa-solid fa-motorcycle" aria-hidden="true" />
                  </span>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#D32323]">
                    CHICKEN &amp; OTHER NON-SEAFOOD PRODUCTS
                  </div>
                  <div className="text-xl font-extrabold text-[#0d263a]">Same-Day Delivery</div>
                  <p className="text-sm text-stone-700">
                    <strong className="text-[#D32323] font-extrabold">Within 180 minutes</strong>{' '}
                    <span className="text-stone-600">(3 hours) of ordering</span>
                  </p>
                </div>

                <div className="group rounded-2xl bg-[#0d263a] text-white p-6 space-y-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:bg-[#143552]">
                  <span className="w-10 h-10 rounded-xl bg-[#D32323] text-white flex items-center justify-center text-base transition-transform duration-300 group-hover:scale-110">
                    <i className="fa-regular fa-clock" aria-hidden="true" />
                  </span>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/80">
                    FISH, PRAWNS, CRABS &amp; OTHER SEAFOOD
                  </div>
                  <div className="text-xl font-extrabold text-white">Seafood Pre-Booking</div>
                  <p className="text-xs text-white/85">Choose a delivery slot when you place your order.</p>
                  <div className="space-y-2 pt-1">
                    <div className="rounded-xl bg-white/10 hover:bg-white/20 transition-colors px-4 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-extrabold">Morning</span>
                      <span className="text-white/90 font-semibold">8:00 AM – 12:00 PM (Order before 10 PM)</span>
                    </div>
                    <div className="rounded-xl bg-white/10 hover:bg-white/20 transition-colors px-4 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-extrabold">Evening</span>
                      <span className="text-white/90 font-semibold">5:00 PM – 9:00 PM</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200">
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 font-black text-base">
                      ★ {reviews.length ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1) : '–'}
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-[#0d263a]">Customer Reviews</div>
                      <div className="text-xs text-stone-500">{reviews.length} review{reviews.length === 1 ? '' : 's'} for {product.name}</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {reviews.length === 0 && <p className="text-sm text-stone-500">No reviews yet. Be the first to write one.</p>}
                  {reviews.map((r) => (
                    <div
                      key={r.id}
                      className="p-4 rounded-2xl bg-[#fdf7f8]/70 border border-[#ebd4da]/80 space-y-2 transition hover:shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-full bg-[#FFF1F1] text-[#D32323] font-extrabold text-xs flex items-center justify-center shrink-0">
                            {String(r.author || 'H').charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#0d263a] truncate">{r.author}</div>
                            <div className="text-[10px] text-stone-400">
                              {r.date}
                              {r.isVerified && ' · Verified buyer'}
                            </div>
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-amber-200 text-amber-500 text-xs font-bold shrink-0">
                          {'★'.repeat(r.rating)}
                        </span>
                      </div>
                      <p className="text-xs text-stone-700 leading-relaxed pl-10">{r.text}</p>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reviewText.trim()) return;
                  sendReview({ rating: reviewRating, text: reviewText.trim() }).then((isSent) => isSent && setReviewText(''));
                }}
                className="lg:col-span-5 p-5 sm:p-6 rounded-2xl border border-stone-200 bg-white shadow-sm space-y-4 text-xs"
              >
                <div>
                  <div className="font-extrabold text-base text-[#0d263a]">Write a Review</div>
                  <p className="text-stone-500 mt-0.5">Share your cut quality &amp; delivery experience.</p>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-stone-700 block">Your Rating</label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className={`w-9 h-9 rounded-xl border text-sm transition ${
                          star <= reviewRating
                            ? 'bg-amber-50 border-amber-300 text-amber-500'
                            : 'bg-stone-50 border-stone-200 text-stone-300 hover:text-amber-400'
                        }`}
                        aria-label={`${star} star${star > 1 ? 's' : ''}`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>


                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#D32323]">
                      <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" />
                      <span>AI Review Suggestions (tap to fill)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReviewSeed((s) => s + 1)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#D32323]/25 text-[10px] font-extrabold text-[#D32323] hover:bg-[#FFF1F1] transition"
                    >
                      <i className="fa-solid fa-arrows-rotate text-[9px]" aria-hidden="true" />
                      Generate More
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(() => {
                      const pool = [
                        `Super fresh ${product.name} — clean cut and zero smell.`,
                        isSeafood
                          ? `Arrived chilled in the pre-booked slot, great coastal catch quality!`
                          : `Delivered within 180 mins in Hyderabad, hygienically vacuum-packed.`,
                        activeCut
                          ? `Loved the ${activeCut.label} style — cooked evenly and tasted amazing.`
                          : `Great portion size (${product.unit}) and authentic taste.`,
                        `Tender ${product.name} with zero excess fat or water weight.`,
                        `Best quality ${product.category} in Hyderabad — will definitely reorder!`,
                        `Neat 0–4°C chilled packaging, stayed fresh until cooking.`,
                        `Exact weight (${activeVariant?.label || product.unit}) and very clean preparation.`,
                        `Made a family dinner with ${product.name} and everyone loved the freshness.`,
                        `No artificial smell or preservatives — truly farm-fresh quality.`,
                      ];
                      const start = (reviewSeed * 3) % pool.length;
                      const batch = [
                        pool[start % pool.length],
                        pool[(start + 1) % pool.length],
                        pool[(start + 2) % pool.length],
                      ];
                      return batch.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => setReviewText(suggestion)}
                          className="text-left px-2.5 py-1 rounded-lg bg-[#FFF6F6] hover:bg-[#FFF1F1] border border-[#D32323]/20 text-[11px] font-semibold text-stone-700 hover:text-[#D32323] transition"
                        >
                          + {suggestion}
                        </button>
                      ));
                    })()}
                  </div>
                </div>

                <div className="space-y-1">
                  <textarea
                    rows={3}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="How was the freshness, cut style, and packaging?"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:border-[#D32323] outline-none transition"
                    required
                  />
                  <div className="flex items-center justify-between text-[11px] text-stone-400 px-1">
                    <span>Minimum 3 words recommended</span>
                    <span className="font-semibold text-stone-500">
                      {reviewText.trim() ? reviewText.trim().split(/\s+/).length : 0} words
                    </span>
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-5 rounded-xl bg-[#D32323] hover:bg-[#b51b1b] text-white font-extrabold text-xs shadow-md shadow-[#D32323]/25 transition"
                >
                  Submit Review
                </button>
              </form>
            </div>
          )}
          </div>
        </div>

        {/* Frequently Paired With */}
        {upsells.length > 0 && (
          <div
            className="space-y-4"
            onMouseEnter={() => setUpsellPaused(true)}
            onMouseLeave={() => setUpsellPaused(false)}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-[#0d263a]">Frequently Paired With</h3>
                <p className="text-xs text-stone-500">Complete your meal with fresh cuts, starters &amp; homemade pickles</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => upsellRef.current?.scrollBy({ left: -300, behavior: 'smooth' })}
                  className="w-9 h-9 rounded-full border border-stone-200 bg-white text-[#0d263a] hover:border-[#D32323] hover:text-[#D32323] flex items-center justify-center shadow-xs transition"
                  aria-label="Previous paired products"
                >
                  <i className="fa-solid fa-chevron-left text-xs" />
                </button>
                <button
                  type="button"
                  onClick={() => upsellRef.current?.scrollBy({ left: 300, behavior: 'smooth' })}
                  className="w-9 h-9 rounded-full border border-stone-200 bg-white text-[#0d263a] hover:border-[#D32323] hover:text-[#D32323] flex items-center justify-center shadow-xs transition"
                  aria-label="Next paired products"
                >
                  <i className="fa-solid fa-chevron-right text-xs" />
                </button>
              </div>
            </div>

            <div
              ref={upsellRef}
              className="flex gap-4 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {upsells.map((up) => (
                <div
                  key={up.id}
                  className="group min-w-[270px] sm:min-w-[295px] p-3.5 rounded-2xl bg-white border border-[#0d263a]/10 flex items-center justify-between gap-3 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-[#D32323]/45 shrink-0"
                >
                  <button type="button" onClick={() => navigate(`/product/${up.id}`)} className="flex items-center gap-3 text-left min-w-0">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-stone-100 shrink-0">
                      <img
                        src={up.img.startsWith('http') || up.img.startsWith('/') ? up.img : `/${up.img}`}
                        alt={up.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-xs text-[#0d263a] truncate group-hover:text-[#D32323] transition-colors">{up.name}</div>
                      <div className="text-xs font-black text-[#D32323] mt-0.5">₹{up.price} <span className="font-semibold text-stone-400">• {up.unit}</span></div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => addToCart(up)}
                    className="px-3.5 py-2 rounded-xl bg-[#D32323] hover:bg-[#b51b1b] text-white text-xs font-extrabold shadow-sm shadow-[#D32323]/20 shrink-0 transition"
                  >
                    + Add
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        <CustomCmsSections pageSlug="product" className="pt-8" />
      </div>
    </div>
  );
}
