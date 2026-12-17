'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useDispatch, useSelector } from 'react-redux';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Flame,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Star,
  Tag,
  Truck,
} from 'lucide-react';
import { Badge, Button, Card, Skeleton } from '@elite/ui';
import { ProductCard, type StorefrontProduct } from '../components/ProductCard';
import { api } from '../services/api';
import { showToast, type RootState } from '../store';

export interface HeroBannerDTO {
  _id?: string;
  title: string;
  subtitle: string;
  badge?: string;
  desktopImageUrl: string;
  mobileImageUrl?: string;
  ctaPrimaryLabel?: string;
  ctaPrimaryUrl?: string;
  ctaSecondaryLabel?: string;
  ctaSecondaryUrl?: string;
}

export interface HomeInitialData {
  banners?: HeroBannerDTO[];
  categories?: Array<{ _id: string; name: string; slug: string; imageUrl?: string; description?: string }>;
  freshCatch?: StorefrontProduct[];
  bestSellers?: StorefrontProduct[];
  prebookFish?: StorefrontProduct[];
  trending?: StorefrontProduct[];
  offers?: StorefrontProduct[];
  newArrivals?: StorefrontProduct[];
  recommended?: StorefrontProduct[];
  blogs?: Array<{ _id: string; title: string; slug: string; summary: string; featuredImage?: string; category: string }>;
}

const FALLBACK_BANNERS: HeroBannerDTO[] = [
  {
    title: 'Farm-Fresh Meats & Coastal Seafood, Cut Fresh on Order',
    subtitle: 'Tender goat mutton, antibiotic-free chicken, coastal Vanjaram, jumbo tiger prawns & chef marinades — chilled at 0–4°C and delivered to your doorstep.',
    badge: '100% FRESH-CUT · ZERO PRESERVATIVES',
    desktopImageUrl: '/images/hero-elite-feast.jpg',
    ctaPrimaryLabel: 'Shop Fresh Cuts',
    ctaPrimaryUrl: '/products',
    ctaSecondaryLabel: 'Pre-Book Coastal Fish',
    ctaSecondaryUrl: '/fish-pre-booking',
  },
];

const EXPLORE_TABS = [
  { slug: 'chicken', label: 'Chicken' },
  { slug: 'mutton', label: 'Mutton & Goat' },
  { slug: 'seawater-fish', label: 'Coastal Fish' },
  { slug: 'prawns', label: 'Prawns' },
  { slug: 'ready-to-cook', label: 'Ready-to-Cook' },
  { slug: 'cooked-food', label: 'Cooked Biryani' },
  { slug: 'pickles', label: 'Andhra Pickles' },
];

