'use client';
import React, { useEffect, useState } from 'react';
import { describeCoupon } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';

export default function CartDrawer() {
  const {
    catalog,
    cart,
    setCart,
    addToCart,
    cartDrawerOpen,
    setCartDrawerOpen,
    appliedCoupon,
    applyCoupon,
    activeZone,
    coupons,
    computeDiscount,
    navigate,
  } = useStore();
  const [couponInput, setCouponInput] = useState('');

  useEffect(() => {
    if (!cartDrawerOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setCartDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cartDrawerOpen, setCartDrawerOpen]);

  if (!cartDrawerOpen) return null;

  const updateQty = (index, delta) => {
    setCart((prev) =>
      prev
        .map((item, idx) => (idx === index ? { ...item, qty: (Number(item.qty) || 1) + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const removeItem = (index) => {
    setCart((prev) => prev.filter((_, idx) => idx !== index));
  };

  const totalQty = cart.reduce((s, i) => s + (Number(i.qty) || 0), 0);
  const subtotal = cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1), 0);
  const freeThreshold = activeZone.freeAbove;
  const remainingForFree = Math.max(0, freeThreshold - subtotal);
  const progressPct = freeThreshold > 0 ? Math.min(100, Math.round((subtotal / freeThreshold) * 100)) : 100;
  const { discount, freeDelivery } = computeDiscount(subtotal, appliedCoupon);
  const deliveryFee = subtotal === 0 || subtotal >= freeThreshold || freeDelivery ? 0 : activeZone.deliveryFee;
  const toPay = Math.max(0, subtotal - discount + deliveryFee);

  // The coupon that saves the most on this cart, when none is applied yet
  const suggestedCoupon = appliedCoupon
    ? null
    : (coupons || [])
        .map((coupon) => ({ coupon, saved: computeDiscount(subtotal, coupon.code).discount }))
        .filter((entry) => entry.saved > 0)
        .sort((a, b) => b.saved - a.saved)[0]?.coupon;

  const cartIds = new Set(cart.map((c) => c.id));
  const quickUpsells = (catalog || [])
    .filter((p) => !cartIds.has(p.id) && p.inStock !== false)
    .sort((a, b) => Number(a.price) - Number(b.price))
    .slice(0, 3);

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    applyCoupon?.(couponInput.trim().toUpperCase());
    setCouponInput('');
  };

  return (
    <div className="fixed inset-0 z-[1500] flex" role="dialog" aria-modal="true" aria-label="Your Fresh Order">
      <div
        className="fixed inset-0 bg-[#0d263a]/50 backdrop-blur-[1px]"
        onClick={() => setCartDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside className="fixed inset-y-0 right-0 z-10 w-full max-w-sm bg-white h-full shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <i className="fa-solid fa-bag-shopping text-[#d32323] text-base" aria-hidden="true" />
            <h2 className="font-black text-base text-[#0d263a]">Your Fresh Order ( {totalQty} )</h2>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCartDrawerOpen(false);
            }}
            className="w-8 h-8 rounded-full bg-stone-100 hover:bg-[#FFF1F1] text-stone-700 hover:text-[#D32323] flex items-center justify-center transition cursor-pointer"
            aria-label="Close cart drawer"
          >
            <i className="fa-solid fa-xmark text-sm" />
          </button>
        </div>

        {/* Swiggy-style Savings & Free Express Delivery Progress */}
        <div className="px-5 py-3 bg-[#fdf6ec] border-b border-amber-100 space-y-2">
          <div className="text-xs text-[#78350f] font-medium">
            {remainingForFree > 0 ? (
              <>
                Add <strong>₹{remainingForFree}</strong> more to unlock{' '}
                <strong className="font-extrabold">FREE EXPRESS DELIVERY</strong>{' '}
                <span className="text-emerald-700 font-bold">(Save ₹{activeZone.deliveryFee})</span>
              </>
            ) : (
              <>
                <strong className="text-emerald-700">FREE Delivery unlocked!</strong>
                {suggestedCoupon && (
                  <>
                    {' '}Apply <strong>{suggestedCoupon.code}</strong>: {describeCoupon(suggestedCoupon)}
                  </>
                )}
              </>
            )}
          </div>
          <div className="h-1.5 w-full rounded-full bg-amber-200/70 overflow-hidden">
            <div
              className="h-full bg-[#b45309] rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Cart Items / Empty State */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4 space-y-2">
              <i className="fa-solid fa-basket-shopping text-4xl text-stone-300 mb-1" aria-hidden="true" />
              <div className="text-sm font-extrabold text-[#0d263a]">Your cart is empty</div>
              <p className="text-xs text-stone-500">Add fresh cuts from today&apos;s menu to get started!</p>
            </div>
          ) : (
            cart.map((item, idx) => (
              <div key={`${item.id}-${idx}`} className="p-3 rounded-2xl border border-stone-200 bg-white flex gap-3 items-center">
                <img
                  src={item.img?.startsWith('http') || item.img?.startsWith('/') ? item.img : `/${item.img}`}
                  alt={item.name}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 bg-stone-100"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-[#0d263a] truncate">{item.name}</div>
                  <div className="text-[11px] text-stone-500 truncate">
                    {item.weight}{item.cut ? ` • ${item.cut}` : ''}
                  </div>
                  <div className="text-xs font-black text-[#d32323] mt-1">₹{Number(item.price) * (Number(item.qty) || 1)}</div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="text-[11px] text-stone-400 hover:text-red-600"
                    aria-label={`Remove ${item.name}`}
                  >
                    <i className="fa-regular fa-trash-can" />
                  </button>
                  <div className="inline-flex items-center border border-stone-200 rounded-lg overflow-hidden text-xs">
                    <button
                      type="button"
                      onClick={() => updateQty(idx, -1)}
                      className="px-2 py-1 font-bold hover:bg-stone-100"
                    >
                      −
                    </button>
                    <span className="px-2 font-extrabold">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(idx, 1)}
                      className="px-2 py-1 font-bold hover:bg-stone-100"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Quick Add to Unlock Savings */}
        {quickUpsells.length > 0 && (
          <div className="px-4 py-2.5 border-t border-stone-100 bg-stone-50/70 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-stone-500">
              {remainingForFree > 0 ? 'Add to Unlock Free Delivery' : 'Complete Your Meal'}
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {quickUpsells.map((up) => (
                <div
                  key={up.id}
                  className="min-w-[175px] p-2 rounded-xl bg-white border border-stone-200 flex items-center justify-between gap-2 shrink-0"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#0d263a] truncate">{up.name}</div>
                    <div className="text-[11px] font-black text-[#d32323]">₹{up.price}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => addToCart(up)}
                    className="px-2.5 py-1 rounded-lg bg-[#d32323] hover:bg-[#b71c1c] text-white text-[11px] font-extrabold shrink-0 transition"
                  >
                    + Add
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Coupon + Summary + Checkout CTA */}
        <div className="border-t border-stone-200 bg-white">
          <form onSubmit={handleApplyCoupon} className="p-4 border-b border-stone-100 flex gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              placeholder="COUPON CODE"
              className="flex-1 px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold uppercase placeholder:text-stone-400 outline-none focus:border-stone-400"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#0d263a] hover:bg-[#0d263a] text-white text-xs font-extrabold shrink-0 transition"
            >
              Apply
            </button>
          </form>

          <div className="px-5 py-4 space-y-2 text-xs">
            <div className="flex items-center justify-between text-stone-600">
              <span>Item Subtotal</span>
              <span className="font-bold text-[#0d263a]">₹{subtotal}</span>
            </div>
            {discount > 0 && (
              <div className="flex items-center justify-between text-emerald-700">
                <span>Coupon Discount ({appliedCoupon})</span>
                <span className="font-bold">-₹{discount}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-stone-600">
              <span>Delivery Fee</span>
              <span className="font-bold text-[#0d263a]">{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</span>
            </div>
            <div className="flex items-center justify-between text-stone-600">
              <span>Hygiene Packaging</span>
              <span className="font-extrabold text-emerald-600">FREE</span>
            </div>
            <div className="pt-2.5 border-t border-stone-200 flex items-center justify-between text-sm">
              <span className="font-black text-[#0d263a]">To Pay</span>
              <span className="font-black text-base text-[#0d263a]">₹{toPay}</span>
            </div>
          </div>

          <div className="px-5 pb-5">
            <button
              type="button"
              onClick={() => {
                setCartDrawerOpen(false);
                navigate(cart.length > 0 ? '/checkout' : '/shop');
              }}
              className="w-full py-3.5 rounded-xl bg-[#d32323] hover:bg-[#b71c1c] text-white font-extrabold text-xs uppercase tracking-wider shadow-md transition"
            >
              PROCEED TO CHECKOUT →
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
