'use client';
import React, { useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { useStore } from '../context/StoreContext';
import { sendEnquiry } from '../utils/enquiry';

export default function BulkOrdersPage() {
  const { notifyToast } = useStore();
  const [tab, setTab] = useState('buy'); // 'buy' | 'supply'
  const [company, setCompany] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('Chicken (Curry / Boneless / Biryani)');
  const [quantityKg, setQuantityKg] = useState('25');
  const [eventDate, setEventDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!contactPerson.trim() || !phone.trim()) {
      notifyToast('Please enter your name and mobile number.');
      return;
    }
    const isBuyer = tab === 'buy';
    try {
      await sendEnquiry({
        kind: isBuyer ? 'BULK' : 'SUPPLIER',
        name: contactPerson,
        phone,
        topic: `${category}, ${quantityKg} kg`,
        message: [company && `Company: ${company}`, eventDate && `${isBuyer ? 'Delivery date' : 'License'}: ${eventDate}`, notes].filter(Boolean).join('\n'),
      });
    } catch (err) {
      notifyToast(err.message);
      return;
    }
    setSubmitted(true);
    notifyToast(
      tab === 'buy'
        ? 'Bulk order request submitted! Our team will call you soon.'
        : 'Vendor supply application received! Our quality team will review your hygiene credentials.'
    );
    setCompany('');
    setContactPerson('');
    setPhone('');
    setNotes('');
  };

  return (
    <div>
      <PageBanner
        cmsKey="bulk_hero"
        title="Bulk & B2B Orders"
        crumbs={[{ label: 'Bulk & B2B Orders' }]}
        image="/assets/images/all-banner.jpg"
        imageAlt="Elite Non-Veg Bulk & B2B Orders"
      />
      <CustomCmsSections pageSlug="bulk-orders" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
        {/* Mode Switcher */}
        <div className="max-w-xl mx-auto grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-stone-100 text-xs sm:text-sm font-extrabold">
          <button
            type="button"
            onClick={() => {
              setTab('buy');
              setSubmitted(false);
            }}
            className={`py-3 px-4 rounded-xl transition ${
              tab === 'buy' ? 'bg-white text-[#a50034] shadow-sm' : 'text-stone-600 hover:text-[#0d263a]'
            }`}
          >
            <i className="fa-solid fa-boxes-stacked mr-1.5" aria-hidden="true" />
            Order in Bulk (Buyers)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('supply');
              setSubmitted(false);
            }}
            className={`py-3 px-4 rounded-xl transition ${
              tab === 'supply' ? 'bg-white text-[#a50034] shadow-sm' : 'text-stone-600 hover:text-[#0d263a]'
            }`}
          >
            <i className="fa-solid fa-handshake mr-1.5" aria-hidden="true" />
            Supply to Us (Vendors)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Highlights */}
          <div className="lg:col-span-5 space-y-4">
            {tab === 'buy' ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4 shadow-sm">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#a50034]">
                  HOTELS • CATERERS • EVENTS
                </span>
                <h2 className="text-2xl font-black text-[#0d263a]">Wholesale Bulk Cuts</h2>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Order all fresh categories—Chicken, Mutton, Freshwater &amp; Sea Fish, Prawns, Crabs, Ready-to-Cook Starters, Pickles, and Eggs—in bulk with custom cutting and chilled 0–4°C delivery across Hyderabad.
                </p>
                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded-2xl bg-[#fdf7f8] border border-[#ebd4da] flex items-center justify-between">
                    <span className="font-bold text-[#0d263a]">10 kg – 25 kg</span>
                    <span className="font-extrabold text-[#a50034]">Up to 10% B2B Discount</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#fdf7f8] border border-[#ebd4da] flex items-center justify-between">
                    <span className="font-bold text-[#0d263a]">25 kg – 50 kg</span>
                    <span className="font-extrabold text-[#a50034]">Up to 15% B2B Discount</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#10334f] text-white flex items-center justify-between">
                    <span className="font-bold">50 kg+ / Events</span>
                    <span className="font-extrabold text-amber-300">Custom Wholesale Rate</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4 shadow-sm">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                  HIGH-HYGIENE SUPPLIER STANDARDS
                </span>
                <h2 className="text-2xl font-black text-[#0d263a]">Supply Fresh Produce to Us</h2>
                <p className="text-xs text-stone-600 leading-relaxed">
                  We partner only with farms, hatcheries, and coastal suppliers that meet our strict hygiene and cold-chain standards:
                </p>
                <ul className="space-y-2.5 text-xs text-stone-700">
                  <li className="flex items-start gap-2.5">
                    <i className="fa-solid fa-circle-check text-emerald-600 mt-0.5" aria-hidden="true" />
                    <span><strong>Direct Farm &amp; Fishery Sourcing:</strong> We partner directly with poultry farms, goat farms, and coastal fisheries—no middlemen.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <i className="fa-solid fa-circle-check text-emerald-600 mt-0.5" aria-hidden="true" />
                    <span><strong>100% Halal &amp; FSSAI Certified</strong> processing units only.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <i className="fa-solid fa-circle-check text-emerald-600 mt-0.5" aria-hidden="true" />
                    <span><strong>Zero Antibiotics, Hormones &amp; Chemicals</strong> (no chlorine or nitrites).</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <i className="fa-solid fa-circle-check text-emerald-600 mt-0.5" aria-hidden="true" />
                    <span><strong>0–4°C Cold-Chain Transport</strong> from farm/coast to our Hyderabad hub.</span>
                  </li>
                </ul>
              </div>
            )}
          </div>

          {/* Right: Request Form */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm">
            <h2 className="text-xl font-black text-[#0d263a]">
              {tab === 'buy' ? 'Request Bulk Order Quote' : 'Submit Vendor Supply Application'}
            </h2>
            <p className="text-xs text-stone-500 mt-1">
              {tab === 'buy'
                ? 'Select your product category, quantity, and preferred delivery date.'
                : 'Share your farm/company details and hygiene certifications.'}
            </p>

            {submitted && (
              <div className="mt-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-bold flex items-center gap-2">
                <i className="fa-solid fa-circle-check text-emerald-600 text-sm" aria-hidden="true" />
                <span>Request submitted! Our Hyderabad B2B team will contact you shortly.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-stone-700 block">Contact Name *</label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:border-[#a50034] outline-none"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-stone-700 block">Mobile / WhatsApp *</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98480 12345"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:border-[#a50034] outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-stone-700 block">
                    {tab === 'buy' ? 'Company / Event Name' : 'Farm / Company Name'}
                  </label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder={tab === 'buy' ? 'Hotel / Catering / Event' : 'Farm / Fishery Name'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:border-[#a50034] outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-stone-700 block">Product Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:border-[#a50034] outline-none"
                  >
                    <option>Chicken (Curry / Boneless / Biryani)</option>
                    <option>Mutton &amp; Goat (Biryani / Boneless)</option>
                    <option>Freshwater &amp; Sea Fish</option>
                    <option>Prawns &amp; Crabs</option>
                    <option>Ready-to-Cook Starters &amp; Pickles</option>
                    <option>Farm Eggs &amp; Mixed Combos</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-stone-700 block">Estimated Quantity (kg / packs)</label>
                  <input
                    type="number"
                    min="5"
                    value={quantityKg}
                    onChange={(e) => setQuantityKg(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:border-[#a50034] outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-stone-700 block">
                    {tab === 'buy' ? 'Delivery Date' : 'FSSAI / Halal License No.'}
                  </label>
                  <input
                    type={tab === 'buy' ? 'date' : 'text'}
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    placeholder={tab === 'supply' ? 'e.g. FSSAI-123456' : ''}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:border-[#a50034] outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-stone-700 block">Cut Specifications / Hygiene Details</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    tab === 'buy'
                      ? 'Specify cut styles (e.g. Bengali cut, Biryani cut, Boneless), delivery PIN, and time slot...'
                      : 'Describe your cold-chain setup, daily capacity, and hygiene certifications...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:border-[#a50034] outline-none"
                />
              </div>

              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#a50034] to-[#d32323] hover:from-[#8c002b] hover:to-[#b71c1c] text-white font-extrabold text-sm shadow-md transition"
              >
                {tab === 'buy' ? 'Request Bulk Quote' : 'Submit Vendor Application'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
