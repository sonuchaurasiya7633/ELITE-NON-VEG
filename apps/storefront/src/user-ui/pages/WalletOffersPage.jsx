'use client';
import React from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { MEMBERSHIP_PLANS, describeCoupon } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';

const SERVICE_HIGHLIGHTS = [
  {
    icon: 'fa-drumstick-bite',
    title: 'Chicken & Mutton Cuts',
    desc: 'Choose curry cuts, biryani pieces, boneless meat or keema. We prepare your chicken or mutton after you order.',
    featured: true,
    category: 'chicken',
  },
  {
    icon: 'fa-fish',
    title: 'Fresh Fish & Seafood',
    desc: 'Choose freshwater fish, sea fish, prawns or crab. For fish orders, tell us how you’d like it cut.',
    featured: false,
    category: 'fish',
  },
  {
    icon: 'fa-pepper-hot',
    title: 'Ready-to-Cook & Pickles',
    desc: 'Cook marinated chicken tikka or spiced fish at home. Serve chicken, mutton, fish or prawn pickle alongside rice.',
    featured: false,
    category: 'pickles',
  },
  {
    icon: 'fa-motorcycle',
    title: 'Hyderabad Doorstep Delivery',
    desc: 'Pre-book a morning or evening slot for seafood. Other products arrive the same day within 180 minutes.',
    featured: false,
    category: null,
  },
];