const ProductCarouselSection: React.FC<{
  title: string;
  subtitle: string;
  badge?: string;
  viewAllHref: string;
  products: StorefrontProduct[];
  loading?: boolean;
}> = ({ title, subtitle, badge, viewAllHref, products, loading }) => {
  const railRef = useRef<HTMLDivElement>(null);

  function scrollRail(dir: -1 | 1) {
    railRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  }

  if (!loading && products.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          {badge && (
            <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-[#FFF1F1] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#D32323] border border-[#FECACA]">
              <Flame className="h-3 w-3" /> {badge}
            </span>
          )}
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0d263a]">{title}</h2>
          <p className="mt-0.5 text-xs sm:text-sm text-[#64748B]">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => scrollRail(-1)}
            aria-label="Scroll left"
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E6EC] bg-white text-[#0d263a] hover:border-[#D32323] hover:text-[#D32323] transition cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => scrollRail(1)}
            aria-label="Scroll right"
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E6EC] bg-white text-[#0d263a] hover:border-[#D32323] hover:text-[#D32323] transition cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <Link href={viewAllHref} className="ml-1 text-xs sm:text-sm font-bold text-[#D32323] hover:underline">
            View All →
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-80 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div ref={railRef} className="flex gap-4 overflow-x-auto no-scrollbar pb-2 snap-x snap-mandatory">
          {products.map((p) => (
            <div key={p._id} className="w-[260px] sm:w-[285px] shrink-0 snap-start">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export const HomePage: React.FC<{ initialData?: HomeInitialData }> = ({ initialData }) => {
  const dispatch = useDispatch();
  const cms = useSelector((s: RootState) => s.app.cms);

  const [slideIdx, setSlideIdx] = useState(0);
  const [freshCatch, setFreshCatch] = useState<StorefrontProduct[]>(initialData?.freshCatch || []);
  const [bestSellers, setBestSellers] = useState<StorefrontProduct[]>(initialData?.bestSellers || []);
  const [prebookFish, setPrebookFish] = useState<StorefrontProduct[]>(initialData?.prebookFish || []);
  const [trending, setTrending] = useState<StorefrontProduct[]>(initialData?.trending || []);
  const [offers, setOffers] = useState<StorefrontProduct[]>(initialData?.offers || []);
  const [newArrivals, setNewArrivals] = useState<StorefrontProduct[]>(initialData?.newArrivals || []);
  const [recommended, setRecommended] = useState<StorefrontProduct[]>(initialData?.recommended || []);
  const [blogs, setBlogs] = useState(initialData?.blogs || []);
  const [loading, setLoading] = useState(!initialData?.bestSellers?.length);

  const [activeTab, setActiveTab] = useState('chicken');
  const [tabProducts, setTabProducts] = useState<StorefrontProduct[]>([]);
  const [tabLoading, setTabLoading] = useState(false);

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subMsg, setSubMsg] = useState('');
  const catRailRef = useRef<HTMLDivElement>(null);

  const cmsBanners = (cms?.banners as HeroBannerDTO[] | undefined) || initialData?.banners || [];
  const heroSlides = cmsBanners.length > 0 ? cmsBanners : FALLBACK_BANNERS;
  const categories = (cms?.categories as HomeInitialData['categories'] | undefined) || initialData?.categories || [];
  const testimonials = (cms?.testimonials as Array<{ _id: string; customerName: string; location: string; rating: number; quote: string }> | undefined) || [];

  // Auto-advance hero slider
  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const id = setInterval(() => setSlideIdx((i) => (i + 1) % heroSlides.length), 6000);
    return () => clearInterval(id);
  }, [heroSlides.length]);

  useEffect(() => {
    Promise.all([
      api.get<StorefrontProduct[]>('/products?freshCatch=true&limit=10'),
      api.get<StorefrontProduct[]>('/products?bestSeller=true&limit=8'),
      api.get<StorefrontProduct[]>('/products?prebook=true&limit=8'),
      api.get<StorefrontProduct[]>('/products?tag=trending&limit=10'),
      api.get<StorefrontProduct[]>('/products?tag=offer&limit=8'),
      api.get<StorefrontProduct[]>('/products?newArrival=true&limit=8'),
      api.get<StorefrontProduct[]>('/products?tag=recommended&limit=8'),
      api.get<Array<{ _id: string; title: string; slug: string; summary: string; featuredImage?: string; category: string }>>('/blogs'),
    ])
      .then(([fc, bs, pb, tr, of, na, rec, bl]) => {
        if (fc.data) setFreshCatch(fc.data);
        if (bs.data) setBestSellers(bs.data);
        if (pb.data) setPrebookFish(pb.data);
        if (tr.data) setTrending(tr.data);
        if (of.data) setOffers(of.data);
        if (na.data) setNewArrivals(na.data);
        if (rec.data) setRecommended(rec.data);
        if (bl.data) setBlogs(bl.data.slice(0, 3));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setTabLoading(true);
    api
      .get<StorefrontProduct[]>(`/products?category=${activeTab}&limit=8`)
      .then((r) => setTabProducts(r.data || []))
      .catch(() => {})
      .finally(() => setTabLoading(false));
  }, [activeTab]);

  function copyCoupon(code: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    dispatch(showToast(`Coupon ${code} copied! Apply it in your Cart.`));
    setTimeout(() => dispatch(showToast(null)), 2500);
  }

  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api.post('/cms/subscribe', { email: newsletterEmail });
      setSubMsg(res.message || 'Subscribed!');
      setNewsletterEmail('');
    } catch (err) {
      setSubMsg(err instanceof Error ? err.message : 'Subscription failed');
    }
  }

  const currentHero = heroSlides[slideIdx % heroSlides.length];

  return (
    <div className="space-y-12 sm:space-y-14 pb-12">
      {/* 1. FULL-WIDTH PREMIUM HERO SLIDER (CMS-DRIVEN) */}
      <section className="relative overflow-hidden bg-[#0d263a] text-white">
        <AnimatePresence mode="wait">
          <motion.div
            key={slideIdx}
            initial={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0.4 }}
            transition={{ duration: 0.45 }}
            className="relative min-h-[380px] sm:min-h-[450px] lg:min-h-[500px] flex items-center"
          >
            <img
              src={currentHero.desktopImageUrl}
              alt={currentHero.title}
              className="absolute inset-0 h-full w-full object-cover object-center sm:object-right"
            />
            {/* Clean dark left gradient so text is 100% legible while showcasing right-side photography */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0d263a] via-[#0d263a]/80 to-[#0d263a]/20 sm:via-[#0d263a]/65 sm:to-transparent" />

            <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-12 sm:py-16 lg:py-20">
              <div className="max-w-xl space-y-4 sm:space-y-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D32323] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-md">
                  <Sparkles className="h-3.5 w-3.5" />
                  {currentHero.badge || '100% FRESH-CUT · CHILLED 0–4°C'}
                </span>

                <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-[1.12] text-white">
                  {currentHero.title}
                </h1>

                <p className="text-xs sm:text-base text-slate-200 leading-relaxed max-w-lg">
                  {currentHero.subtitle}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link href={currentHero.ctaPrimaryUrl || '/products'}>
                    <Button size="lg" className="rounded-xl px-6 shadow-lg">
                      {currentHero.ctaPrimaryLabel || 'Shop Fresh Cuts'} <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  {currentHero.ctaSecondaryLabel && (
                    <Link href={currentHero.ctaSecondaryUrl || '/fish-pre-booking'}>
                      <Button
                        size="lg"
                        variant="outline"
                        className="rounded-xl border-white/30 bg-white/10 text-white backdrop-blur-xs hover:bg-white hover:text-[#0d263a]"
                      >
                        {currentHero.ctaSecondaryLabel}
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Slider Controls */}
        {heroSlides.length > 1 && (
          <>
            <button
              onClick={() => setSlideIdx((i) => (i - 1 + heroSlides.length) % heroSlides.length)}
              aria-label="Previous slide"
              className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center rounded-full bg-[#0d263a]/50 text-white hover:bg-[#D32323] transition cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => setSlideIdx((i) => (i + 1) % heroSlides.length)}
              aria-label="Next slide"
              className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center rounded-full bg-[#0d263a]/50 text-white hover:bg-[#D32323] transition cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
              {heroSlides.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === slideIdx ? 'w-8 bg-[#D32323]' : 'w-2 bg-white/50 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* 2. COLD-CHAIN & TRUST HIGHLIGHTS BAR */}
      <section className="mx-auto max-w-7xl px-4 -mt-6 sm:-mt-8 relative z-20">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 rounded-2xl border border-[#E2E6EC] bg-white p-4 shadow-md">
          {[
            { icon: Snowflake, title: '0–4°C Cold Chain', sub: 'Chilled, never deep frozen' },
            { icon: ShieldCheck, title: 'Fresh-Cut on Order', sub: 'Custom Curry, Biryani & Steaks' },
            { icon: CheckCircle2, title: 'Vacuum Sealed', sub: 'Leak-proof food-grade packs' },
            { icon: Truck, title: 'Express & Slot Delivery', sub: 'Free delivery above ₹499' },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F1] text-[#D32323]">
                <item.icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-[#0d263a] truncate">{item.title}</div>
                <div className="text-[11px] text-[#64748B] truncate">{item.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. SHOP BY CATEGORY SLIDER */}
      <section className="mx-auto max-w-7xl px-4">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0d263a]">Shop by Category</h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#64748B]">110+ farm-fresh cuts across Chicken, Mutton, Coastal Fish, Prawns, Ready-to-Cook & Pickles</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => catRailRef.current?.scrollBy({ left: -280, behavior: 'smooth' })} aria-label="Scroll categories left" className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E6EC] bg-white hover:border-[#D32323] cursor-pointer">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button onClick={() => catRailRef.current?.scrollBy({ left: 280, behavior: 'smooth' })} aria-label="Scroll categories right" className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E6EC] bg-white hover:border-[#D32323] cursor-pointer">
              <ChevronRight className="h-4 w-4" />
            </button>
            <Link href="/categories" className="text-xs sm:text-sm font-bold text-[#D32323] hover:underline">All Categories →</Link>
          </div>
        </div>

        <div ref={catRailRef} className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2">
          {categories.map((cat) => (
            <Link
              key={cat._id}
              href={`/category/${cat.slug}`}
              className="group flex w-28 sm:w-32 shrink-0 flex-col items-center rounded-2xl border border-[#E2E6EC] bg-white p-3 text-center transition hover:border-[#D32323] hover:shadow-md"
            >
              <div className="h-18 w-18 sm:h-20 sm:w-20 overflow-hidden rounded-full ring-2 ring-[#F6F7F9] group-hover:ring-[#D32323]/40 transition">
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-in-out group-hover:rotate-[360deg] group-hover:scale-105"
                />
              </div>
              <span className="mt-2.5 text-xs font-bold text-[#0d263a] group-hover:text-[#D32323] line-clamp-2 leading-tight">{cat.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. TODAY'S FRESH CATCH CAROUSEL */}
      <ProductCarouselSection
        title="Today's Fresh Catch"
        subtitle="Dawn-sourced coastal & river seafood cleaned, gutted, and packed chilled"
        badge="LIVE CATCH"
        viewAllHref="/todays-fresh-catch"
        products={freshCatch}
        loading={loading}
      />

      {/* 5. BEST SELLERS GRID */}
      <section className="mx-auto max-w-7xl px-4">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0d263a]">Customer Best Sellers</h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#64748B]">Top-rated daily cuts loved by households across our delivery zones</p>
          </div>
          <Link href="/best-sellers" className="text-xs sm:text-sm font-bold text-[#D32323] hover:underline">Explore All →</Link>
        </div>
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <Skeleton key={n} className="h-80 rounded-2xl" />)}</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {bestSellers.slice(0, 8).map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        )}
      </section>

      {/* 6. FISH PRE-BOOKING PROMOTIONAL BANNER + CAROUSEL */}
      <section className="mx-auto max-w-7xl px-4 space-y-6">
        <div className="relative overflow-hidden rounded-3xl bg-[#0d263a] p-6 sm:p-10 text-white shadow-xl">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#D32323] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider">
                <Clock className="h-3.5 w-3.5" /> Daily Pre-Booking Cutoff · 10:00 PM IST
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">Coastal Fish & Seafood Pre-Booking</h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Order Vanjaram steaks, White Pomfret, Korameenu, Jumbo Tiger Prawns & Live-Fresh Mud Crab before 10:00 PM daily for fresh tomorrow morning delivery between 8:00 AM – 12:00 PM (available stock auto-accepted, otherwise held).
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link href="/fish-pre-booking">
                <Button size="lg" className="rounded-xl">Pre-Book Fish Now <ArrowRight className="h-4 w-4" /></Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {prebookFish.slice(0, 4).map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      </section>

      {/* 7. TRENDING PRODUCTS CAROUSEL */}
      <ProductCarouselSection
        title="Trending Right Now"
        subtitle="Most popular cuts, jumbo prawns & Hyderabadi specials ordered today"
        badge="HOT PICKS"
        viewAllHref="/products?sort=popular"
        products={trending}
        loading={loading}
      />

      {/* 8. SPECIAL OFFERS & COUPON DEAL ZONE */}
      <section className="mx-auto max-w-7xl px-4 space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0d263a]">Special Offers & Deal Zone</h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#64748B]">Click any coupon to copy & save instantly at checkout</p>
          </div>
          <Link href="/special-offers" className="text-xs sm:text-sm font-bold text-[#D32323] hover:underline">All Deals →</Link>
        </div>

        {/* Interactive Promo Deal Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { code: 'ELITE50', title: 'Flat ₹50 OFF', desc: 'On all fresh meat & seafood orders above ₹399', bg: 'bg-[#FFF1F1] border-[#FECACA]' },
            { code: 'FRESH10', title: '10% Instant Discount', desc: 'Save up to ₹150 on weekend biryani & mutton cuts', bg: 'bg-white border-[#E2E6EC]' },
            { code: 'FREEDEL', title: 'Free Chilled Delivery', desc: 'Zero delivery fee on orders above ₹299', bg: 'bg-[#0d263a] text-white border-[#0d263a]' },
          ].map((deal) => (
            <div key={deal.code} className={`flex items-center justify-between gap-3 rounded-2xl border p-5 ${deal.bg}`}>
              <div>
                <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#D32323]">
                  <Tag className="h-3 w-3" /> PROMO OFFER
                </div>
                <div className="mt-1 text-lg font-black">{deal.title}</div>
                <div className={`mt-0.5 text-xs ${deal.bg.includes('text-white') ? 'text-slate-300' : 'text-[#64748B]'}`}>{deal.desc}</div>
              </div>
              <button
                onClick={() => copyCoupon(deal.code)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-dashed border-[#D32323] bg-white px-3 py-2 font-mono text-xs font-black text-[#D32323] hover:bg-[#D32323] hover:text-white transition cursor-pointer"
              >
                {deal.code} <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {offers.slice(0, 4).map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      </section>

      {/* 9. INTERACTIVE TABBED CATEGORY EXPLORER */}
      <section className="mx-auto max-w-7xl px-4 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0d263a]">Explore Our Fresh Collections</h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#64748B]">Switch tabs to browse Chicken, Mutton, Coastal Fish, Prawns, Ready-to-Cook, Biryani & Pickles</p>
          </div>
          <Link href={`/category/${activeTab}`} className="text-xs sm:text-sm font-bold text-[#D32323] hover:underline">
            See All in {EXPLORE_TABS.find((t) => t.slug === activeTab)?.label} →
          </Link>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {EXPLORE_TABS.map((t) => (
            <button
              key={t.slug}
              onClick={() => setActiveTab(t.slug)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === t.slug
                  ? 'bg-[#D32323] text-white shadow-sm'
                  : 'border border-[#E2E6EC] bg-white text-[#0d263a] hover:border-[#0d263a]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tabLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-80 rounded-2xl" />)}</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tabProducts.slice(0, 8).map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        )}
      </section>

      {/* 10. NEW ARRIVALS CAROUSEL */}
      <ProductCarouselSection
        title="New Arrivals & Chef Specials"
        subtitle="Freshly introduced cuts, gourmet marinades & small-batch Andhra pickles"
        badge="JUST LAUNCHED"
        viewAllHref="/new-arrivals"
        products={newArrivals}
        loading={loading}
      />

      {/* 11. RECOMMENDED FOR YOU */}
      <section className="mx-auto max-w-7xl px-4">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0d263a]">Recommended For You</h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#64748B]">Curated favourites paired for everyday meals & weekend feasts</p>
          </div>
          <Link href="/products" className="text-xs sm:text-sm font-bold text-[#D32323] hover:underline">Browse Full Catalog →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {recommended.slice(0, 8).map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      </section>

      {/* 12. TESTIMONIALS, BLOGS & NEWSLETTER */}
      <section className="mx-auto max-w-7xl px-4 space-y-10">
        {testimonials.length > 0 && (
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-[#0d263a] mb-5">Verified Customer Reviews</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {testimonials.map((t) => (
                <Card key={t._id} className="p-5 space-y-3">
                  <div className="flex gap-1">
                    {Array.from({ length: t.rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />)}
                  </div>
                  <p className="text-sm text-[#0d263a] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  <div className="text-xs font-bold text-[#64748B]">{t.customerName} · {t.location}</div>
                </Card>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-[#0d263a]">Kitchen Guides & Seafood Tips</h2>
              <Link href="/blog" className="text-xs font-bold text-[#D32323] hover:underline">All Articles →</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {blogs.map((b) => (
                <Link key={b._id} href={`/blog/${b.slug}`} className="overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white hover:shadow-md transition">
                  {b.featuredImage && <img src={b.featuredImage} alt={b.title} className="h-40 w-full object-cover" />}
                  <div className="p-4">
                    <Badge tone="slate">{b.category}</Badge>
                    <h3 className="mt-2 font-bold text-sm text-[#0d263a]">{b.title}</h3>
                    <p className="mt-1 text-xs text-[#64748B] line-clamp-2">{b.summary}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <Card className="p-6 flex flex-col justify-between bg-[#FFF1F1] border-[#FECACA]">
            <div>
              <Badge tone="red">FRESH CATCH ALERTS</Badge>
              <h3 className="mt-3 text-xl font-black text-[#0d263a]">Get Weekend Biryani & Fresh Catch Offers</h3>
              <p className="mt-2 text-xs text-[#64748B] leading-relaxed">Join our newsletter for early coastal fish pre-booking alerts and exclusive coupons.</p>
            </div>
            <form onSubmit={subscribe} className="mt-5 space-y-2.5">
              <input type="email" required value={newsletterEmail} onChange={(e) => setNewsletterEmail(e.target.value)} placeholder="Enter your email address" className="w-full rounded-xl border border-[#E2E6EC] bg-white px-3.5 py-2.5 text-sm" />
              <Button type="submit" className="w-full rounded-xl">Subscribe for Fresh Alerts</Button>
              {subMsg && <p className="text-xs font-semibold text-[#136F3A]">{subMsg}</p>}
            </form>
          </Card>
        </div>
      </section>
    </div>
  );
};
