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

const COMPARISON_ROWS = [
  { feature: 'Hyderabad Express Delivery Fee', standard: 'As per your delivery zone', monthly: 'FREE ≥ ₹199', quarterly: 'FREE (No Minimum)' },
  { feature: 'Priority 07:00 AM Seafood Pre-Book Slot', standard: 'Standard Queue', monthly: 'Priority Access', quarterly: 'Guaranteed First Batch' },
  { feature: 'Custom Cutting Surcharges (Bengali / Boneless)', standard: 'As shown on the product', monthly: 'Standard', quarterly: '100% FREE' },
  { feature: 'Elite Wallet Cashback on Every Order', standard: '0%', monthly: '5% Cashback', quarterly: '7% Cashback' },
  { feature: 'Birthday Special Credit', standard: '—', monthly: '₹100 Bonus', quarterly: '₹250 Mutton Biryani Credit' },
  { feature: 'Dedicated Order & Substitution Support', standard: 'Standard Desk', monthly: 'Priority Support', quarterly: 'VIP Concierge' },
];

const MEMBERSHIP_FAQS = [
  {
    q: 'When do Elite Prime Membership benefits activate?',
    a: 'Immediately after activation. Free delivery and cashback apply automatically on your next order at checkout.',
  },
  {
    q: 'Does Free Express Delivery cover Extended Hyderabad zones?',
    a: 'Yes! Prime Quarterly covers both Primary and Extended Hyderabad PIN codes (500001–500115) with zero delivery fee.',
  },
  {
    q: 'How is Wallet Cashback credited?',
    a: '5% (Monthly) or 7% (Quarterly) of your paid order total is credited automatically to your Elite Wallet after order confirmation.',
  },
  {
    q: 'Can I combine Prime benefits with NEW20 or SEAFOOD15 coupons?',
    a: 'Yes, you can apply eligible coupon codes at checkout while enjoying Prime free delivery and priority slots.',
  },
];

