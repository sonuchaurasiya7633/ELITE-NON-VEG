'use client';
import React, { useMemo, useState } from 'react';
import {
  HYDERABAD_PINCODE_LIST,
  lookupHyderabadPincode,
} from '../data/hyderabadPincodes';
import { describeZoneTerms } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';
import GoogleMapWidget from './GoogleMapWidget';

export default function LocationGateModal() {
  const {
    activeModal,
    setActiveModal,
    locationStatus,
    enteredPincode,
    activeZone,
    zones,
    selectZoneByPincode,
    skipLocationGate,
    detectLiveLocation,
    notifyToast,
  } = useStore();

  const [pinInput, setPinInput] = useState(enteredPincode && /^\d{6}$/.test(enteredPincode) ? enteredPincode : '');
  const [areaSearch, setAreaSearch] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [mapCenter, setMapCenter] = useState({ lat: 17.4126, lng: 78.4398 });
  const [statusFeedback, setStatusFeedback] = useState(null); // { type: 'ok' | 'out' | 'err', title, detail }

  const filteredDirectory = useMemo(() => {
    const q = areaSearch.trim().toLowerCase();
    if (!q) return [];
    return HYDERABAD_PINCODE_LIST.filter(
      (entry) =>
        (entry.pincode.includes(q) ||
          entry.locality.toLowerCase().includes(q) ||
          entry.zoneName.toLowerCase().includes(q)) &&
        (zones.length === 0 || zones.some((zone) => zone.pincodes.includes(entry.pincode)))
    ).slice(0, 6);
  }, [areaSearch, zones]);

  if (activeModal !== 'location') return null;

  const handlePinCheck = (pinOverride) => {
    const clean = String(pinOverride ?? pinInput).replace(/\D/g, '').slice(0, 6);
    setPinInput(clean);
    if (clean.length !== 6) {
      setStatusFeedback({
        type: 'err',
        title: 'Enter a 6-digit PIN code',
        detail: 'Hyderabad PIN codes start with 500 (e.g., 500034 for Banjara Hills).',
      });
      return;
    }

    const res = selectZoneByPincode(clean);
    if (res.found) {
      setStatusFeedback({
        type: 'ok',
        title: `Service Available in ${res.zone.activeLocality} (${clean})`,
        detail: describeZoneTerms(res.zone),
      });
      notifyToast(`Delivering to ${res.zone.activeLocality} (${clean}) • ${res.zone.eta}`);
      setActiveModal(null);
    } else {
      setStatusFeedback({
        type: 'out',
        title: `Outside Delivery Area (${clean})`,
        detail:
          'We currently deliver exclusively within Hyderabad. You can skip & browse all products, but ordering is disabled outside Hyderabad.',
      });
    }
  };

  const handleLiveGps = async () => {
    setGpsLoading(true);
    setStatusFeedback(null);
    const res = await detectLiveLocation();
    setGpsLoading(false);
    if (res.ok) {
      setPinInput(res.pincode);
      setStatusFeedback({
        type: 'ok',
        title: `Live Location Detected: ${res.zone.activeLocality} (${res.pincode})`,
        detail: `${res.zone.tier} • Delivery in ${res.zone.eta} • Ordering unlocked!`,
      });
      notifyToast(`Live location matched: ${res.zone.activeLocality} (${res.pincode}) • ${res.zone.eta}`);
      setActiveModal(null);
    } else {
      setStatusFeedback({
        type: res.outOfArea ? 'out' : 'err',
        title: res.outOfArea ? 'Outside Hyderabad Service Area' : 'Could Not Access GPS',
        detail: res.reason,
      });
    }
  };

  const liveLookup = pinInput.length === 6 ? lookupHyderabadPincode(pinInput) : null;

  return (
    <div
      className="fixed inset-0 z-[1550] bg-[#071624]/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="locationGateTitle"
    >
      <div className="bg-white rounded-[28px] max-w-xl w-full overflow-hidden shadow-2xl border border-white/20 animate-[fadeIn_0.2s_ease-out]">
        {/* Modern Navy + Red Header */}
        <div className="bg-elite-navy-gradient text-white p-6 sm:p-7 relative border-b-4 border-elite-red">
          {locationStatus !== 'unset' && (
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition"
              aria-label="Close location popup"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          )}

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-[#e2edf5] mb-3">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Hyderabad Delivery • 0–4°C Cold Chain</span>
          </div>

          <h2 id="locationGateTitle" className="text-2xl sm:text-[26px] font-black tracking-tight leading-tight">
            Check Your Delivery Area
          </h2>
          <p className="text-xs sm:text-sm text-[#d8e6ef] mt-1.5">
            Enter your Hyderabad PIN code or use live GPS location to unlock ordering. Out-of-area visitors can browse all products.
          </p>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-7 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Live Location GPS Button + Google Map Pin Picker Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleLiveGps}
              disabled={gpsLoading}
              className="py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#174260] to-[#0d263a] hover:from-[#1e547a] hover:to-[#123350] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#0d263a]/20 transition disabled:opacity-70"
            >
              <i className={`fa-solid ${gpsLoading ? 'fa-spinner fa-spin' : 'fa-location-crosshairs text-elite-gold'}`} />
              <span>{gpsLoading ? 'Detecting GPS…' : 'Use Live GPS'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMapPicker((v) => !v)}
              className="py-3.5 px-4 rounded-2xl border-2 border-[#0d263a]/20 bg-stone-50 hover:border-elite-red text-[#0d263a] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition"
            >
              <i className="fa-solid fa-map-location-dot text-elite-red" />
              <span>{showMapPicker ? 'Hide Google Map' : 'Pin on Google Map'}</span>
            </button>
          </div>

          {showMapPicker && (
            <div className="rounded-2xl border border-stone-200 p-3 bg-stone-50 space-y-2">
              <GoogleMapWidget
                center={mapCenter}
                zoom={13}
                heightClass="h-48"
                searchable
                markers={[{ id: 'pick', lat: mapCenter.lat, lng: mapCenter.lng, title: 'Delivery Pin', draggable: true }]}
                onPickLocation={(loc) => {
                  setMapCenter({ lat: loc.lat, lng: loc.lng });
                  if (loc.pincode && /^\d{6}$/.test(loc.pincode)) {
                    handlePinCheck(loc.pincode);
                  } else if (loc.formattedAddress) {
                    setStatusFeedback({
                      type: 'ok',
                      title: 'Pinned on Google Maps',
                      detail: loc.formattedAddress,
                    });
                  }
                }}
              />
            </div>
          )}

          <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-stone-400">
            <div className="flex-1 h-px bg-stone-200" />
            <span>or enter 6-digit PIN code</span>
            <div className="flex-1 h-px bg-stone-200" />
          </div>

          {/* 6-Digit PIN Entry */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handlePinCheck();
            }}
            className="flex gap-2.5"
          >
            <div className="relative flex-1">
              <i className="fa-solid fa-map-pin absolute left-3.5 top-1/2 -translate-y-1/2 text-elite-red" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pinInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setPinInput(val);
                  if (val.length === 6) {
                    handlePinCheck(val);
                  } else {
                    setStatusFeedback(null);
                  }
                }}
                placeholder="Enter 6-digit PIN (e.g. 500034)"
                className="w-full pl-10 pr-4 py-3 rounded-2xl border-2 border-stone-200 focus:border-elite-red outline-none text-sm font-extrabold tracking-widest text-[#0d263a]"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 rounded-2xl bg-elite-red hover:bg-red-700 text-white font-extrabold text-sm shadow-md shadow-red-600/20 transition shrink-0"
            >
              Check
            </button>
          </form>

          {/* Search by Hyderabad Area Name */}
          <div className="space-y-2">
            <div className="relative">
              <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 text-xs" />
              <input
                type="search"
                value={areaSearch}
                onChange={(e) => setAreaSearch(e.target.value)}
                placeholder="Or search Hyderabad area (Banjara Hills, Kukatpally, Uppal, LB Nagar…)"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50 focus:bg-white text-xs text-stone-800 outline-none"
              />
            </div>

            {filteredDirectory.length > 0 && (
              <div className="rounded-2xl border border-stone-200 divide-y divide-stone-100 overflow-hidden bg-white shadow-sm">
                {filteredDirectory.map((item) => (
                  <button
                    key={item.pincode}
                    type="button"
                    onClick={() => {
                      setAreaSearch('');
                      handlePinCheck(item.pincode);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-red-50/60 flex items-center justify-between text-xs transition"
                  >
                    <div>
                      <span className="font-extrabold text-[#0d263a]">{item.locality}</span>
                      <span className="text-stone-500 ml-2">({item.tier})</span>
                    </div>
                    <span className="font-black text-elite-red">{item.pincode}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Live Verification Result Box */}
          {(statusFeedback || (locationStatus === 'serviceable' && liveLookup)) && (
            <div
              className={`p-4 rounded-2xl border text-xs space-y-2 ${
                statusFeedback?.type === 'out' || statusFeedback?.type === 'err'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-950'
              }`}
            >
              <div className="font-black text-sm flex items-center gap-2">
                <i
                  className={`fa-solid ${
                    statusFeedback?.type === 'out' || statusFeedback?.type === 'err'
                      ? 'fa-triangle-exclamation text-amber-600'
                      : 'fa-circle-check text-emerald-600'
                  }`}
                />
                <span>
                  {statusFeedback?.title ||
                    `Delivering to ${activeZone.activeLocality || activeZone.name} (${enteredPincode})`}
                </span>
              </div>
              <p className="opacity-90 leading-relaxed">
                {statusFeedback?.detail ||
                  describeZoneTerms(activeZone)}
              </p>

              {(statusFeedback?.type === 'out') && (
                <button
                  type="button"
                  onClick={skipLocationGate}
                  className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs transition"
                >
                  Continue Browsing Products Only →
                </button>
              )}
            </div>
          )}

          {/* Escape / Browse Only Action */}
          <div className="pt-2 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span className="text-[11px] text-stone-500">
              Outside Hyderabad or just checking prices?
            </span>
            <button
              type="button"
              onClick={skipLocationGate}
              className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-extrabold text-xs transition"
            >
              Skip &amp; Browse Products Only →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
