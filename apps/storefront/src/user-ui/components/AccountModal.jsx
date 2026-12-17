'use client';
import React, { useState } from 'react';
import { MEMBERSHIP_PLANS } from '../data/storefrontData';
import { lookupHyderabadPincode } from '../data/hyderabadPincodes';
import ProfileDetails from './ProfileDetails';
import { useStore } from '../context/StoreContext';

export default function AccountModal() {
  const {
    user,
    addresses,
    setAddresses,
    orders,
    wishlist,
    toggleWishlist,
    recentlyViewed,
    catalog,
    consents,
    setConsents,
    activeModal,
    setActiveModal,
    accountTab,
    setAccountTab,
    setSelectedOrderId,
    openProductConfigurator,
    addToCart,
    activateMembership,
    notifyToast,
  } = useStore();

  const [newAddrLabel, setNewAddrLabel] = useState('');
  const [newAddrStreet, setNewAddrStreet] = useState('');
  const [newAddrPincode, setNewAddrPincode] = useState('500034');

  if (activeModal !== 'account') return null;

  const handleAddAddress = (e) => {
    e.preventDefault();
    if (!newAddrStreet.trim() || !/^\d{6}$/.test(newAddrPincode.trim())) {
      notifyToast('Enter street address and a valid 6-digit Hyderabad PIN.');
      return;
    }
    setAddresses((prev) => [
      ...prev,
      {
        id: `addr-${Date.now()}`,
        label: newAddrLabel.trim() || 'Other',
        name: user.name,
        phone: user.phone,
        street: newAddrStreet.trim(),
        locality: lookupHyderabadPincode(newAddrPincode.trim())?.locality || 'Hyderabad',
        pincode: newAddrPincode.trim(),
        isDefault: false,
      },
    ]);
    setNewAddrLabel('');
    setNewAddrStreet('');
    notifyToast('Saved new Hyderabad address.');
  };

  const wishlistItems = wishlist.map((id) => catalog.find((p) => p.id === id)).filter(Boolean);
  const recentItems = recentlyViewed.map((id) => catalog.find((p) => p.id === id)).filter(Boolean);

  return (
    <div className="fixed inset-0 z-[1400] bg-[#0d263a]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-hidden shadow-2xl flex flex-col">
        <div className="px-6 py-4 bg-elite-navy-gradient border-b-2 border-elite-red text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-elite-red flex items-center justify-center font-black">
              {user.name?.[0] || 'E'}
            </div>
            <div>
              <div className="font-extrabold flex items-center gap-2">
                <span>{user.name}</span>
                {user.membershipId && (
                  <span className="px-2 py-0.5 rounded-full bg-elite-gold text-[#0d263a] text-[10px] font-black uppercase">
                    Prime Member
                  </span>
                )}
              </div>
              <div className="text-xs text-stone-400">
                {user.isLoggedIn ? user.phone : 'Guest — sign in with your fingerprint'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="w-8 h-8 rounded-full bg-[#0d263a] hover:bg-elite-navyLight flex items-center justify-center"
            aria-label="Close account"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2.5 bg-stone-100 border-b border-stone-200 flex flex-wrap gap-1.5 text-xs font-bold">
          {[
            { id: 'profile', label: 'Profile & Login', icon: 'fa-user-shield' },
            { id: 'orders', label: `Orders (${orders.length})`, icon: 'fa-box' },
            { id: 'addresses', label: `Addresses (${addresses.length})`, icon: 'fa-location-dot' },
            { id: 'wishlist', label: `Wishlist (${wishlistItems.length})`, icon: 'fa-heart' },
            { id: 'membership', label: 'Prime Membership', icon: 'fa-crown' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setAccountTab(t.id)}
              className={`px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 transition ${
                accountTab === t.id ? 'bg-elite-red text-white' : 'bg-white text-stone-700 hover:bg-stone-200'
              }`}
            >
              <i className={`fa-solid ${t.icon}`} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {accountTab === 'profile' && (
            <div className="space-y-5">
              <ProfileDetails />

              {/* Channel Consents (PDF Sec 02 & 12) */}
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2 text-xs">
                <div className="font-extrabold text-[#0d263a]">Communication &amp; Privacy Consents</div>
                {[
                  { key: 'whatsapp', label: 'WhatsApp order updates, butcher prep & pre-book alerts' },
                  { key: 'sms', label: 'SMS doorstep delivery alerts' },
                  { key: 'email', label: 'Weekly Hyderabad Sunday offers & invoices by email' },
                  { key: 'retargeting', label: 'Personalized offers & retargeting tags (Meta/Google)' },
                ].map((c) => (
                  <label key={c.key} className="flex items-center gap-2 text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(consents[c.key])}
                      onChange={(e) =>
                        setConsents((prev) => ({
                          ...prev,
                          decided: true,
                          [c.key]: e.target.checked,
                          updatedAt: new Date().toISOString(),
                        }))
                      }
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {accountTab === 'orders' && (
            <div className="space-y-3">
              {orders.map((order) => (
                <div key={order.id} className="p-4 rounded-2xl border border-stone-200 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-black text-sm text-[#0d263a]">{order.id}</span>
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-red-50 text-elite-red font-bold">
                        {order.status}
                      </span>
                    </div>
                    <span className="font-black text-sm text-[#0d263a]">₹{order.total}</span>
                  </div>
                  <div className="text-stone-600">
                    {order.items.map((i) => `${i.qty}× ${i.name}${i.cut ? ` (${i.cut})` : ''}`).join(', ')}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOrderId(order.id);
                        setActiveModal('tracking');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-elite-red text-white font-bold"
                    >
                      Track Live Order
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        order.items.forEach((i) => addToCart(i));
                        setActiveModal(null);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold"
                    >
                      Reorder
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {accountTab === 'addresses' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((addr) => (
                  <div key={addr.id} className="p-3.5 rounded-2xl border border-stone-200 text-xs space-y-1">
                    <div className="flex items-center justify-between font-extrabold text-[#0d263a]">
                      <span>{addr.label}</span>
                      <span className="text-elite-red">{addr.pincode}</span>
                    </div>
                    <div className="text-stone-600">{addr.street}, {addr.locality}</div>
                    <div className="flex items-center gap-2 pt-1">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() =>
                            setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === addr.id })))
                          }
                          className="text-elite-red font-bold hover:underline"
                        >
                          Set Default
                        </button>
                      )}
                      {addr.isDefault && <span className="text-emerald-600 font-bold">Default Address</span>}
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddAddress} className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2 text-xs">
                <div className="font-extrabold text-[#0d263a]">Add New Hyderabad Address</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newAddrLabel}
                    onChange={(e) => setNewAddrLabel(e.target.value)}
                    placeholder="Label (Home / Office)"
                    className="px-3 py-2 rounded-xl border border-stone-300 bg-white"
                  />
                  <input
                    type="text"
                    maxLength={6}
                    value={newAddrPincode}
                    onChange={(e) => setNewAddrPincode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Hyderabad PIN (500034)"
                    className="px-3 py-2 rounded-xl border border-stone-300 bg-white"
                  />
                  <input
                    type="text"
                    value={newAddrStreet}
                    onChange={(e) => setNewAddrStreet(e.target.value)}
                    placeholder="Flat / Street *"
                    className="px-3 py-2 rounded-xl border border-stone-300 bg-white"
                    required
                  />
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-elite-navy text-white font-bold">
                  Save Address
                </button>
              </form>
            </div>
          )}

          {accountTab === 'wishlist' && (
            <div className="space-y-4">
              <div>
                <h4 className="font-extrabold text-sm text-[#0d263a] mb-2">Saved Wishlist Cuts</h4>
                {wishlistItems.length === 0 ? (
                  <p className="text-xs text-stone-500">No items saved yet. Tap the heart icon on any cut.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {wishlistItems.map((item) => (
                      <div key={item.id} className="p-3 rounded-xl border border-stone-200 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img src={item.img} alt={item.name} className="w-11 h-11 rounded-lg object-cover shrink-0" />
                          <div className="min-w-0">
                            <div className="font-bold text-[#0d263a] truncate">{item.name}</div>
                            <div className="text-stone-500">₹{item.price} • {item.unit}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openProductConfigurator(item)}
                            className="px-2.5 py-1 rounded-lg bg-elite-red text-white font-bold"
                          >
                            Buy
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWishlist(item.id)}
                            className="px-2 py-1 rounded-lg bg-stone-100 text-stone-600"
                            aria-label="Remove from wishlist"
                          >
                            <i className="fa-solid fa-trash" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {recentItems.length > 0 && (
                <div>
                  <h4 className="font-extrabold text-sm text-[#0d263a] mb-2">Recently Viewed</h4>
                  <div className="flex flex-wrap gap-2">
                    {recentItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openProductConfigurator(item)}
                        className="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-red-50 text-xs font-bold text-stone-800"
                      >
                        {item.name} (₹{item.price})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {accountTab === 'membership' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {MEMBERSHIP_PLANS.map((plan) => {
                const active = user.membershipId === plan.id;
                return (
                  <div
                    key={plan.id}
                    className={`p-5 rounded-2xl border space-y-3 ${
                      active ? 'border-emerald-600 bg-emerald-50/50' : 'border-stone-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-base text-[#0d263a]">{plan.name}</span>
                      {plan.badge && (
                        <span className="px-2 py-0.5 rounded-full bg-elite-gold text-[#0d263a] text-[10px] font-black">
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-2xl font-black text-elite-red">
                      ₹{plan.price} <span className="text-xs font-semibold text-stone-500">/ {plan.period}</span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-stone-700">
                      {plan.perks.map((perk) => (
                        <li key={perk}>
                          <i className="fa-solid fa-check text-emerald-600 mr-1.5" />
                          {perk}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      disabled={active}
                      onClick={() => activateMembership(plan.id)}
                      className="w-full py-2.5 rounded-xl bg-elite-navy hover:bg-elite-navyLight disabled:bg-emerald-600 text-white text-xs font-extrabold transition"
                    >
                      {active ? 'Active Plan' : `Activate ${plan.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