export default function MembershipPage() {
  const { coupons, user, activateMembership, navigate, wallet, appliedCoupon, applyCoupon, canOrder, setActiveModal } = useStore();

  return (
    <div>
      <PageBanner
        cmsKey="membership_hero"
        title="Elite Prime Membership & Offers"
        subtitle="Complete plan details, exclusive Hyderabad coupons, free delivery benefits, zero custom-cut surcharges, and wallet cashback."
        crumbs={[{ label: 'Membership' }]}
      />
      <CustomCmsSections pageSlug="membership" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-10">
        {/* Plan Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {MEMBERSHIP_PLANS.map((plan) => {
            const isActive = user.membershipId === plan.id;
            const isPopular = Boolean(plan.badge);
            return (
              <div
                key={plan.id}
                className={`smooth-card rounded-3xl p-7 border flex flex-col justify-between gap-6 ${
                  isPopular
                    ? 'bg-elite-navy-gradient text-white border-t-4 border-t-[#d32323] border-x border-b border-[#1f4f73] shadow-xl hover:shadow-2xl'
                    : 'bg-white text-[#0d263a] border-2 border-red-100 border-t-4 border-t-[#d32323] shadow-sm hover:border-[#d32323] hover:shadow-xl'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-lg font-black ${isPopular ? 'text-white' : 'text-[#991b1b]'}`}>
                      {plan.name}
                    </span>
                    {plan.badge && (
                      <span className="px-3 py-1 rounded-full bg-[#ffb703] text-[#0d263a] text-[11px] font-black uppercase shadow-sm">
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className={`text-4xl font-black ${isPopular ? 'text-white' : 'text-[#d32323]'}`}>
                      ₹{plan.price}
                    </span>
                    <span className={`text-xs font-semibold ${isPopular ? 'text-[#d8e6ef]' : 'text-stone-500'}`}>
                      / {plan.period}
                    </span>
                  </div>

                  <ul className={`space-y-2.5 text-sm ${isPopular ? 'text-[#e2edf5]' : 'text-stone-700'}`}>
                    {plan.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2.5">
                        <i className={`fa-solid fa-circle-check mt-0.5 ${isPopular ? 'text-[#ffb703]' : 'text-[#d32323]'}`} />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isActive}
                  onClick={() => activateMembership(plan.id)}
                  className={`w-full py-3.5 rounded-xl font-extrabold text-sm transition-all duration-200 ${
                    isActive
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#d32323] hover:bg-red-700 text-white shadow-lg hover:scale-[1.01]'
                  }`}
                >
                  {isActive ? 'Currently Active ✓' : `Activate ${plan.name}`}
                </button>
              </div>
            );
          })}
        </section>

        {/* Exclusive Hyderabad Offers & Coupons */}
        <section className="space-y-5" id="membership-offers">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-[#d32323] text-xs font-extrabold uppercase tracking-wider">
                <i className="fa-solid fa-tags" /> Exclusive Hyderabad Offers
              </span>
              <h2 className="mt-2 text-2xl sm:text-3xl font-black text-[#991b1b] tracking-tight">
                Fresh Savings, Coupons &amp; Prime Benefits
              </h2>
              <p className="text-sm text-stone-600 mt-1">
                Apply instant coupon codes or unlock free express delivery &amp; wallet cashback across Hyderabad.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="self-start md:self-auto px-5 py-2.5 rounded-full bg-[#d32323] hover:bg-red-700 text-white text-xs font-extrabold shadow-sm hover:shadow-md transition-all duration-200 hover:scale-[1.02]"
            >
              Shop Fresh Cuts →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {coupons.map((coupon) => {
              const isApplied = appliedCoupon === coupon.code;
              return (
                <article
                  key={coupon.code}
                  className="group coupon-hover-card rounded-2xl p-5 flex flex-col justify-between gap-4 text-[#0d263a] shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-lg text-xs font-black tracking-wider bg-red-50 text-[#d32323] border border-red-200 group-hover:bg-[#d32323] group-hover:text-white group-hover:border-[#d32323] transition-colors">
                        {coupon.code}
                      </span>
                      <span className="text-[11px] font-bold text-stone-500 group-hover:text-[#ffb703] transition-colors">
                        Min ₹{coupon.minOrder}
                      </span>
                    </div>
                    <h3 className="mt-3 font-extrabold text-base text-[#991b1b] group-hover:text-white transition-colors">
                      {coupon.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600 group-hover:text-[#d8e6ef] transition-colors">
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
                    className={`w-full py-2.5 rounded-xl text-xs font-extrabold transition-all duration-200 ${
                      isApplied
                        ? 'bg-emerald-600 text-white'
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

        {/* Comparison Table */}
        <section className="bg-white rounded-3xl border border-red-100 overflow-hidden shadow-sm hover:shadow-lg transition-shadow duration-300">
          <div className="px-6 py-5 border-b border-red-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-[#991b1b]">Full Plan Comparison</h2>
              <p className="text-xs text-stone-500 mt-0.5">Every benefit included inside Elite Prime vs Standard orders</p>
            </div>
            <div className="text-xs font-bold text-stone-600">
              Current Wallet Balance: <span className="text-[#d32323] font-black">₹{wallet.balance}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-gradient-to-r from-[#17364a] via-[#1f4f73] to-[#17364a] text-white font-extrabold border-b-2 border-[#d32323] uppercase tracking-wider text-[11px] sm:text-xs">
                <tr>
                  <th className="py-4 px-6">Benefit</th>
                  <th className="py-4 px-4 text-slate-200">Standard</th>
                  <th className="py-4 px-4 text-amber-200">Prime Monthly</th>
                  <th className="py-4 px-6 text-amber-300">Prime Quarterly ★</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-50">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-red-50/40 transition-colors">
                    <td className="py-3.5 px-6 font-bold text-[#0d263a]">{row.feature}</td>
                    <td className="py-3.5 px-4 text-stone-500">{row.standard}</td>
                    <td className="py-3.5 px-4 font-semibold text-stone-800">{row.monthly}</td>
                    <td className="py-3.5 px-6 font-extrabold text-[#d32323]">{row.quarterly}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Membership FAQs & Quick Links */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 smooth-card bg-white rounded-3xl border border-red-100 overflow-hidden shadow-sm hover:shadow-xl">
            <div className="px-6 py-4 bg-gradient-to-r from-[#17364a] via-[#1f4f73] to-[#17364a] border-b-2 border-[#d32323] flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2.5">
                <i className="fa-solid fa-circle-question text-amber-300" aria-hidden="true" />
                Membership Questions
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                FAQs
              </span>
            </div>
            <div className="p-6 space-y-3">
              {MEMBERSHIP_FAQS.map((item, idx) => (
                <div
                  key={item.q}
                  className="p-4 rounded-2xl border border-stone-100 bg-stone-50/50 hover:bg-red-50/50 hover:border-red-200 transition-colors duration-300"
                >
                  <div className="font-extrabold text-sm text-[#17364a] flex items-start gap-2.5">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#d32323] text-white text-[10px] font-black shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{item.q}</span>
                  </div>
                  <p className="text-xs text-stone-600 mt-1.5 pl-7 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 self-start lg:sticky lg:top-24 smooth-card bg-elite-navy-gradient border-x border-b border-[#1f4f73] border-t-4 border-t-[#d32323] text-white rounded-3xl p-6 flex flex-col justify-between gap-5 shadow-xl hover:shadow-2xl">
            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase text-[#ffb703]">Ready to Order?</div>
              <h3 className="text-xl font-black">Combine Prime with Hyderabad Coupons</h3>
              <p className="text-xs text-[#d8e6ef] leading-relaxed">
                Apply a coupon right above or explore fresh chicken, mutton &amp; coastal seafood cuts.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="w-full py-2.5 rounded-xl bg-[#d32323] hover:bg-red-700 text-white font-extrabold text-xs shadow-md transition-all duration-200 hover:scale-[1.01]"
              >
                Browse Fresh Cuts →
              </button>
              <button
                type="button"
                onClick={() => navigate('/wallet')}
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 font-bold text-xs transition-all duration-200"
              >
                Open Elite Wallet (₹{wallet.balance})
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
