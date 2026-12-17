'use client';
import React, { useEffect, useState } from 'react';
import { describeCoupon, isSeafoodCategory } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Pick Cut & Weight',
    desc: 'Choose 250g–2kg and custom cuts like Curry, Biryani, Boneless, or Bengali.',
    icon: 'fa-scissors',
  },
  {
    step: '02',
    title: 'Cut Fresh After Order',
    desc: 'Never pre-cut or frozen. Hygienically cleaned & sealed at 0–4°C cold-chain.',
    icon: 'fa-snowflake',
  },
  {
    step: '03',
    title: 'Express Delivery + OTP',
    desc: 'Delivered in 90–180 mins across Hyderabad with verified OTP handover.',
    icon: 'fa-truck-fast',
  },
];

const OCCASIONS = [
  {
    title: 'Sunday Dum Biryani',
    subtitle: 'Tender goat shoulder & bone-in biryani cuts',
    badge: 'Most Ordered',
    metaTag: 'Bone-In Dum Cut',
    image: '/assets/images/explore-mutton.jpg',
    icon: 'fa-fire-flame-curved',
    tone: 'red',
    category: 'mutton',
  },
  {
    title: 'High-Protein Fitness',
    subtitle: 'Lean skinless breast & zero-bone cubes',
    badge: 'Lean Cuts',
    metaTag: '26g Protein / 100g',
    image: '/assets/images/explore-chicken.jpg',
    icon: 'fa-dumbbell',
    tone: 'dark',
    category: 'chicken',
  },
  {
    title: 'Coastal Seafood Feast',
    subtitle: 'Vanjaram steaks, tiger prawns & live crabs',
    badge: 'Before 10 PM',
    metaTag: '8 AM–12 PM Next Day',
    image: '/assets/images/explore-sea-food.jpg',
    icon: 'fa-fish-fins',
    tone: 'dark',
    category: 'seafood',
  },
  {
    title: '10-Min Quick Fry',
    subtitle: 'Chef-marinated starters & Andhra pickles',
    badge: 'Ready Fast',
    metaTag: 'Zero Prep Needed',
    image: '/assets/images/explore-ready-to-cook.jpg',
    icon: 'fa-bolt',
    tone: 'red',
    category: 'starters',
  },
];

const COUPON_ICONS = { percent: 'fa-percent', fixed: 'fa-tag', free_delivery: 'fa-truck-fast' };

