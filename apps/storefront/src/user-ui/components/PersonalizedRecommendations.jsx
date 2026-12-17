'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { AEO_FAQS, isSeafoodCategory } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';

const CRAVING_MOODS = [
  { id: 'all', label: 'AI Personalized Mix', match: () => true },
  { id: 'biryani', label: 'Sunday Dum Biryani', match: (p) => ['mutton', 'chicken', 'combos', 'pickles'].includes(p.category) },
  { id: 'seafood', label: 'Coastal Seafood Pre-Book', match: (p) => isSeafoodCategory(p.category) },
  { id: 'quick', label: '10-Min Ready to Cook', match: (p) => ['starters', 'pickles', 'exotic'].includes(p.category) },
];

export default function PersonalizedRecommendations() {
  const {
    catalog,
    recentlyViewed,
    wishlist,
    toggleWishlist,
    openProductConfigurator,
    addToCart,
  } = useStore();

  const [activeMood, setActiveMood] = useState('all');
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  // Inject matching JSON-LD schema for Organization, LocalBusiness & Answer-First FAQPage (PDF Sec 05)
  useEffect(() => {
    const scriptId = 'elite-aeo-jsonld';
    let script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    const payload = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'LocalBusiness',
          name: 'Elite Nonveg',
          url: window.location.origin,
          telephone: '+91-9470040004',
          address: {
            '@type': 'PostalAddress',
            streetAddress: 'Plot No 12, Road No 36, Jubilee Hills',
            addressLocality: 'Hyderabad',
            addressRegion: 'Telangana',
            postalCode: '500033',
            addressCountry: 'IN',
          },
          areaServed: 'Hyderabad',
        },
        {
          '@type': 'FAQPage',
          mainEntity: AEO_FAQS.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        },
      ],
    };
    script.textContent = JSON.stringify(payload);
  }, []);

  const recommended = useMemo(() => {
    const mood = CRAVING_MOODS.find((m) => m.id === activeMood) || CRAVING_MOODS[0];
    const recentSet = new Set(recentlyViewed);
    const filtered = catalog.filter(mood.match);
    const prioritized = [
      ...filtered.filter((p) => recentSet.has(p.id)),
      ...filtered.filter((p) => !recentSet.has(p.id)),
    ];
    return prioritized.slice(0, 6);
  }, [activeMood, catalog, recentlyViewed]);

  const recentItems = useMemo(
    () => recentlyViewed.map((id) => catalog.find((p) => p.id === id)).filter(Boolean).slice(0, 4),
    [catalog, recentlyViewed]
  );

  if (!catalog.length) return null;

  return (
    <section className="bg-stone-50 border-t border-stone-200 py-12 px-4 sm:px-8" aria-label="Smart recommendations and FAQs">
      <div className="max-w-7xl mx-auto space-y-12">
        {/* AI Personalized Recommendations */}
        <div>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-elite-red text-xs font-extrabold uppercase tracking-wider">
                <i className="fa-solid fa-wand-magic-sparkles" /> Smart Personalized Picks
              </span>
              <h2 className="mt-2 text-2xl sm:text-3xl font-black text-[#0d263a]">
                Picked For Your Kitchen Today
              </h2>
              <p className="text-sm text-stone-600 mt-1">
                Customize weights &amp; SKU-compatible cutting styles (Bengali cutting, boneless, deveined, or curry cut).
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {CRAVING_MOODS.map((mood) => (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => setActiveMood(mood.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                    activeMood === mood.id
                      ? 'bg-elite-red text-white shadow-sm'
                      : 'bg-white border border-stone-200 text-stone-700 hover:border-stone-400'
                  }`}
                >
                  {mood.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recommended.map((product) => {
              const saved = wishlist.includes(product.id);
              const seafood = isSeafoodCategory(product.category);
              return (
                <article
                  key={product.id}
                  className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
                >
                  <div className="relative h-44 bg-stone-100">
                    <img
                      src={product.img}
                      alt={product.name}
                      className="w-full h-full object-cover cursor-pointer"
                      onClick={() => openProductConfigurator(product)}
                      loading="lazy"
                    />
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center shadow ${
                        saved ? 'bg-elite-red text-white' : 'bg-white/90 text-stone-700 hover:text-elite-red'
                      }`}
                      aria-label={`Wishlist ${product.name}`}
                    >
                      <i className={saved ? 'fa-solid fa-heart text-xs' : 'fa-regular fa-heart text-xs'} />
                    </button>
                    <span
                      className={`absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        seafood ? 'bg-sky-600 text-white' : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {seafood ? 'Seafood Pre-Book' : '180-Min Same Day'}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between text-xs text-stone-500">
                        <span className="uppercase font-bold">{product.category}</span>
                        <span className="text-amber-500 font-bold">★ {product.rating || 4.8}</span>
                      </div>
                      <h3
                        onClick={() => openProductConfigurator(product)}
                        className="mt-1 font-extrabold text-base text-[#0d263a] cursor-pointer hover:text-elite-red transition"
                      >
                        {product.name}
                      </h3>
                      <p className="mt-1 text-xs text-stone-500 line-clamp-3">{product.desc}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                      <div>
                        <span className="text-lg font-black text-[#0d263a]">₹{product.price}</span>
                        <span className="text-xs text-stone-500 ml-1">/ {product.unit}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openProductConfigurator(product)}
                          className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold"
                        >
                          Customize Cut
                        </button>
                        <button
                          type="button"
                          onClick={() => addToCart(product)}
                          className="px-3 py-1.5 rounded-lg bg-elite-red hover:bg-red-700 text-white text-xs font-bold"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Recently Viewed Strip */}
          {recentItems.length > 0 && (
            <div className="mt-6 p-4 rounded-2xl bg-white border border-stone-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                <i className="fa-solid fa-clock-rotate-left mr-1.5 text-elite-red" /> Recently Viewed Cuts
              </div>
              <div className="flex flex-wrap gap-2">
                {recentItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openProductConfigurator(item)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-stone-100 hover:bg-red-50 text-xs font-bold text-stone-800 transition"
                  >
                    <img src={item.img} alt="" className="w-5 h-5 rounded-full object-cover" />
                    <span>{item.name}</span>
                    <span className="text-elite-red">₹{item.price}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Answer-First AEO FAQ Section (PDF Sec 05) */}
        <div id="aeo-faqs" className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm">
          <div className="max-w-2xl mb-6">
            <span className="text-xs font-extrabold uppercase tracking-wider text-elite-red">
              Freshness, Cuts &amp; Delivery Answers
            </span>
            <h2 className="mt-1 text-2xl font-black text-[#0d263a]">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-stone-200">
            {AEO_FAQS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={faq.q} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left font-bold text-sm sm:text-base text-[#0d263a]"
                    aria-expanded={isOpen}
                  >
                    <span>{faq.q}</span>
                    <i className={`fa-solid ${isOpen ? 'fa-minus text-elite-red' : 'fa-plus text-stone-400'} text-xs`} />
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-sm text-stone-600 leading-relaxed">{faq.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
