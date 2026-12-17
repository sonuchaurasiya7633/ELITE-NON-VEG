'use client';
import React, { useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { MEMBERSHIP_PLANS } from '../data/storefrontData';
import { lookupHyderabadPincode } from '../data/hyderabadPincodes';
import ProfileDetails from '../components/ProfileDetails';
import { useStore } from '../context/StoreContext';

export default function AccountPage() {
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
    accountTab,
    setAccountTab,
    setSelectedOrderId,
    navigate,
    activateMembership,
    notifyToast,
  } = useStore();

  const [newLabel, setNewLabel] = useState('');
  const [newStreet, setNewStreet] = useState('');
  const [newPincode, setNewPincode] = useState('500034');

  const wishlistItems = wishlist.map((id) => catalog.find((p) => p.id === id)).filter(Boolean);
  const recentItems = recentlyViewed.map((id) => catalog.find((p) => p.id === id)).filter(Boolean);

  return (
    <div>
      <PageBanner
        cmsKey="account_header"
        title="My Account & Preferences"
        subtitle="Fingerprint sign-in, saved Hyderabad addresses, wishlist, channel consents, and Elite Prime membership."
        crumbs={[{ label: 'My Account' }]}
      />
      <CustomCmsSections pageSlug="account" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3 space-y-2">
          <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-1.5 text-xs font-bold">
            {[
              { id: 'profile', label: 'Profile & Login', icon: 'fa-user-shield' },
              { id: 'addresses', label: `Saved Addresses (${addresses.length})`, icon: 'fa-location-dot' },
              { id: 'wishlist', label: `Wishlist & Recent (${wishlistItems.length})`, icon: 'fa-heart' },
              { id: 'orders', label: `Orders (${orders.length})`, icon: 'fa-box' },
              { id: 'membership', label: 'Prime Membership', icon: 'fa-crown' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAccountTab(tab.id)}
                className={`w-full px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-left transition ${
                  accountTab === tab.id ? 'bg-elite-red text-white' : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                <i className={`fa-solid ${tab.icon}`} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </aside>

        <div className="lg:col-span-9 bg-white rounded-3xl border border-stone-200 p-6 space-y-6">
          {accountTab === 'profile' && (
            <div className="space-y-6">
              <ProfileDetails />

              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2 text-xs">
                <div className="font-extrabold text-[#0d263a]">Channel &amp; Retargeting Consents</div>
                {[
                  { key: 'whatsapp', label: 'WhatsApp order & pre-booking alerts' },
                  { key: 'sms', label: 'SMS doorstep delivery alerts' },
                  { key: 'email', label: 'Weekly offers & tax invoices via email' },
                  { key: 'retargeting', label: 'Personalized retargeting ads (Meta CAPI / Google Ads)' },
                ].map((c) => (
                  <label key={c.key} className="flex items-center gap-2 text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(consents[c.key])}
                      onChange={(e) => setConsents((p) => ({ ...p, decided: true, [c.key]: e.target.checked, updatedAt: new Date().toISOString() }))}
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {accountTab === 'addresses' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {addresses.map((a) => (
                  <div key={a.id} className="p-4 rounded-2xl border border-stone-200 space-y-1">
                    <div className="flex justify-between font-extrabold text-[#0d263a]">
                      <span>{a.label}</span>
                      <span className="text-elite-red">{a.pincode}</span>
                    </div>
                    <p className="text-stone-600">{a.street}, {a.locality}</p>
                    {a.isDefault ? (
                      <span className="text-emerald-600 font-bold">Default Address</span>
                    ) : (
                      <button type="button" onClick={() => setAddresses((p) => p.map((x) => ({ ...x, isDefault: x.id === a.id })))} className="text-elite-red font-bold">
                        Set as Default
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newStreet.trim() || !/^\d{6}$/.test(newPincode)) return;
                  setAddresses((p) => [
                    ...p,
                    { id: `addr-${Date.now()}`, label: newLabel || 'Other', name: user.name, phone: user.phone, street: newStreet.trim(), locality: lookupHyderabadPincode(newPincode)?.locality || 'Hyderabad', pincode: newPincode, isDefault: false },
                  ]);
                  setNewLabel('');
                  setNewStreet('');
                  notifyToast('Address saved!');
                }}
                className="p-4 rounded-2xl bg-stone-50 border border-stone-200 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs"
              >
                <input type="text" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Label (Home)" className="px-3 py-2 rounded-xl border border-stone-300 bg-white" />
                <input type="text" maxLength={6} value={newPincode} onChange={(e) => setNewPincode(e.target.value.replace(/\D/g, ''))} placeholder="PIN (500034)" className="px-3 py-2 rounded-xl border border-stone-300 bg-white" />
                <input type="text" value={newStreet} onChange={(e) => setNewStreet(e.target.value)} placeholder="Street address *" className="px-3 py-2 rounded-xl border border-stone-300 bg-white" required />
                <button type="submit" className="px-4 py-2 rounded-xl bg-elite-navy text-white font-bold">Save Address</button>
              </form>
            </div>
          )}

          {accountTab === 'wishlist' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-black text-base text-[#0d263a] mb-3">Saved Wishlist Cuts</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {wishlistItems.map((item) => (
                    <div key={item.id} className="p-3 rounded-2xl border border-stone-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img src={item.img.startsWith('http') || item.img.startsWith('/') ? item.img : `/${item.img}`} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />
                        <div className="min-w-0">
                          <div className="font-bold text-[#0d263a] truncate">{item.name}</div>
                          <div className="text-stone-500">₹{item.price} • {item.unit}</div>
                        </div>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <button type="button" onClick={() => navigate(`/product/${item.id}`)} className="px-3 py-1.5 rounded-lg bg-elite-red text-white font-bold">View</button>
                        <button type="button" onClick={() => toggleWishlist(item.id)} className="px-2.5 py-1.5 rounded-lg bg-stone-100 text-stone-600"><i className="fa-solid fa-trash" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {recentItems.length > 0 && (
                <div>
                  <h3 className="font-black text-base text-[#0d263a] mb-2">Recently Viewed</h3>
                  <div className="flex flex-wrap gap-2">
                    {recentItems.map((item) => (
                      <button key={item.id} type="button" onClick={() => navigate(`/product/${item.id}`)} className="px-3.5 py-2 rounded-full bg-stone-100 hover:bg-red-50 text-xs font-bold text-stone-800">
                        {item.name} — ₹{item.price}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {accountTab === 'orders' && (
            <div className="space-y-3 text-xs">
              {orders.map((o) => (
                <div key={o.id} className="p-4 rounded-2xl border border-stone-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-black text-sm text-[#0d263a]">{o.id} • {o.status}</div>
                    <div className="text-stone-500">{o.items.length} item(s) • ₹{o.total}</div>
                  </div>
                  <button type="button" onClick={() => { setSelectedOrderId(o.id); navigate('/orders'); }} className="px-4 py-2 rounded-xl bg-elite-red text-white font-bold">
                    Open Live Tracker
                  </button>
                </div>
              ))}
            </div>
          )}

          {accountTab === 'membership' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {MEMBERSHIP_PLANS.map((plan) => {
                const active = user.membershipId === plan.id;
                return (
                  <div key={plan.id} className={`p-5 rounded-2xl border space-y-3 ${active ? 'border-emerald-600 bg-emerald-50/50' : 'border-stone-200'}`}>
                    <div className="font-black text-base text-[#0d263a]">{plan.name}</div>
                    <div className="text-2xl font-black text-elite-red">₹{plan.price} <span className="text-xs text-stone-500">/ {plan.period}</span></div>
                    <ul className="space-y-1 text-xs text-stone-700">
                      {plan.perks.map((perk) => <li key={perk}>• {perk}</li>)}
                    </ul>
                    <button type="button" disabled={active} onClick={() => activateMembership(plan.id)} className="w-full py-2.5 rounded-xl bg-elite-navy disabled:bg-emerald-600 text-white text-xs font-extrabold">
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
