'use client';
import React, { useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { AEO_FAQS } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';

export function FaqPage() {
  const { cms, getCmsSection } = useStore();
  const [search, setSearch] = useState('');
  const [openIdx, setOpenIdx] = useState(0);
  const faqSec = getCmsSection('faq_hero', {
    title: 'Frequently Asked Questions',
    imageUrl: '/assets/images/all-banner.jpg',
  });
  const liveFaqs = Array.isArray(cms?.faqs) && cms.faqs.length > 0
    ? cms.faqs.map((f) => ({ q: f.question, a: f.answer }))
    : AEO_FAQS;
  const items = liveFaqs.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <PageBanner
        cmsKey="faq_hero"
        title={faqSec.title}
        crumbs={[{ label: 'FAQ' }]}
        image={faqSec.imageUrl || '/assets/images/all-banner.jpg'}
      />
      <CustomCmsSections pageSlug="faq" className="pt-6" />
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search questions (e.g. seafood, NEW20, Bengali cutting, halal)..."
          className="w-full px-4 py-3 rounded-2xl border border-stone-300 bg-white text-sm"
        />
        <div className="space-y-2.5">
          {items.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={faq.q}
                className={`bg-white rounded-2xl border transition ${
                  isOpen ? 'border-[#a50034]/40 shadow-sm' : 'border-stone-200 hover:border-stone-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-4"
                  aria-expanded={isOpen}
                >
                  <h2 className={`font-extrabold text-sm sm:text-base ${isOpen ? 'text-[#a50034]' : 'text-[#0d263a]'}`}>
                    {faq.q}
                  </h2>
                  <i
                    className={`fa-solid fa-chevron-down text-xs shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#a50034]' : 'text-stone-400'
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <p className="px-5 pb-4 text-sm text-stone-600 leading-relaxed border-t border-stone-100 pt-2.5">
                    {faq.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  const { consents, setConsents, notifyToast, getCmsSection } = useStore();
  const extra = getCmsSection('privacy_hero', { items: [] }).items;
  const [requestInput, setRequestInput] = useState('');

  const updateConsent = (patch) => {
    setConsents((p) => ({ ...p, ...patch, decided: true, updatedAt: new Date().toISOString() }));
    notifyToast('Privacy preferences saved.');
  };

  return (
    <div>
      <PageBanner
        cmsKey="privacy_hero"
        title="Privacy Policy & Consent Controls"
        subtitle="Consent-aware analytics, retargeting opt-out, data minimization, and access/deletion requests."
        crumbs={[{ label: 'Privacy Policy' }]}
      />
      <CustomCmsSections pageSlug="privacy" className="pt-6" />
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-3 text-sm text-stone-700 leading-relaxed">
          {extra.map((item) => (
            <React.Fragment key={item.title}>
              <h2 className="font-black text-lg text-[#0d263a]">{item.title}</h2>
              <p>{item.body}</p>
            </React.Fragment>
          ))}
          <h2 className="font-black text-lg text-[#0d263a]">How We Protect Customer Identity &amp; Data</h2>
          <p>We capture only submitted and consented contact details. Anonymous browsing sessions remain separate from identified CRM profiles, and IP addresses are never treated as permission to contact.</p>
          <div className="space-y-2 pt-2 text-xs">
            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-50 border border-stone-200">
              <span><strong>Essential Cart &amp; Zone Storage</strong> (Required)</span>
              <input type="checkbox" checked disabled />
            </label>
            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-50 border border-stone-200 cursor-pointer">
              <span><strong>Storefront Analytics</strong> (page_view, add_to_cart, purchase)</span>
              <input type="checkbox" checked={consents.analytics} onChange={(e) => updateConsent({ analytics: e.target.checked })} />
            </label>
            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-50 border border-stone-200 cursor-pointer">
              <span><strong>Ad Retargeting Tags</strong> (Meta Pixel/CAPI &amp; Google Ads opt-in)</span>
              <input type="checkbox" checked={consents.retargeting} onChange={(e) => updateConsent({ retargeting: e.target.checked })} />
            </label>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!requestInput.trim()) return;
            notifyToast(`Privacy export/deletion request logged for ${requestInput.trim()}.`);
            setRequestInput('');
          }}
          className="bg-white rounded-3xl border border-stone-200 p-6 space-y-3 text-xs"
        >
          <h3 className="font-black text-base text-[#0d263a]">Request Data Export or Deletion</h3>
          <div className="flex gap-2">
            <input type="text" value={requestInput} onChange={(e) => setRequestInput(e.target.value)} placeholder="Registered mobile number or email" className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300" required />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-elite-navy text-white font-bold">Submit Request</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function TermsPage() {
  const { getCmsSection } = useStore();
  const termsSec = getCmsSection('terms_hero', { items: [] });
  return (
    <div>
      <PageBanner
        cmsKey="terms_hero"
        title="Terms & Conditions"
        subtitle="Freshness assurance, separated seafood pre-booking, substitutions, and refund policy."
        crumbs={[{ label: 'Terms & Conditions' }]}
      />
      <CustomCmsSections pageSlug="terms" className="pt-6" />
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-4 text-sm text-stone-700 leading-relaxed">
          {Array.isArray(termsSec.items) && termsSec.items.length > 0 ? (
            termsSec.items.map((cl, i) => (
              <p key={i}><strong>{cl.title}:</strong> {cl.body || cl.subtitle || cl.desc}</p>
            ))
          ) : (
            <>
              <p><strong>1. Batch Hygiene &amp; Custom Cuts:</strong> All meat and poultry products are cut after order confirmation from daily halal dawn batches and sealed at 0–4°C.</p>
              <p><strong>2. Fulfilment Separation:</strong> Chicken, mutton, starters, eggs, and pickles ship via Same-Day Hyderabad delivery (within 180 minutes). Fish, prawns, and crabs are accepted before 10:00 PM daily for tomorrow morning delivery between 8:00 AM – 12:00 PM (auto-accepted if available in backend stock, otherwise placed on hold).</p>
              <p><strong>3. Temporary Holds &amp; Substitutions:</strong> Substitutions are never performed without explicit customer approval. Paid orders impacted by unexpected outages are fulfilled, rescheduled, or refunded in full.</p>
            </>
          )}
          <p><strong>4. Promotional Offers:</strong> First-order 20% offer (NEW20) is capped at ₹200 per order.</p>
        </div>
      </div>
    </div>
  );
}
