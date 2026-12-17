'use client';
import React, { useMemo, useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { isGroceryCategory, isSeafoodCategory } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';

export default function CartPage() {
  const {
    cart,
    setCart,
    appliedCoupon,
    applyCoupon,
    clearCoupon,
    activeZone,
    catalog,
    coupons,
    computeDiscount,
    addToCart,
    navigate,
    syncLegacyCart,
    canOrder,
    setActiveModal,
    getCmsSection,
  } = useStore();
  const cartSec = getCmsSection('cart_header', {
    title: 'Shopping Cart',
    subtitle: 'Review your cuts, apply coupons, and proceed to Hyderabad express checkout.',
    ctaLabel: 'Browse Fresh Cuts',
    ctaUrl: '/shop',
    fields: {
      emptyTitle: 'Your cart is empty',
      emptySubtitle: 'Explore fresh chicken, mutton, coastal seafood, and pickles.',
    },
  });

  const [couponInput, setCouponInput] = useState('');

  const updateQty = (index, delta) => {
    setCart((prev) => {
      const next = prev
        .map((item, idx) => (idx === index ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0);
      syncLegacyCart(next, appliedCoupon);
      return next;
    });
  };

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.qty, 0), [cart]);
  const { discount, freeDelivery } = useMemo(() => computeDiscount(subtotal, appliedCoupon), [computeDiscount, subtotal, appliedCoupon]);
  const deliveryFee = subtotal >= activeZone.freeAbove || subtotal === 0 || freeDelivery ? 0 : activeZone.deliveryFee;
  const total = Math.max(0, subtotal - discount + deliveryFee);

  const seafoodItems = cart.filter((i) => i.fulfilmentType === 'seafood_prebook' || isSeafoodCategory(i.category));
  const meatItems = cart.filter((i) => i.fulfilmentType !== 'seafood_prebook' && !isSeafoodCategory(i.category));

  const inCart = new Set(cart.map((item) => item.id));
  const upsells = catalog.filter((p) => p.inStock && !inCart.has(p.id) && isGroceryCategory(p)).slice(0, 3);
  const missing = Math.max(0, activeZone.minOrder - subtotal);

  return (
    <div>
      <PageBanner
        title={`${cartSec.title || 'Shopping Cart'} (${cart.reduce((s, i) => s + i.qty, 0)})`}
        subtitle={cartSec.subtitle}
        crumbs={[{ label: 'Shopping Cart' }]}
      />
      <CustomCmsSections pageSlug="cart" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
        {cart.length === 0 ? (
          <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center space-y-4">
            <i className="fa-solid fa-basket-shopping text-5xl text-stone-300" />
            <h2 className="text-xl font-black text-[#0d263a]">{cartSec.fields?.emptyTitle || 'Your cart is empty'}</h2>
            <p className="text-sm text-stone-500">{cartSec.fields?.emptySubtitle || 'Explore fresh chicken, mutton, coastal seafood, and pickles.'}</p>
            <button
              type="button"
              onClick={() => navigate(cartSec.ctaUrl || '/shop')}
              className="px-6 py-3 rounded-xl bg-elite-red text-white font-extrabold text-sm"
            >
              {cartSec.ctaLabel || 'Browse Fresh Cuts'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-4">
              {seafoodItems.length > 0 && meatItems.length > 0 && (
                <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-900 font-bold">
                  <i className="fa-regular fa-clock mr-1.5" />
                  Fish and seafood are fresh from the morning catch. This whole order comes tomorrow morning between 8:00 AM and 12:00 PM.
                </div>
              )}

              <div className="bg-white rounded-3xl border border-stone-200 divide-y divide-stone-100 overflow-hidden">
                {cart.map((item, idx) => (
                  <div key={`${item.name}-${idx}`} className="p-4 sm:p-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <img
                        src={item.img.startsWith('http') || item.img.startsWith('/') ? item.img : `/${item.img}`}
                        alt={item.name}
                        className="w-16 h-16 rounded-2xl object-cover border border-stone-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm text-[#0d263a] truncate">{item.name}</div>
                        <div className="text-xs text-stone-500 mt-0.5">
                          {[item.weight || '500g', item.cut, item.fulfilmentType === 'seafood_prebook' ? 'Seafood Pre-Book' : 'Same-Day 180m']
                            .filter(Boolean)
                            .join(' • ')}
                        </div>
                        <div className="text-sm font-black text-elite-red mt-1">₹{item.price}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="flex items-center border border-stone-300 rounded-xl overflow-hidden">
                        <button type="button" onClick={() => updateQty(idx, -1)} className="px-3 py-1.5 font-bold hover:bg-stone-100">-</button>
                        <span className="px-3 text-xs font-extrabold">{item.qty}</span>
                        <button type="button" onClick={() => updateQty(idx, 1)} className="px-3 py-1.5 font-bold hover:bg-stone-100">+</button>
                      </div>
                      <div className="w-16 text-right font-black text-sm text-[#0d263a]">
                        ₹{item.price * item.qty}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Cart Upsells */}
              {upsells.length > 0 && <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                  Add Grocery to the Same Order
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {upsells.map((up) => (
                    <div key={up.id} className="p-3 rounded-2xl border border-stone-200 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-[#0d263a] truncate">{up.name}</div>
                        <div className="text-stone-500">₹{up.price}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addToCart(up)}
                        className="px-2.5 py-1.5 rounded-lg bg-elite-navy text-white font-bold shrink-0"
                      >
                        + Add
                      </button>
                    </div>
                  ))}
                </div>
              </div>}
            </div>

            {/* Right Summary */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
                <div className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                  Apply Coupon
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Coupon code"
                    className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-xs uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (applyCoupon(couponInput)) setCouponInput('');
                    }}
                    className="px-4 py-2 rounded-xl bg-elite-navy text-white text-xs font-bold"
                  >
                    Apply
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {coupons.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => applyCoupon(c.code)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        appliedCoupon === c.code
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-stone-50 border-stone-200 text-stone-700'
                      }`}
                    >
                      {c.code}
                    </button>
                  ))}
                  {appliedCoupon && (
                    <button type="button" onClick={clearCoupon} className="text-[11px] text-red-600 font-bold ml-1">
                      Remove
                    </button>
                  )}
                </div>

                <div className="border-t border-stone-200 pt-3 space-y-2 text-xs">
                  <div className="flex justify-between"><span>Subtotal</span><span className="font-bold">₹{subtotal}</span></div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-bold">
                      <span>Discount ({appliedCoupon})</span><span>-₹{discount}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Delivery ({activeZone.tier})</span>
                    <span className="font-bold">{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</span>
                  </div>
                  <div className="border-t border-stone-200 pt-2 flex justify-between text-base font-black text-[#0d263a]">
                    <span>Total Payable</span><span>₹{total}</span>
                  </div>
                </div>

                {canOrder && missing > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-semibold">
                    Add ₹{missing} more to order. The smallest order in your area is ₹{activeZone.minOrder}.
                  </div>
                )}
                {!canOrder && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-semibold">
                    Ordering is disabled outside Hyderabad. Enter a serviceable Hyderabad PIN code to unlock checkout.
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => (canOrder ? navigate('/checkout') : setActiveModal('location'))}
                  className="w-full py-3 rounded-xl bg-elite-red hover:bg-red-700 text-white font-extrabold text-sm shadow-lg"
                >
                  {canOrder ? 'Proceed to Checkout →' : 'Enter Hyderabad PIN to Checkout'}
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