function getCutoffCountdown() {
  const now = new Date();
  const target = new Date(now);
  target.setHours(22, 0, 0, 0);
  if (now >= target) {
    target.setDate(target.getDate() + 1);
  }
  const diff = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, '0');
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const s = String(diff % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function FreshnessAndPrebookSection() {
  const { navigate, getCmsSection } = useStore();
  const [countdown, setCountdown] = useState(getCutoffCountdown);
  const [activeStep, setActiveStep] = useState(0);
  const [isStepPaused, setIsStepPaused] = useState(false);

  const howSec = getCmsSection('how_to_order', {
    badge: 'Zero preservatives • 100% cold-chain',
    fields: { headingMain: 'How Elite Nonveg Delivers Guaranteed Freshness' },
    items: HOW_IT_WORKS,
  });
  const prebookSec = getCmsSection('fish_pre_booking', {
    badge: 'Coastal Catch Pre-Booking Open',
    title: "Reserve Tomorrow's 8:00 AM – 12:00 PM Fresh Fish & Prawns",
    subtitle: 'Book before 10:00 PM daily • Available catch accepted instantly for tomorrow morning 8:00 AM – 12:00 PM delivery (otherwise held for confirmation).',
    ctaLabel: 'Pre-Book Seafood',
    ctaUrl: '/shop/seafood',
    fields: { countdownLabel: '10:00 PM Cutoff In' },
  });
  const stepsList = Array.isArray(howSec.items) && howSec.items.length ? howSec.items : HOW_IT_WORKS;

  useEffect(() => {
    const t = window.setInterval(() => setCountdown(getCutoffCountdown()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (isStepPaused) return undefined;
    const t = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % HOW_IT_WORKS.length);
    }, 3200);
    return () => window.clearInterval(t);
  }, [isStepPaused]);

  return (
    <section
      id="freshness-prebook-band"
      aria-label="Guaranteed Freshness and Seafood Pre-Booking"
      className="py-8 sm:py-11 px-4 sm:px-8 bg-[#F8FAFC]"
    >
      <div className="max-w-[1240px] mx-auto space-y-8 sm:space-y-11">
        {/* 1. INTERACTIVE 3-STEP "HOW IT WORKS" TRUST PIPELINE */}
        <div
          data-cms-key="how_to_order"
          className="freshness-pipeline-shell rounded-3xl bg-white border border-stone-200/90 p-5 sm:p-7 shadow-[0_12px_34px_rgba(13,38,58,0.06)] relative overflow-hidden"
          onMouseEnter={() => setIsStepPaused(true)}
          onMouseLeave={() => setIsStepPaused(false)}
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 mb-6 relative z-10">
            <div>
              <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#D32323]">
                <span className="w-2 h-2 rounded-full bg-[#D32323] animate-pulse" />
                Simple &amp; Transparent
              </span>
              <h2 className="text-lg sm:text-2xl font-black text-[#0d263a] tracking-tight mt-1">
                {howSec.fields?.headingMain || 'How Elite Nonveg Delivers Guaranteed Freshness'}
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F6F8FB] border border-[#0d263a]/10 text-xs font-bold text-[#0d263a] self-start sm:self-auto">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {howSec.badge || 'Zero preservatives • 100% cold-chain'}
            </span>
          </div>

          <div className="relative">
            {/* Desktop Flowing Animated Connector Track Behind Cards */}
            <div
              className="hidden md:block absolute left-[16%] right-[16%] top-[34px] h-[3px] rounded-full bg-[#0d263a]/10 overflow-hidden pointer-events-none z-0"
              aria-hidden="true"
            >
              <div
                className="h-full bg-gradient-to-r from-[#0d263a] via-[#D32323] to-[#ff5b69] transition-all duration-700 ease-out"
                style={{ width: `${activeStep === 0 ? 18 : activeStep === 1 ? 58 : 100}%` }}
              />
              <span className="freshness-track-beam" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 relative z-10">
              {stepsList.map((item, idx) => {
                const stepNum = item.step || String(idx + 1).padStart(2, '0');
                const isActive = activeStep === idx;
                return (
                  <div
                    key={item.step}
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() => setActiveStep(idx)}
                    onClick={() => setActiveStep(idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveStep(idx);
                      }
                    }}
                    className={`freshness-step-card group relative flex items-start gap-4 rounded-2xl p-4 sm:p-5 cursor-pointer overflow-hidden border transition-all duration-500 ${
                      isActive
                        ? 'is-active bg-white border-[#D32323]/40 -translate-y-1.5 shadow-[0_18px_36px_rgba(13,38,58,0.12),0_4px_12px_rgba(211,35,35,0.1)]'
                        : 'bg-[#F7F9FB] border-stone-200/80 hover:bg-white hover:border-[#D32323]/30 hover:-translate-y-1 hover:shadow-[0_14px_28px_rgba(13,38,58,0.09)]'
                    }`}
                  >
                    {/* Diagonal Glass Shimmer Sweep on Active / Hover */}
                    <span className="freshness-card-sheen" aria-hidden="true" />

                    {/* Oversized Subtle Step Watermark */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none select-none absolute -bottom-3 right-3 text-6xl font-black tracking-tighter transition-all duration-500 ${
                        isActive ? 'text-[#D32323]/[0.08] scale-105' : 'text-[#0d263a]/[0.04]'
                      }`}
                    >
                      {item.step}
                    </span>

                    {/* 3D Flipping Icon Tile + Step Pill */}
                    <div
                      className={`freshness-step-icon w-12 h-12 rounded-2xl inline-flex items-center justify-center shrink-0 relative transition-all duration-700 ${
                        isActive
                          ? 'bg-[#D32323] text-white shadow-[0_10px_22px_rgba(211,35,35,0.34)] ring-4 ring-[#D32323]/15'
                          : 'bg-[#0d263a] text-white shadow-[0_6px_14px_rgba(13,38,58,0.18)]'
                      }`}
                    >
                      <i className={`fa-solid ${item.icon} text-base text-white`} />
                      <span
                        className={`absolute -top-2 -right-2 px-1.5 py-0.5 rounded-md text-[10px] font-black text-white shadow-sm transition-colors duration-300 ${
                          isActive ? 'bg-[#0d263a]' : 'bg-[#D32323]'
                        }`}
                      >
                        {item.step}
                      </span>
                    </div>

                    <div className="relative z-10 min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3
                          className={`text-[15px] font-black transition-colors duration-300 ${
                            isActive ? 'text-[#D32323]' : 'text-[#0d263a] group-hover:text-[#D32323]'
                          }`}
                        >
                          {item.title}
                        </h3>
                        <i
                          className={`fa-solid fa-arrow-right text-[11px] transition-all duration-300 ${
                            isActive
                              ? 'text-[#D32323] opacity-100 translate-x-0'
                              : 'text-[#0d263a]/40 opacity-0 -translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">{item.desc || item.subtitle}</p>
                    </div>

                    {/* Sweeping Bottom Progress Accent Bar */}
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0 left-0 h-[3px] bg-gradient-to-r from-[#D32323] to-[#0d263a] transition-all duration-700 ease-out ${
                        isActive ? 'w-full opacity-100' : 'w-0 opacity-0 group-hover:w-full group-hover:opacity-70'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. LIVE FISH PRE-BOOKING COUNTDOWN BANNER */}
        {prebookSec.isVisible !== false && (
        <div data-cms-key="fish_pre_booking" className="group/prebook rounded-3xl bg-[#0d263a] text-white p-5 sm:p-7 shadow-[0_14px_38px_rgba(20,21,24,0.16)] border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative overflow-hidden">
          <div
            className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#D32323]/25 blur-2xl pointer-events-none transition-transform duration-700 group-hover/prebook:scale-125"
            aria-hidden="true"
          />
          <div className="flex items-start sm:items-center gap-4 relative z-10">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#D32323] text-white inline-flex items-center justify-center shrink-0 shadow-lg shadow-red-600/30 transition-transform duration-500 group-hover/prebook:scale-105 group-hover/prebook:-rotate-6">
              <i className="fa-solid fa-fish-fins text-xl sm:text-2xl" />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-stone-300">
                <span className="w-2 h-2 rounded-full bg-[#D32323] animate-pulse" />
                <span>{prebookSec.badge || 'Coastal Catch Pre-Booking Open'}</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black tracking-tight mt-0.5 leading-snug">
                {prebookSec.title}
              </h2>
              <p className="text-xs sm:text-sm text-stone-300 mt-1">
                {prebookSec.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 relative z-10 shrink-0">
            <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-center min-w-[136px] transition-all duration-300 group-hover/prebook:border-[#ffd666]/45 group-hover/prebook:bg-white/[0.14]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-300">
                {prebookSec.fields?.countdownLabel || '10:00 PM Cutoff In'}
              </div>
              <div className="text-lg sm:text-xl font-black tracking-widest text-white tabular-nums">
                {countdown}
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate(prebookSec.ctaUrl || '/shop/seafood')}
              className="prebook-liquid-btn flex-1 sm:flex-none h-12 pl-5 pr-3 rounded-full font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-3 active:scale-95"
            >
              <span className="prebook-btn-label">{prebookSec.ctaLabel || 'Pre-Book Seafood'}</span>
              <span className="prebook-btn-orb" aria-hidden="true">
                <i className="fa-solid fa-arrow-right text-[11px]" />
              </span>
            </button>
          </div>
        </div>
        )}
      </div>
    </section>
  );
}

export default function SmartDealsSection() {
  const { catalog, coupons, navigate, applyCoupon, appliedCoupon, notifyToast, getCmsSection } = useStore();
  const [copiedCode, setCopiedCode] = useState('');
  const dealsSec = getCmsSection('deals_coupons', {
    badge: 'Instant Savings',
    title: "Tap to Apply Today's Best Coupons",
    ctaLabel: 'All Offers',
    ctaUrl: '/offers',
    fields: { occasionsTitle: 'Shop by Meal & Craving' },
  });
  if (dealsSec.isVisible === false) return null;

  const lowestPrice = (category) => {
    const prices = catalog
      .filter((p) => p.inStock && (category === 'seafood' ? isSeafoodCategory(p.category) : p.category === category))
      .map((p) => p.price);
    return prices.length > 0 ? `From ₹${Math.min(...prices)}` : 'See prices';
  };

  const handleCouponTap = (code) => {
    applyCoupon(code);
    setCopiedCode(code);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    notifyToast(`Coupon ${code} copied & applied to your cart!`);
    window.setTimeout(() => setCopiedCode(''), 2500);
  };

  return (
    <section data-cms-key="deals_coupons" className="py-8 sm:py-11 px-4 sm:px-8 bg-[#F8FAFC]">
      <div className="max-w-[1240px] mx-auto space-y-8 sm:space-y-11">
        {/* 4. SHOP BY MEAL & CRAVING (EDITORIAL PHOTO-FIRST LUXURY CARDS) */}
        <div className="space-y-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#D32323]">
                <span className="w-2 h-2 rounded-full bg-[#D32323]" />
                Curated For Your Kitchen
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-[#0d263a] tracking-tight mt-0.5">
                {dealsSec.fields?.occasionsTitle || 'Shop by Meal & Craving'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-4 py-2 rounded-full bg-[#0d263a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 shadow-sm"
            >
              <span>Explore All</span>
              <i className="fa-solid fa-arrow-right text-[10px]" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {OCCASIONS.map((item) => {
              const isRed = item.tone === 'red';
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => navigate(`/shop/${item.category}`)}
                  className="craving-editorial-card group relative overflow-hidden rounded-[26px] text-left bg-[#0d263a] text-white min-h-[255px] sm:min-h-[275px] flex flex-col justify-between p-4 sm:p-5 border border-[#0d263a]/15 shadow-[0_14px_32px_rgba(13,38,58,0.14)] cursor-pointer"
                >
                  {/* Full-Bleed Appetizing Dish Photography with Slow Cinematic Zoom */}
                  <img
                    src={item.image}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="craving-card-photo absolute inset-0 w-full h-full object-cover object-center"
                  />

                  {/* Deep Royal Navy Editorial Scrim (Preserves Photo Top, High-Contrast Bottom) */}
                  <div
                    className={`absolute inset-0 transition-opacity duration-500 ${
                      isRed
                        ? 'bg-gradient-to-t from-[#0d263a] via-[#0d263a]/80 to-[#D32323]/20'
                        : 'bg-gradient-to-t from-[#0d263a] via-[#0d263a]/82 to-[#0d263a]/20'
                    }`}
                    aria-hidden="true"
                  />

                  {/* Top Glass Badge + Floating Medallion Icon */}
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-md border ${
                        isRed
                          ? 'bg-[#D32323]/90 text-white border-white/25'
                          : 'bg-[#0d263a]/85 text-[#ffd666] border-[#ffd666]/35'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      {item.badge}
                    </span>
                    <span
                      className={`craving-card-icon w-9 h-9 rounded-full inline-flex items-center justify-center text-sm shadow-lg border border-white/25 ${
                        isRed ? 'bg-white text-[#D32323]' : 'bg-[#D32323] text-white'
                      }`}
                    >
                      <i className={`fa-solid ${item.icon}`} />
                    </span>
                  </div>

                  {/* Bottom Editorial Typography & Action Bar */}
                  <div className="relative z-10 mt-auto pt-16 space-y-2.5">
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-white/12 backdrop-blur-sm border border-white/15 text-[10px] font-bold text-[#ffd666] tracking-wide">
                      {item.metaTag}
                    </span>
                    <div>
                      <div className="font-black text-base sm:text-lg leading-tight text-white group-hover:text-[#ffd666] transition-colors duration-300">
                        {item.title}
                      </div>
                      <p className="text-xs text-slate-200/90 mt-1 line-clamp-2 leading-relaxed">
                        {item.subtitle}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-white tracking-tight">
                        {lowestPrice(item.category)}
                      </span>
                      <span className="craving-shop-pill inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D32323] text-white text-[11px] font-extrabold shadow-sm">
                        <span>Shop Now</span>
                        <i className="fa-solid fa-arrow-right text-[10px] group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>

                  {/* Sweeping Bottom Red-to-Gold Accent Line on Hover */}
                  <span className="craving-bottom-bar" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. ONE-TAP INSTANT COUPONS */}
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#D32323]">
                {dealsSec.badge || 'Instant Savings'}
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-[#0d263a] tracking-tight mt-0.5">
                {dealsSec.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate(dealsSec.ctaUrl || '/offers')}
              className="text-xs sm:text-sm font-extrabold text-[#D32323] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>{dealsSec.ctaLabel || 'All Offers'}</span>
              <i className="fa-solid fa-chevron-right text-[10px]" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
            {coupons.slice(0, 3).map((coupon) => {
              const c = { ...coupon, desc: describeCoupon(coupon), icon: COUPON_ICONS[coupon.type] };
              const isApplied = appliedCoupon === c.code || copiedCode === c.code;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => handleCouponTap(c.code)}
                  className={`group rounded-2xl p-4 border text-left transition-all flex items-center justify-between gap-3 ${
                    isApplied
                      ? 'bg-[#0d263a] text-white border-[#0d263a] shadow-md'
                      : 'bg-white border-stone-200 hover:border-[#D32323] hover:shadow-md'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-11 h-11 rounded-xl inline-flex items-center justify-center shrink-0 transition-colors ${
                        isApplied
                          ? 'bg-[#D32323] text-white'
                          : 'bg-[#FFF1F1] text-[#D32323] group-hover:bg-[#D32323] group-hover:text-white'
                      }`}
                    >
                      <i className={`fa-solid ${isApplied ? 'fa-check' : c.icon} text-sm`} />
                    </span>
                    <div className="min-w-0">
                      <div className={`font-black text-sm truncate ${isApplied ? 'text-white' : 'text-[#0d263a]'}`}>
                        {c.title}
                      </div>
                      <div className={`text-[11px] truncate ${isApplied ? 'text-stone-300' : 'text-stone-500'}`}>
                        {c.desc}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black tracking-wider border border-dashed shrink-0 ${
                      isApplied
                        ? 'bg-white text-[#0d263a] border-white'
                        : 'bg-[#FFF1F1] text-[#D32323] border-[#D32323]/40 group-hover:bg-[#D32323] group-hover:text-white'
                    }`}
                  >
                    {isApplied ? 'APPLIED' : c.code}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
