'use client';
import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';

export default function ServiceHoldBanner() {
  const {
    activeZone,
    locationStatus,
    enteredPincode,
    canOrder,
    orders,
    serviceHolds,
    addNotifyRequest,
    setActiveModal,
    setSelectedOrderId,
    navigate,
  } = useStore();

  const [showHoldDetails, setShowHoldDetails] = useState(false);
  const [notifyContact, setNotifyContact] = useState('');

  const activeOrder = orders.find((o) => o.status !== 'Delivered' && o.status !== 'Cancelled');
  const activeHold = serviceHolds.find((h) => h.state !== 'Active' && h.state !== 'Hidden');

  const handleNotifySubmit = (e, targetLabel) => {
    e.preventDefault();
    if (!notifyContact.trim()) return;
    addNotifyRequest(targetLabel, notifyContact.trim());
    setNotifyContact('');
  };

  return (
    <div className="bg-elite-navy text-white border-b border-[#1c4466] px-3 sm:px-6 py-2 text-xs">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        {/* Left: Hyderabad Zone & Delivery SLA Pill */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setActiveModal('location')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition font-semibold ${
              canOrder
                ? 'bg-elite-navyLight hover:bg-[#1f557b]'
                : 'bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/30'
            }`}
          >
            <i className={`fa-solid fa-location-dot ${canOrder ? 'text-elite-gold' : 'text-amber-300'}`} />
            {canOrder ? (
              <>
                <span>{activeZone.activeLocality || activeZone.name} ({enteredPincode || activeZone.activePincode || '500034'})</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                  {activeZone.tier}
                </span>
              </>
            ) : (
              <>
                <span>
                  {locationStatus === 'out_of_area'
                    ? `Out of Area (${enteredPincode}) — Browse Only`
                    : 'Browse-Only Mode — Enter Hyderabad PIN to Order'}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400 text-elite-navy font-black">
                  Set PIN
                </span>
              </>
            )}
          </button>

          <span className="hidden lg:inline-flex items-center gap-1.5 text-[#d8e6ef]">
            <i className="fa-solid fa-snowflake text-sky-300" />
            Same-day Meat: <strong className="text-white">≤180 mins</strong>
            <span className="text-[#456d8c]">|</span>
            Seafood Cutoff: <strong className="text-white">Before 10 PM Daily (8 AM – 12 PM Next Morning)</strong>
          </span>
        </div>

        {/* Right: Quick Action Pills (Search AI, Active Order Tracker, Hold Notice) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-elite-navyLight hover:bg-[#1f557b] text-[#e2edf5] font-semibold transition"
          >
            <i className="fa-solid fa-store text-elite-gold" />
            <span>Shop</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/offers')}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-elite-navyLight hover:bg-[#1f557b] text-[#e2edf5] font-semibold transition"
          >
            <i className="fa-solid fa-tag text-emerald-400" />
            <span>Offers</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/delivery-zones')}
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-elite-navyLight hover:bg-[#1f557b] text-[#e2edf5] font-semibold transition"
          >
            <i className="fa-solid fa-map-location-dot text-sky-300" />
            <span>Zones</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('voiceSearch')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-elite-navyLight hover:bg-[#1f557b] text-[#e2edf5] font-semibold transition"
            title="Voice Search"
          >
            <i className="fa-solid fa-microphone text-elite-gold" />
            <span className="hidden sm:inline">Voice</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('visualSearch')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-elite-navyLight hover:bg-[#1f557b] text-[#e2edf5] font-semibold transition"
            title="Dish Image Search"
          >
            <i className="fa-solid fa-camera text-sky-300" />
            <span className="hidden sm:inline">Image Search</span>
          </button>

          {activeHold && (
            <button
              type="button"
              onClick={() => setShowHoldDetails((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 font-bold transition"
            >
              <i className="fa-solid fa-clock" />
              <span>{activeHold.targetLabel}: {activeHold.state}</span>
            </button>
          )}

          {activeOrder && (
            <button
              type="button"
              onClick={() => {
                setSelectedOrderId(activeOrder.id);
                navigate('/orders');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-elite-red hover:bg-red-700 text-white font-bold transition"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
              <span>Track {activeOrder.id}: {activeOrder.status}</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable Category / Service Hold Explanatory Notice (PDF Sec 08) */}
      {activeHold && showHoldDetails && (
        <div className="max-w-7xl mx-auto mt-2 p-3 rounded-xl bg-[#11314b] border border-amber-400/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-bold text-amber-300">
              <i className="fa-solid fa-circle-info" />
              <span>{activeHold.targetLabel} — {activeHold.state}</span>
              {activeHold.expectedReturn && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-[#0d263a] text-stone-200">
                  Next dispatch: {activeHold.expectedReturn}
                </span>
              )}
            </div>
            <p className="text-stone-300">{activeHold.reason}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-stone-400">Available now:</span>
              {activeHold.alternatives.map((alt) => (
                <button
                  key={alt.category}
                  type="button"
                  onClick={() => {
                    setShowHoldDetails(false);
                    if (typeof window.filterByCategory === 'function') window.filterByCategory(alt.category);
                  }}
                  className="px-2 py-0.5 rounded bg-[#0d263a] hover:bg-elite-navyLight text-white font-semibold"
                >
                  {alt.label} →
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={(e) => handleNotifySubmit(e, activeHold.targetLabel)} className="flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={notifyContact}
              onChange={(e) => setNotifyContact(e.target.value)}
              placeholder="Phone or email for alert"
              className="px-3 py-1.5 rounded-lg bg-[#0d263a] border border-stone-700 text-white placeholder:text-stone-400 text-xs"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-amber-500 text-[#0d263a] font-extrabold hover:bg-amber-400 transition"
            >
              Notify Me
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
