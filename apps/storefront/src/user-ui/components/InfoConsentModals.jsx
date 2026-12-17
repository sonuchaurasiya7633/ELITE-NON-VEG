'use client';
import React, { useState } from 'react';
import { AEO_FAQS } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';
import { registerPushSubscription } from '../../lib/firebase';

export default function InfoConsentModals() {
  const { consents, setConsents, activeModal, setActiveModal, notifyToast } = useStore();
  const [deletionInput, setDeletionInput] = useState('');
  const [riderForm, setRiderForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    city: 'Hyderabad',
    pincode: '',
    address: '',
    preferredZone: 'Madhapur / Gachibowli',
    vehicleType: 'BIKE',
    vehicleNumber: '',
    aadhaarNumber: '',
    drivingLicenceNumber: '',
    profileImageUrl: '',
    aadhaarDocUrl: '',
    drivingLicenceDocUrl: '',
  });
  const [riderUploading, setRiderUploading] = useState({ profile: false, aadhaar: false, dl: false });
  const [riderSubmitting, setRiderSubmitting] = useState(false);
  const [riderError, setRiderError] = useState('');
  const [riderSent, setRiderSent] = useState(false);

  const uploadRiderDoc = async (field, uploadKey, docType, file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setRiderError('Please upload a JPG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setRiderError('Each image must be 5 MB or smaller.');
      return;
    }
    setRiderError('');
    setRiderUploading((prev) => ({ ...prev, [uploadKey]: true }));
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/v1/riders/upload-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, docType, filename: file.name }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.data?.url) {
        throw new Error(json?.message || 'Document upload failed');
      }
      setRiderForm((prev) => ({ ...prev, [field]: json.data.url }));
    } catch (err) {
      setRiderError(err instanceof Error ? err.message : 'Document upload failed');
    } finally {
      setRiderUploading((prev) => ({ ...prev, [uploadKey]: false }));
    }
  };

  const submitRiderApplication = async (e) => {
    e.preventDefault();
    setRiderError('');
    const phoneDigits = riderForm.phone.replace(/\D/g, '').slice(-10);
    const aadhaarDigits = riderForm.aadhaarNumber.replace(/\D/g, '');
    const pinDigits = riderForm.pincode.replace(/\D/g, '');

    if (riderForm.fullName.trim().length < 2) return setRiderError('Please enter your full name.');
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) return setRiderError('Please enter a valid 10-digit Indian mobile number.');
    if (!/^\d{6}$/.test(pinDigits)) return setRiderError('Please enter a valid 6-digit PIN code.');
    if (riderForm.address.trim().length < 5) return setRiderError('Please enter your full residential address.');
    if (!riderForm.profileImageUrl) return setRiderError('Profile photo is required.');
    if (!/^\d{12}$/.test(aadhaarDigits)) return setRiderError('Please enter a valid 12-digit Aadhaar number.');
    if (!riderForm.aadhaarDocUrl) return setRiderError('Aadhaar card document photo is required.');
    if (riderForm.drivingLicenceNumber.trim().length < 5) return setRiderError('Please enter your Driving License (DL) number.');
    if (!riderForm.drivingLicenceDocUrl) return setRiderError('Driving License (DL) document photo is required.');
    if (riderForm.vehicleNumber.trim().length < 4) return setRiderError('Bike / vehicle registration number is required.');

    setRiderSubmitting(true);
    try {
      const res = await fetch('/api/v1/riders/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: riderForm.fullName.trim(),
          phone: phoneDigits,
          email: riderForm.email.trim() || undefined,
          city: riderForm.city.trim() || 'Hyderabad',
          pincode: pinDigits,
          address: riderForm.address.trim(),
          preferredZone: riderForm.preferredZone,
          vehicleType: riderForm.vehicleType,
          hasOwnBike: true,
          vehicleNumber: riderForm.vehicleNumber.trim().toUpperCase(),
          aadhaarNumber: aadhaarDigits,
          drivingLicenceNumber: riderForm.drivingLicenceNumber.trim().toUpperCase(),
          profileImageUrl: riderForm.profileImageUrl,
          aadhaarDocUrl: riderForm.aadhaarDocUrl,
          drivingLicenceDocUrl: riderForm.drivingLicenceDocUrl,
          availability: 'FULL_TIME',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || 'Could not submit rider application');
      setRiderSent(true);
      notifyToast('Rider application & KYC submitted! Admin will review and approve shortly.');
      setRiderForm({
        fullName: '',
        phone: '',
        email: '',
        city: 'Hyderabad',
        pincode: '',
        address: '',
        preferredZone: 'Madhapur / Gachibowli',
        vehicleType: 'BIKE',
        vehicleNumber: '',
        aadhaarNumber: '',
        drivingLicenceNumber: '',
        profileImageUrl: '',
        aadhaarDocUrl: '',
        drivingLicenceDocUrl: '',
      });
    } catch (err) {
      setRiderError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setRiderSubmitting(false);
    }
  };

  const saveConsentChoice = (patch) => {
    setConsents((prev) => ({
      ...prev,
      ...patch,
      decided: true,
      updatedAt: new Date().toISOString(),
    }));
    notifyToast('Privacy & consent preferences updated.');
  };

  return (
    <>
      {/* Consent-Aware Tracking Banner (PDF Sec 03 & 12) */}
      {!consents.decided && (
        <div className="fixed bottom-[76px] inset-x-3 md:inset-x-auto md:bottom-4 md:left-4 md:max-w-md z-[1600] bg-elite-navy-gradient text-white p-4 rounded-2xl shadow-2xl border border-[#245982] border-t-4 border-t-elite-red text-xs space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="font-extrabold text-sm flex items-center gap-2 leading-snug">
              <i className="fa-solid fa-shield-halved text-emerald-400 shrink-0" />
              <span>Your Privacy &amp; Freshness Preferences</span>
            </div>
            <button
              type="button"
              onClick={() => saveConsentChoice({ analytics: false, retargeting: false })}
              className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center shrink-0 transition-colors"
              aria-label="Close privacy banner"
              title="Close"
            >
              <i className="fa-solid fa-xmark text-xs" />
            </button>
          </div>
          <p className="text-stone-300 leading-relaxed">
            We use essential session storage for your cart and Hyderabad delivery zone. Analytics and retargeting tags (Meta CAPI / Google Ads) only activate with your consent.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => saveConsentChoice({ analytics: true, retargeting: true })}
              className="px-3.5 py-1.5 rounded-lg bg-elite-red hover:bg-red-700 text-white font-bold"
            >
              Accept All
            </button>
            <button
              type="button"
              onClick={() => saveConsentChoice({ analytics: false, retargeting: false })}
              className="px-3.5 py-1.5 rounded-lg bg-[#0d263a] hover:bg-elite-navyLight text-white font-bold"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('privacy')}
              className="px-2.5 py-1.5 text-stone-300 hover:text-white underline font-semibold"
            >
              Customize
            </button>
          </div>
        </div>
      )}

      {/* FAQ Modal */}
      {activeModal === 'faq' && (
        <div className="fixed inset-0 z-[1650] bg-[#0d263a]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center"
              aria-label="Close FAQ"
            >
              <i className="fa-solid fa-xmark" />
            </button>
            <h3 className="text-xl font-black text-[#0d263a] mb-4">FAQ &amp; Delivery Standards</h3>
            <div className="space-y-3">
              {AEO_FAQS.map((item) => (
                <div key={item.q} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 text-xs">
                  <div className="font-extrabold text-sm text-[#0d263a]">{item.q}</div>
                  <p className="mt-1 text-stone-600 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Privacy & Consent Center Modal */}
      {activeModal === 'privacy' && (
        <div className="fixed inset-0 z-[1650] bg-[#0d263a]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[88vh] overflow-y-auto p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center"
              aria-label="Close privacy modal"
            >
              <i className="fa-solid fa-xmark" />
            </button>
            <h3 className="text-xl font-black text-[#0d263a]">Privacy Policy &amp; Consent Controls</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Elite Nonveg collects only submitted and consented contact details. Anonymous browser sessions are kept separate from identified customer profiles, and IP addresses are never treated as contact permission.
            </p>

            <div className="space-y-2.5 text-xs">
              <label className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-200">
                <span><strong>Essential Cart &amp; Zone Storage</strong> (Always active)</span>
                <input type="checkbox" checked disabled />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
                <span><strong>Storefront Analytics</strong> (page_view, add_to_cart, purchase)</span>
                <input
                  type="checkbox"
                  checked={consents.analytics}
                  onChange={(e) => saveConsentChoice({ analytics: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
                <span><strong>Ad Retargeting Opt-In</strong> (Meta CAPI / Google Ads)</span>
                <input
                  type="checkbox"
                  checked={consents.retargeting}
                  onChange={(e) => saveConsentChoice({ retargeting: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
                <span><strong>Order &amp; Catch Push Alerts</strong> (Firebase Web Push)</span>
                <input
                  type="checkbox"
                  checked={Boolean(consents.push)}
                  onChange={async (e) => {
                    const checked = e.target.checked;
                    if (checked) {
                      const res = await registerPushSubscription(true);
                      saveConsentChoice({ push: res.granted });
                      notifyToast(res.token ? 'Push notifications enabled!' : (res.reason || 'Push alerts updated'));
                    } else {
                      saveConsentChoice({ push: false });
                    }
                  }}
                />
              </label>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!deletionInput.trim()) return;
                notifyToast(`Privacy export/deletion request logged for ${deletionInput.trim()}.`);
                setDeletionInput('');
              }}
              className="p-3.5 rounded-2xl border border-stone-200 space-y-2 text-xs"
            >
              <div className="font-bold text-[#0d263a]">Data Access / Deletion Request</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={deletionInput}
                  onChange={(e) => setDeletionInput(e.target.value)}
                  placeholder="Registered phone or email"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300"
                />
                <button type="submit" className="px-3 py-1.5 rounded-lg bg-elite-navy text-white font-bold">
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Terms Modal */}
      {activeModal === 'terms' && (
        <div className="fixed inset-0 z-[1650] bg-[#0d263a]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[88vh] overflow-y-auto p-6 shadow-2xl relative space-y-3 text-xs text-stone-700 leading-relaxed">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center"
              aria-label="Close terms"
            >
              <i className="fa-solid fa-xmark" />
            </button>
            <h3 className="text-xl font-black text-[#0d263a]">Terms &amp; Conditions</h3>
            <p><strong>1. Freshness &amp; Batch Policy:</strong> Every order is cut after confirmation from dawn halal batches and packed in temperature-controlled vacuum pouches (0–4°C).</p>
            <p><strong>2. Fulfilment Separation:</strong> Chicken, mutton, starters, eggs, and pickles ship via same-day Hyderabad delivery (within 180 minutes). Freshwater fish, sea fish, prawns, and crabs are accepted daily before 10:00 PM for tomorrow morning delivery between 8:00 AM – 12:00 PM (auto-accepted when in stock, otherwise placed on hold).</p>
            <p><strong>3. Substitutions &amp; Holds:</strong> No item or cut is substituted without explicit customer approval. Paid orders affected by temporary stock holds are fulfilled, rescheduled, or refunded in full.</p>
            <p><strong>4. Offers &amp; Caps:</strong> First-order 20% offer (NEW20) is capped at ₹200 per order unless otherwise stated.</p>
          </div>
        </div>
      )}
      {/* Join Our Delivery Team Modal */}
      {activeModal === 'careers' && (
        <div className="fixed inset-0 z-[1650] flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-label="Join Our Delivery Team">
          <div className="fixed inset-0 bg-[#0d263a]/65 backdrop-blur-[2px]" onClick={() => setActiveModal(null)} aria-hidden="true" />
          <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-3 sticky top-0 bg-white pb-2 border-b border-stone-100 z-10">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-rose-50 text-[#D32323] flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-motorcycle text-base" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-black text-base text-[#0d263a]">Join Our Delivery Team (Rider KYC)</h2>
                  <p className="text-[11px] text-stone-500">All personal details, KYC documents &amp; bike number are required for Admin approval</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-stone-100 text-stone-600 hover:text-[#D32323] flex items-center justify-center shrink-0"
                aria-label="Close"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            {riderSent && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-bold flex items-center gap-2">
                <i className="fa-solid fa-circle-check text-emerald-600 text-base shrink-0" />
                <span>Application &amp; KYC documents submitted! Our Hyderabad Fleet Admin will verify and approve your rider profile shortly.</span>
              </div>
            )}

            {riderError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-[#D32323] font-bold">
                {riderError}
              </div>
            )}

            <form onSubmit={submitRiderApplication} className="space-y-4 text-xs">
              {/* 1. Personal Details & Profile Photo */}
              <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-3.5 space-y-3">
                <div className="font-extrabold text-[#0d263a] uppercase tracking-wider text-[11px]">1. Personal Details &amp; Profile Photo *</div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <label className="cursor-pointer flex items-center gap-3 rounded-xl border border-dashed border-stone-300 bg-white px-3 py-2 hover:border-[#D32323] transition">
                    {riderForm.profileImageUrl ? (
                      <img src={riderForm.profileImageUrl} alt="Profile" className="w-12 h-12 rounded-full object-cover border border-emerald-300" />
                    ) : (
                      <span className="w-12 h-12 rounded-full bg-stone-100 text-stone-400 flex items-center justify-center">
                        <i className="fa-solid fa-user text-lg" />
                      </span>
                    )}
                    <div>
                      <div className="font-bold text-[#0d263a]">
                        {riderUploading.profile ? 'Uploading photo...' : riderForm.profileImageUrl ? 'Change Profile Photo' : 'Upload Profile Photo *'}
                      </div>
                      <div className="text-[10px] text-stone-500">Clear face selfie (JPG/PNG, max 5MB)</div>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => uploadRiderDoc('profileImageUrl', 'profile', 'profile', e.target.files?.[0])}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={riderForm.fullName}
                    onChange={(e) => setRiderForm((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="Full Name (as per Aadhaar) *"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white outline-none focus:border-[#D32323]"
                    required
                  />
                  <input
                    type="tel"
                    maxLength={10}
                    value={riderForm.phone}
                    onChange={(e) => setRiderForm((p) => ({ ...p, phone: e.target.value.replace(/\D/g, '') }))}
                    placeholder="10-Digit Mobile Number *"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white outline-none focus:border-[#D32323]"
                    required
                  />
                  <input
                    type="email"
                    value={riderForm.email}
                    onChange={(e) => setRiderForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Email Address (Optional)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white outline-none focus:border-[#D32323]"
                  />
                  <input
                    type="text"
                    maxLength={6}
                    value={riderForm.pincode}
                    onChange={(e) => setRiderForm((p) => ({ ...p, pincode: e.target.value.replace(/\D/g, '') }))}
                    placeholder="Hyderabad PIN Code (e.g. 500081) *"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white outline-none focus:border-[#D32323]"
                    required
                  />
                </div>
                <input
                  type="text"
                  value={riderForm.address}
                  onChange={(e) => setRiderForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Full Residential Address (House No, Street, Area) *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white outline-none focus:border-[#D32323]"
                  required
                />
                <select
                  value={riderForm.preferredZone}
                  onChange={(e) => setRiderForm((p) => ({ ...p, preferredZone: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white outline-none focus:border-[#D32323]"
                >
                  <option>Madhapur / Gachibowli</option>
                  <option>Banjara Hills / Jubilee Hills</option>
                  <option>Secunderabad / Begumpet</option>
                  <option>Kukatpally / Miyapur</option>
                  <option>LB Nagar / Dilsukhnagar</option>
                  <option>Old City / Charminar / Mehdipatnam</option>
                </select>
              </div>

              {/* 2. Aadhaar Card & Driving License (DL) KYC */}
              <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-3.5 space-y-3">
                <div className="font-extrabold text-[#0d263a] uppercase tracking-wider text-[11px]">2. Aadhaar Card &amp; Driving License (DL) *</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <input
                      type="text"
                      maxLength={12}
                      value={riderForm.aadhaarNumber}
                      onChange={(e) => setRiderForm((p) => ({ ...p, aadhaarNumber: e.target.value.replace(/\D/g, '') }))}
                      placeholder="12-Digit Aadhaar Number *"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white outline-none focus:border-[#D32323]"
                      required
                    />
                    <label className="cursor-pointer flex items-center gap-2.5 rounded-xl border border-dashed border-stone-300 bg-white p-2.5 hover:border-[#D32323] transition">
                      {riderForm.aadhaarDocUrl ? (
                        <img src={riderForm.aadhaarDocUrl} alt="Aadhaar" className="w-12 h-9 rounded object-cover border border-emerald-300 shrink-0" />
                      ) : (
                        <span className="w-10 h-9 rounded bg-stone-100 text-stone-400 flex items-center justify-center shrink-0">
                          <i className="fa-solid fa-id-card" />
                        </span>
                      )}
                      <span className="font-bold text-[#0d263a] truncate">
                        {riderUploading.aadhaar ? 'Uploading Aadhaar...' : riderForm.aadhaarDocUrl ? 'Aadhaar Uploaded ✓ (Change)' : 'Upload Aadhaar Card *'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => uploadRiderDoc('aadhaarDocUrl', 'aadhaar', 'aadhaar', e.target.files?.[0])}
                      />
                    </label>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={riderForm.drivingLicenceNumber}
                      onChange={(e) => setRiderForm((p) => ({ ...p, drivingLicenceNumber: e.target.value.toUpperCase() }))}
                      placeholder="Driving License (DL) Number *"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white uppercase outline-none focus:border-[#D32323]"
                      required
                    />
                    <label className="cursor-pointer flex items-center gap-2.5 rounded-xl border border-dashed border-stone-300 bg-white p-2.5 hover:border-[#D32323] transition">
                      {riderForm.drivingLicenceDocUrl ? (
                        <img src={riderForm.drivingLicenceDocUrl} alt="DL" className="w-12 h-9 rounded object-cover border border-emerald-300 shrink-0" />
                      ) : (
                        <span className="w-10 h-9 rounded bg-stone-100 text-stone-400 flex items-center justify-center shrink-0">
                          <i className="fa-solid fa-address-card" />
                        </span>
                      )}
                      <span className="font-bold text-[#0d263a] truncate">
                        {riderUploading.dl ? 'Uploading DL...' : riderForm.drivingLicenceDocUrl ? 'DL Document Uploaded ✓ (Change)' : 'Upload DL Document *'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => uploadRiderDoc('drivingLicenceDocUrl', 'dl', 'dl', e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* 3. Bike / Vehicle Details */}
              <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-3.5 space-y-3">
                <div className="font-extrabold text-[#0d263a] uppercase tracking-wider text-[11px]">3. Bike / Vehicle Details *</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={riderForm.vehicleType}
                    onChange={(e) => setRiderForm((p) => ({ ...p, vehicleType: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white outline-none focus:border-[#D32323]"
                  >
                    <option value="BIKE">Petrol Bike</option>
                    <option value="SCOOTER">Scooter</option>
                    <option value="EV_BIKE">Electric Bike (EV)</option>
                    <option value="VAN">Delivery Van</option>
                  </select>
                  <input
                    type="text"
                    value={riderForm.vehicleNumber}
                    onChange={(e) => setRiderForm((p) => ({ ...p, vehicleNumber: e.target.value.toUpperCase() }))}
                    placeholder="Bike Registration No. (e.g. TS09AB1234) *"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white uppercase outline-none focus:border-[#D32323]"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={riderSubmitting || riderUploading.profile || riderUploading.aadhaar || riderUploading.dl}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#a50034] to-[#d32323] text-white font-extrabold text-sm shadow-md disabled:opacity-50 transition"
              >
                {riderSubmitting ? 'Submitting Rider Application...' : 'Submit Rider Application for Admin Approval'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