export default function WalletOffersPage() {
  const {
    wallet,
    topUpWallet,
    user,
    activateMembership,
    coupons,
    appliedCoupon,
    applyCoupon,
    canOrder,
    setActiveModal,
    navigate,
    notifyToast,
  } = useStore();

  const copyReferral = async () => {
    try {
      await navigator.clipboard.writeText(user.referralCode);
      notifyToast(`Copied ${user.referralCode}!`);
    } catch {
      notifyToast(`Referral code: ${user.referralCode}`);
    }
  };

  return (
    <div>
      <PageBanner
        cmsKey="offers_hero"
        title="Offers, Prime Membership & Elite Wallet"
        subtitle="Apply instant Hyderabad coupon codes, unlock Prime delivery benefits, manage wallet credits, and explore our fresh-cut services."
        crumbs={[{ label: 'Offers & Wallet' }]}
      />
      <CustomCmsSections pageSlug="offers" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-10">
        {/* Fresh Savings & Coupon Cards (Updated UI) */}
        <section className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-[#d32323] text-xs font-extrabold uppercase tracking-wider">
                <i className="fa-solid fa-tags" /> Exclusive Hyderabad Offers
              </span>
              <h2 className="mt-2 text-2xl sm:text-3xl font-black text-[#17364a] tracking-tight">
                Fresh Savings, Coupons &amp; Prime Benefits
              </h2>
              <p className="text-sm text-stone-600 mt-1">
                Apply instant coupon codes or unlock free express delivery &amp; wallet cashback across Hyderabad.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="self-start md:self-auto px-5 py-2.5 rounded-full bg-[#0d263a] hover:bg-[#174260] text-white text-xs font-extrabold shadow-sm transition"
            >
              Shop Fresh Cuts →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {coupons.map((coupon, idx) => {
              const isApplied = appliedCoupon === coupon.code;
              const isFeatured = idx === 0;
              return (
                <article
                  key={coupon.code}
                  className={`rounded-2xl p-5 flex flex-col justify-between gap-4 transition border ${
                    isFeatured
                      ? 'bg-elite-navy-gradient text-white border-t-4 border-t-[#d32323] border-[#1f4f73] shadow-lg'
                      : 'bg-white text-[#0d263a] border-stone-200 hover:border-red-300 shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-black tracking-wider ${
                          isFeatured ? 'bg-[#d32323] text-white' : 'bg-red-50 text-[#d32323] border border-red-200'
                        }`}
                      >
                        {coupon.code}
                      </span>
                      <span className={`text-[11px] font-bold ${isFeatured ? 'text-[#ffb703]' : 'text-stone-500'}`}>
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
                      navigate('/cart');
                    }}
                    className={`w-full py-2.5 rounded-xl text-xs font-extrabold transition ${
                      isApplied
                        ? 'bg-emerald-600 text-white'
                        : isFeatured
                        ? 'bg-white text-[#0d263a] hover:bg-red-50'
                        : 'bg-[#d32323] hover:bg-red-700 text-white'
                    }`}
                  >
                    {isApplied ? 'Applied ✓' : 'Apply Offer'}
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* Wallet & Prime Membership */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Wallet */}
          <div className="lg:col-span-6 bg-white rounded-3xl border border-stone-200 p-6 space-y-5">
            <div className="p-6 rounded-2xl bg-gradient-to-br from-[#d32323] to-[#9b1414] text-white flex items-center justify-between">
              <div>
                <div className="text-xs uppercase font-bold text-red-100">Elite Wallet Balance</div>
                <div className="text-4xl font-black mt-1">₹{wallet.balance}</div>
              </div>
              <div className="flex flex-col gap-2">
                {[250, 500].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => topUpWallet(amt)}
                    className="px-4 py-1.5 rounded-xl bg-white text-[#d32323] text-xs font-black hover:bg-red-50"
                  >
                    + Add ₹{amt}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
              <div className="font-extrabold text-[#0d263a]">Refer &amp; Earn ₹100 Credit</div>
              <p className="text-stone-600">
                Friends get 20% off (max ₹200) with code <strong>{user.referralCode}</strong>.
              </p>
              <div className="flex gap-2">
                <code className="flex-1 px-3 py-2 rounded-xl bg-white border border-amber-300 font-black text-sm text-[#0d263a]">
                  {user.referralCode}
                </code>
                <button
                  type="button"
                  onClick={copyReferral}
                  className="px-4 py-2 rounded-xl bg-[#0d263a] hover:bg-[#174260] text-white font-bold"
                >
                  Copy
                </button>
              </div>
            </div>

            <div className="divide-y divide-stone-100 border border-stone-200 rounded-2xl overflow-hidden text-xs">
              {wallet.transactions.map((tx) => (
                <div key={tx.id} className="px-4 py-3 flex justify-between">
                  <div>
                    <div className="font-bold text-[#0d263a]">{tx.title}</div>
                    <div className="text-stone-400">{tx.date}</div>
                  </div>
                  <span className={`font-black ${tx.amount >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {tx.amount >= 0 ? `+₹${tx.amount}` : `-₹${Math.abs(tx.amount)}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Elite Prime Membership */}
          <div className="lg:col-span-6 bg-white rounded-3xl border border-stone-200 p-6 space-y-4">
            <div>
              <h2 className="font-black text-lg text-[#17364a]">Elite Prime Membership Plans</h2>
              <p className="text-xs text-stone-500 mt-1">
                Free express delivery, priority 7 AM seafood pre-booking &amp; up to 7% wallet cashback.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {MEMBERSHIP_PLANS.map((plan) => {
                const active = user.membershipId === plan.id;
                return (
                  <div
                    key={plan.id}
                    className={`p-5 rounded-2xl border space-y-3 flex flex-col justify-between ${
                      active ? 'border-emerald-600 bg-emerald-50/50' : 'border-stone-200'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="font-black text-base text-[#17364a]">{plan.name}</div>
                      <div className="text-2xl font-black text-[#d32323]">
                        ₹{plan.price} <span className="text-xs text-stone-500 font-semibold">/ {plan.period}</span>
                      </div>
                      <ul className="space-y-1.5 text-stone-600">
                        {plan.perks.map((p) => (
                          <li key={p}>• {p}</li>
                        ))}
                      </ul>
                    </div>
                    <button
                      type="button"
                      disabled={active}
                      onClick={() => activateMembership(plan.id)}
                      className="w-full py-2.5 rounded-xl bg-[#d32323] hover:bg-red-700 disabled:bg-emerald-600 text-white font-extrabold"
                    >
                      {active ? 'Active Plan ✓' : 'Activate Plan'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
