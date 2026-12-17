'use client';
import React from 'react';
import { MEMBERSHIP_PLANS, describeCoupon } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';

export default function OffersSection() {
  const { coupons, appliedCoupon, applyCoupon, navigate, canOrder, setActiveModal, user } = useStore();

  return (
    <section
      id="offers-deals"
      aria-labelledby="offers-section-title"
      className="py-12 px-4 sm:px-8"
      style={{ background: 'linear-gradient(180deg, #fff8f8 0%, #ffffff 100%)' }}
    >
      <div className="max-w-[1240px] mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-elite-red text-xs font-extrabold uppercase tracking-wider">
              <i className="fa-solid fa-tags" /> Exclusive Hyderabad Offers
            </span>
            <h2
              id="offers-section-title"
              className="mt-2 text-2xl sm:text-3xl font-black text-[#17364a] tracking-tight"
            >
              Fresh Savings, Coupons &amp; Prime Benefits
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Apply instant coupon codes or unlock free express delivery &amp; wallet cashback across Hyderabad.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/offers')}
            className="self-start md:self-auto px-5 py-2.5 rounded-full bg-elite-navy hover:bg-elite-navyLight text-white text-xs font-extrabold shadow-sm transition"
          >
            View All Offers &amp; Wallet →
          </button>
        </div>

        {/* Coupons Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {coupons.map((coupon, idx) => {
            const isApplied = appliedCoupon === coupon.code;
            const isFeatured = idx === 0;
            return (
              <article
                key={coupon.code}
                className={`rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all duration-[2500ms] ease-in-out border ${
                  isFeatured
                    ? 'bg-elite-navy-gradient text-white border-t-4 border-t-elite-red border-[#1f4f73] shadow-lg hover:shadow-xl hover:border-t-elite-gold hover:brightness-125'
                    : 'bg-white text-[#0d263a] border-stone-200 hover:border-elite-red hover:bg-red-100/80 hover:shadow-md shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-black tracking-wider ${
                        isFeatured ? 'bg-elite-red text-white' : 'bg-red-50 text-elite-red border border-red-200'
                      }`}
                    >
                      {coupon.code}
                    </span>
                    <span className={`text-[11px] font-bold ${isFeatured ? 'text-elite-gold' : 'text-stone-500'}`}>
                      Min ₹{coupon.minOrder}
                    </span>
                  </div>
                  <h3 className={`mt-3 font-extrabold text-base ${isFeatured ? 'text-white' : 'text-[#17364a]'}`}>
                    {coupon.title}
                  </h3>
                  <p className={`mt-1 text-xs leading-relaxed ${isFeatured ? 'text-[#d8e6ef]' : 'text-stone-600'}`}>
                    {describeCoupon(coupon)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!canOrder) {
                      setActiveModal('location');
                      return;
                    }
                    applyCoupon(coupon.code);
                  }}
                  className={`w-full py-2.5 rounded-xl text-xs font-extrabold transition ${
                    isApplied
                      ? 'bg-emerald-600 text-white'
                      : isFeatured
                      ? 'bg-white text-elite-navy hover:bg-red-50'
                      : 'bg-elite-red hover:bg-red-700 text-white'
                  }`}
                >
                  {isApplied ? 'Applied ✓' : 'Apply Offer'}
                </button>
              </article>
            );
          })}
        </div>

        {/* Prime Membership Highlight Banner */}
        <div className="bg-elite-navy-gradient border-t-4 border-elite-red rounded-3xl p-6 sm:p-8 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xl">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-elite-gold text-[11px] font-extrabold uppercase tracking-wider">
              <i className="fa-solid fa-crown" /> Elite Prime Membership
            </div>
            <h3 className="text-xl sm:text-2xl font-black">
              Free Express Delivery, Priority 7 AM Seafood Slots &amp; Up to 7% Wallet Cashback
            </h3>
            <p className="text-xs sm:text-sm text-[#d8e6ef]">
              Plans start at ₹{MEMBERSHIP_PLANS[0].price}/month. Includes birthday biryani credits and zero surcharge on custom Bengali or boneless cuts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/offers')}
              className="px-6 py-3 rounded-xl bg-elite-red hover:bg-red-700 text-white font-extrabold text-sm shadow-lg transition"
            >
              {user.membershipId ? 'Manage Prime Plan' : 'Explore Prime Plans →'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
