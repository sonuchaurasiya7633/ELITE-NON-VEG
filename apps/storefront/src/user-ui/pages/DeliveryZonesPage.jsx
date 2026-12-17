'use client';
import React, { useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { describeZoneTerms } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';
import GoogleMapWidget from '../components/GoogleMapWidget';

export default function DeliveryZonesPage() {
  const { zones, catalogStatus, activeZone, setActiveZone, selectZoneByPincode, setActiveModal, notifyToast } = useStore();
  const [pincode, setPincode] = useState('');
  const [checkMsg, setCheckMsg] = useState('');

  const handleCheckPin = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pincode.trim())) {
      setCheckMsg('Enter a valid 6-digit Hyderabad PIN code.');
      return;
    }
    const res = selectZoneByPincode(pincode.trim());
    if (res.found) {
      setCheckMsg(`Deliverable! ${res.zone.name} • ${describeZoneTerms(res.zone)}`);
    } else {
      setCheckMsg(`Sorry, we do not deliver to ${pincode} yet.`);
    }
  };

  return (
    <div>
      <PageBanner
        cmsKey="zones_hero"
        title="Hyderabad Delivery Zones & Fleet"
        subtitle="Primary & Extended Hyderabad cold-chain delivery zones, fees, minimums, slot cutoffs, and rider applications."
        crumbs={[{ label: 'Hyderabad Delivery Zones' }]}
      />
      <CustomCmsSections pageSlug="delivery-zones" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* PIN Checker */}
        <div className="bg-white rounded-3xl border border-stone-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-black text-lg text-[#0d263a]">Check Your Hyderabad PIN Code</h2>
            <p className="text-xs text-stone-500 mt-1">Active zone: <strong>{activeZone.name}</strong> ({activeZone.tier})</p>
            {checkMsg && <p className="text-xs font-bold text-elite-red mt-2">{checkMsg}</p>}
          </div>
          <form onSubmit={handleCheckPin} className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
              placeholder="e.g. 500034"
              className="px-4 py-2.5 rounded-xl border border-stone-300 text-sm"
            />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-elite-red text-white text-sm font-bold">
              Check PIN
            </button>
          </form>
        </div>

        {/* Live Google Maps Coverage Map */}
        <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-lg text-[#0d263a]">Hyderabad Cold-Chain Coverage Map</h2>
              <p className="text-xs text-stone-500">Live central butcher hub &amp; primary/extended delivery zones across Hyderabad.</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
              {zones.reduce((sum, z) => sum + z.pincodes.length, 0)} PIN Codes Serviceable
            </span>
          </div>
          <GoogleMapWidget
            zoom={12}
            heightClass="h-72"
            markers={[
              { id: 'hub', lat: 17.4126, lng: 78.4398, title: 'Elite Nonveg Central Hub — Banjara Hills', subtitle: '0–4°C Cold-Chain Dispatch', kind: 'hub' },
              { id: 'z1', lat: 17.4486, lng: 78.3908, title: 'Madhapur / HITEC Hub', subtitle: 'Primary 45–90 Min Zone', kind: 'zone' },
              { id: 'z2', lat: 17.4401, lng: 78.3489, title: 'Gachibowli / Kondapur Zone', subtitle: 'Primary 60–120 Min Zone', kind: 'zone' },
              { id: 'z3', lat: 17.4399, lng: 78.4983, title: 'Secunderabad / Begumpet Zone', subtitle: 'Primary & Express Zone', kind: 'zone' },
            ]}
            circles={[
              { lat: 17.4126, lng: 78.4398, radiusMeters: 9000, color: '#D32323' },
            ]}
          />
        </div>

        {/* Zone Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {zones.length === 0 && (
            <p className="text-stone-500">{catalogStatus === 'ready' ? 'No delivery zones are open right now.' : 'Loading delivery zones…'}</p>
          )}
          {zones.map((z) => {
            const active = activeZone.id === z.id;
            return (
              <div key={z.id} className={`p-5 rounded-3xl border space-y-2.5 bg-white ${active ? 'border-elite-red ring-1 ring-elite-red' : 'border-stone-200'}`}>
                <div className="flex items-center justify-between">
                  <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${z.tier === 'Primary Zone' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                    {z.tier}
                  </span>
                  <span className="font-bold text-stone-500">{z.eta}</span>
                </div>
                <h3 className="font-black text-base text-[#0d263a]">{z.name}</h3>
                <div className="text-stone-600">
                  Fee: <strong>₹{z.deliveryFee}</strong> (Free ≥ ₹{z.freeAbove}) • Min: <strong>₹{z.minOrder}</strong>
                </div>
                <div className="text-stone-500">Same-day cutoff: {z.cutoffSameDay} • Pre-book: {z.cutoffPrebook}</div>
                <div className="text-[11px] text-stone-400">PINs: {z.pincodes.join(', ')}</div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveZone(z);
                    notifyToast(`Active zone set to ${z.name}`);
                  }}
                  className="w-full py-2 rounded-xl bg-elite-navy text-white font-bold"
                >
                  {active ? 'Selected Zone' : 'Select This Zone'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Partner Fleet CTA -> Opens full KYC Join Rider Form */}
        <div className="bg-elite-navy-gradient border-t-4 border-elite-red text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg">
          <div>
            <h2 className="text-xl font-black">Join Our Hyderabad Cold-Chain Delivery Team</h2>
            <p className="text-xs text-[#d8e6ef] mt-1">
              Earn up to ₹35,000/month with weekly payouts &amp; insulated delivery kits. Submit your Profile Photo, Aadhaar, Driving License &amp; Bike Number for quick approval.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal('careers')}
            className="shrink-0 px-6 py-3 rounded-xl bg-elite-red hover:bg-red-700 font-extrabold text-sm shadow-md"
          >
            Apply as Rider →
          </button>
        </div>
      </div>
    </div>
  );
}
