'use client';

import React, { useEffect, useState } from 'react';

const STATUS_MESSAGES = [
  'Preparing 0–4°C Cold-Chain Cuts…',
  'Sourcing Fresh Coastal & Farm Catch…',
  'Setting Up Express Hyderabad Delivery…',
];

interface FoodTechPreloaderProps {
  compact?: boolean;
  fadingOut?: boolean;
}

export const FoodTechPreloader: React.FC<FoodTechPreloaderProps> = ({
  compact = false,
  fadingOut = false,
}) => {
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    const t = window.setInterval(() => {
      setMsgIdx((prev) => (prev + 1) % STATUS_MESSAGES.length);
    }, 900);
    return () => window.clearInterval(t);
  }, []);

  if (compact) {
    return (
      <div className="min-h-[52vh] flex flex-col items-center justify-center gap-4 px-4 py-12 bg-white">
        <div className="relative flex h-20 w-20 items-center justify-center">
          <span className="foodtech-orbit-ring absolute inset-0 rounded-full border-2 border-dashed border-[#D32323]/60" />
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0d263a] text-white shadow-lg">
            <img
              src="/assets/images/elite-logo.png"
              alt="Elite Nonveg"
              className="h-9 w-9 object-contain"
            />
          </div>
        </div>
        <div className="text-center">
          <div className="text-xs font-black uppercase tracking-[0.2em] text-[#D32323]">
            Elite Nonveg
          </div>
          <div className="mt-1 text-xs font-semibold text-stone-500">
            {STATUS_MESSAGES[msgIdx]}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[2000] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-white via-[#FFF9F9] to-[#F6F7F9] px-6 transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle Ambient FoodTech Glow */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-80 w-80 rounded-full bg-[#D32323]/10 blur-3xl"
        aria-hidden="true"
      />

      {/* Centerpiece: Fresh-Cut Plate + Orbiting FoodTech Badges */}
      <div className="relative flex h-44 w-44 items-center justify-center">
        {/* Outer soft pulsing cold-chain halo */}
        <span
          className="foodtech-halo absolute inset-1 rounded-full border border-[#D32323]/20"
          aria-hidden="true"
        />

        {/* Rotating precision red/charcoal ring with 3 FoodTech orbit icons */}
        <div className="foodtech-orbit-ring absolute inset-0 rounded-full border-[2.5px] border-transparent border-t-[#D32323] border-r-[#D32323]/40 border-b-[#0d263a]/25">
          {/* Orbit Icon 1: Fresh Chicken / Meat */}
          <span className="foodtech-orbit-counter absolute -top-3.5 left-1/2 -translate-x-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-[#D32323] text-white shadow-md ring-2 ring-white">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
              <path d="M15.5 3C12.46 3 10 5.46 10 8.5c0 .93.23 1.8.64 2.57l-3.9 3.9a1.5 1.5 0 0 0-2.12 0 1.5 1.5 0 0 0 0 2.12c.29.29.68.44 1.06.44a1.5 1.5 0 0 0 1.06 2.56 1.5 1.5 0 0 0 1.5-1.5c0-.38-.15-.77-.44-1.06l3.9-3.9c.77.41 1.64.64 2.57.64 3.04 0 5.5-2.46 5.5-5.5S18.54 3 15.5 3z" />
            </svg>
          </span>

          {/* Orbit Icon 2: Coastal Fish / Seafood */}
          <span className="foodtech-orbit-counter absolute bottom-2 left-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#0d263a] text-white shadow-md ring-2 ring-white">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
              <path d="M12 5C7.5 5 4.2 8.2 2 12c2.2 3.8 5.5 7 10 7 3.2 0 5.8-1.6 7.5-3.8L22 17v-10l-2.5 1.8C17.8 6.6 15.2 5 12 5zm-3.5 5.5A1.5 1.5 0 1 1 7 12a1.5 1.5 0 0 1 1.5-1.5z" />
            </svg>
          </span>

          {/* Orbit Icon 3: Cold-Chain Chilled 0-4C */}
          <span className="foodtech-orbit-counter absolute bottom-2 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#D32323] shadow-md ring-2 ring-[#D32323]/25">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 stroke-current" fill="none" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true">
              <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
            </svg>
          </span>
        </div>

        {/* Rising Freshness Steam Wisps above Cloche */}
        <div className="pointer-events-none absolute -top-2 flex gap-2" aria-hidden="true">
          <span className="foodtech-steam h-3.5 w-1 rounded-full bg-[#D32323]/35" style={{ animationDelay: '0s' }} />
          <span className="foodtech-steam h-4.5 w-1 rounded-full bg-[#0d263a]/30" style={{ animationDelay: '0.25s' }} />
          <span className="foodtech-steam h-3.5 w-1 rounded-full bg-[#D32323]/35" style={{ animationDelay: '0.5s' }} />
        </div>

        {/* Center FoodTech Plate Card holding Brand Logo */}
        <div className="foodtech-float relative z-10 flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white shadow-[0_14px_38px_rgba(20,21,24,0.14)] ring-4 ring-[#FFF1F1] border border-stone-200/80">
          <img
            src="/assets/images/elite-logo.png"
            alt="Elite Nonveg"
            className="h-16 w-auto object-contain"
          />
          <span className="mt-0.5 rounded-full bg-[#0d263a] px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-white">
            0–4°C Fresh
          </span>
        </div>
      </div>

      {/* Brand Title & FoodTech Tagline */}
      <div className="relative z-10 mt-6 text-center space-y-2">
        <div className="flex items-center justify-center gap-2">
          <span className="h-px w-6 bg-[#D32323]/50" />
          <span className="text-[11px] font-black uppercase tracking-[0.24em] text-[#D32323]">
            Elite Nonveg
          </span>
          <span className="h-px w-6 bg-[#D32323]/50" />
        </div>

        <p className="text-lg sm:text-xl font-black tracking-tight text-[#0d263a]">
          Cut Fresh After You Order
        </p>

        {/* Smooth Shimmer Progress Track */}
        <div className="mx-auto mt-3 h-1.5 w-52 overflow-hidden rounded-full bg-stone-200/90">
          <div className="foodtech-progress-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#0d263a] via-[#D32323] to-[#0d263a]" />
        </div>

        {/* Live Cycling FoodTech Status Pill */}
        <div className="pt-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#0d263a] shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[#D32323] animate-pulse" />
            <span>{STATUS_MESSAGES[msgIdx]}</span>
          </span>
        </div>

        {/* 3 Crisp FoodTech Trust Chips */}
        <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
          <span>Fresh Chicken</span>
          <span className="text-[#D32323]">•</span>
          <span>Tender Mutton</span>
          <span className="text-[#D32323]">•</span>
          <span>Coastal Seafood</span>
        </div>
      </div>
    </div>
  );
};

export default FoodTechPreloader;
