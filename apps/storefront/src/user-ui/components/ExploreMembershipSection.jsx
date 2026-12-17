'use client';
import React from 'react';
import { MEMBERSHIP_PLANS } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';

export default function ExploreMembershipSection() {
  const { navigate, user, getCmsSection } = useStore();
  const sec = getCmsSection('explore_membership', {
    badge: 'Elite Prime Membership',
    title: 'Explore Membership & Unlock Prime Freshness Benefits',
    subtitle:
      'Enjoy exclusive Hyderabad coupon offers, free express delivery, priority 7:00 AM coastal seafood pre-booking slots, zero surcharge on custom cuts, and up to 7% wallet cashback inside Membership.',
    ctaLabel: 'Explore Membership',
    ctaUrl: '/membership',
    fields: { pricePrefix: 'Plans Starting From' },
    items: [
      { title: 'Free Delivery', subtitle: 'Across Hyderabad zones', icon: 'fa-truck-fast' },
      { title: 'Zero Cut Fee', subtitle: 'Bengali, Boneless & Biryani cuts', icon: 'fa-scissors' },
      { title: 'Up to 7% Cashback', subtitle: 'Credited to Elite Wallet', icon: 'fa-coins' },
    ],
  });


  if (sec.isVisible === false) return null;

  return (
    <section
      id="explore-membership"
      data-cms-key="explore_membership"
      aria-labelledby="explore-membership-title"
      className="py-8 sm:py-11 px-4 sm:px-8 bg-[#f8fafc]"
    >
      <div className="max-w-[1240px] mx-auto">
        <div className="bg-elite-navy-gradient border-t-4 border-[#d32323] rounded-3xl p-7 sm:p-10 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-4 max-w-2xl">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[#ffb703] text-xs font-extrabold uppercase tracking-wider">
              <i className="fa-solid fa-crown" /> {sec.badge}
            </span>

            <h2 id="explore-membership-title" className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
              {sec.title}
            </h2>

            <p className="text-sm text-[#d8e6ef] leading-relaxed">
              {sec.subtitle}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
              {(sec.items || []).slice(0, 3).map((perk, idx) => (
                <div key={idx} className="p-3.5 rounded-2xl bg-white/10 border border-white/10 flex items-start gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[#ffb703]/20 text-[#ffb703] inline-flex items-center justify-center shrink-0">
                    <i className={`fa-solid ${perk.icon || 'fa-check'} text-xs`} />
                  </span>
                  <div>
                    <div className="font-extrabold text-[#ffb703]">{perk.title}</div>
                    <div className="text-[#d8e6ef] mt-0.5">{perk.subtitle || perk.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-2xl p-6 lg:w-80 shrink-0 space-y-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-[#c4d8e6] font-bold">
                {sec.fields?.pricePrefix || 'Plans Starting From'}
              </div>
              <div className="text-3xl font-black text-white mt-1">
                ₹{MEMBERSHIP_PLANS[0].price} <span className="text-xs font-semibold text-[#d8e6ef]">/ month</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate(sec.ctaUrl || '/membership')}
              className="uiverse-btn uiverse-btn-white w-full py-3.5 px-5 rounded-xl bg-[#d32323] text-white font-extrabold text-sm shadow-lg transition flex items-center justify-center gap-2"
            >
              <span>{user.membershipId ? 'View Active Membership' : sec.ctaLabel || 'Explore Membership'}</span>
              <i className="fa-solid fa-arrow-right" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
