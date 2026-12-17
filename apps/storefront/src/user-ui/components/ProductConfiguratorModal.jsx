'use client';
import React, { useEffect, useMemo, useState } from 'react';
import {
  getCompatibleCutsForProduct,
  getWeightVariantsForProduct,
  isSeafoodCategory,
} from '../data/storefrontData';
import { useStore } from '../context/StoreContext';
import { useProductReviews } from '../utils/useProductReviews';

export default function ProductConfiguratorModal() {
  const {
    catalog,
    activeModal,
    setActiveModal,
    selectedProduct,
    openProductConfigurator,
    addToCart,
    wishlist,
    toggleWishlist,
    serviceHolds,
    addNotifyRequest,
    canOrder,
  } = useStore();

  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [selectedCutId, setSelectedCutId] = useState(null);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState('details'); // 'details' | 'reviews'
  const { reviews, sendReview } = useProductReviews(selectedProduct?.productId);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [notifyContact, setNotifyContact] = useState('');

  const variants = useMemo(
    () => (selectedProduct ? getWeightVariantsForProduct(selectedProduct) : []),
    [selectedProduct]
  );

  const compatibleCuts = useMemo(
    () => (selectedProduct ? getCompatibleCutsForProduct(selectedProduct) : []),
    [selectedProduct]
  );

  const currentId = selectedProduct?.id;
  useEffect(() => {
    if (!selectedProduct) return;
    const defaultVar = variants.find((v) => v.label === selectedProduct.unit) || variants[0];
    setSelectedVariantId(defaultVar?.id || null);
    setSelectedCutId(compatibleCuts[0]?.id || null);
    setQty(1);
    setTab('details');
    // Only for another product: a price update must not undo the customer's choices.
  }, [currentId]);

  if (activeModal !== 'product' || !selectedProduct) return null;

  const activeVariant = variants.find((v) => v.id === selectedVariantId) || variants[0];
  const activeCut = compatibleCuts.find((c) => c.id === selectedCutId) || null;
  const variantPrice = activeVariant?.price ?? selectedProduct.price;
  const cutSurcharge = activeCut ? activeCut.surcharge : 0;
  const unitTotal = variantPrice + cutSurcharge;
  const isSeafood = isSeafoodCategory(selectedProduct.category);
  const isWishlisted = wishlist.includes(selectedProduct.id);

  // Check if product/category has a blocking hold, or is out of stock
  const matchingHold =
    serviceHolds.find(
      (h) =>
        (h.target === selectedProduct.category || h.target === selectedProduct.id) &&
        ['Temporarily Unavailable', 'Scheduled Hold', 'Maintenance'].includes(h.state)
    ) ||
    (selectedProduct.inStock ? null : { state: 'Out of Stock', reason: 'This item is sold out right now.' });

  const upsellProducts = (selectedProduct.upsells || [])
    .map((id) => catalog.find((p) => p.id === id))
    .filter(Boolean);

  const handleAddConfigured = () => {
    if (matchingHold) return;
    const added = addToCart({
      id: selectedProduct.id,
      name: selectedProduct.name,
      img: selectedProduct.img,
      weight: activeVariant?.label || selectedProduct.unit,
      cut: activeCut?.label || null,
      qty,
    });
    if (added) setActiveModal(null);
  };

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!reviewText.trim()) return;
    sendReview({ rating: reviewRating, text: reviewText.trim() }).then((isSent) => isSent && setReviewText(''));
  };

  return (
    <div className="fixed inset-0 z-[1500] bg-[#0d263a]/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl relative">
        <button
          type="button"
          onClick={() => setActiveModal(null)}
          className="sticky top-3 float-right mr-3 mt-3 z-10 w-9 h-9 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center"
          aria-label="Close product configurator"
        >
          <i className="fa-solid fa-xmark" />
        </button>

        <div className="p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Left Image & Provenance */}
          <div className="md:col-span-5 space-y-3">
            <div className="relative rounded-2xl overflow-hidden border border-stone-200 aspect-square bg-stone-100">
              <img src={selectedProduct.img} alt={selectedProduct.name} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => toggleWishlist(selectedProduct.id)}
                className={`absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center shadow-md transition ${
                  isWishlisted ? 'bg-elite-red text-white' : 'bg-white/95 text-stone-700 hover:text-elite-red'
                }`}
                aria-label="Toggle wishlist"
              >
                <i className={isWishlisted ? 'fa-solid fa-heart' : 'fa-regular fa-heart'} />
              </button>
              {selectedProduct.sku && (
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-[#0d263a]/70 text-white text-[11px] font-bold">
                  SKU: {selectedProduct.sku}
                </span>
              )}
            </div>

            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs space-y-1.5">
              <div className="font-bold text-stone-800 flex items-center gap-1.5">
                <i className="fa-solid fa-shield-halved text-emerald-600" />
                {selectedProduct.provenance || 'Halal-certified & antibiotic-free dawn batch'}
              </div>
              <div className="text-stone-600">
                {selectedProduct.preparation || selectedProduct.desc}
              </div>
              {Array.isArray(selectedProduct.nutrition) && (
                <ul className="pt-1 space-y-0.5 text-stone-500">
                  {selectedProduct.nutrition.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Right Configurator */}
          <div className="md:col-span-7 space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-red-50 text-elite-red">
                  {selectedProduct.category}
                </span>
                {isSeafood ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700">
                    <i className="fa-regular fa-clock mr-1" /> Seafood Pre-Book · Order Before 10 PM (8 AM – 12 PM Tomorrow)
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700">
                    <i className="fa-solid fa-bolt mr-1" /> Same-Day Delivery (≤180 mins)
                  </span>
                )}
              </div>

              <h2 className="mt-2 text-2xl font-black text-[#0d263a]">{selectedProduct.name}</h2>
              <div className="mt-1 flex items-center gap-3 text-xs text-stone-500">
                <span className="text-amber-500 font-bold">
                  <i className="fa-solid fa-star mr-1" />
                  {reviews.length ? `${(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)} (${reviews.length} reviews)` : 'No reviews yet'}
                </span>
                <span>•</span>
                <span>Cut fresh after order</span>
              </div>
            </div>

            {/* Hold Warning if Category/Product is Held */}
            {matchingHold && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2 text-xs">
                <div className="font-extrabold text-amber-900">
                  {matchingHold.state}: {matchingHold.reason}
                </div>
                {matchingHold.expectedReturn && (
                  <div className="text-amber-800">Expected return: {matchingHold.expectedReturn}</div>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={notifyContact}
                    onChange={(e) => setNotifyContact(e.target.value)}
                    placeholder="Mobile or email for Notify Me"
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (notifyContact.trim()) {
                        addNotifyRequest(selectedProduct.name, notifyContact.trim());
                        setNotifyContact('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold"
                  >
                    Notify Me
                  </button>
                </div>
              </div>
            )}

            {/* Tabs */}
            <div className="flex gap-2 border-b border-stone-200 pb-2">
              <button
                type="button"
                onClick={() => setTab('details')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  tab === 'details' ? 'bg-elite-navy text-white' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                Weight &amp; Cutting Style
              </button>
              <button
                type="button"
                onClick={() => setTab('reviews')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  tab === 'reviews' ? 'bg-elite-navy text-white' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                Reviews ({reviews.length})
              </button>
            </div>

            {tab === 'details' ? (
              <>
                {/* Weight / Pack Selector */}
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-stone-500 mb-2">
                    1. Select Pack Weight / Size
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {variants.map((v) => {
                      const active = activeVariant?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          disabled={!v.inStock}
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`disabled:opacity-55 disabled:cursor-not-allowed p-2.5 rounded-xl border text-left transition ${
                            active
                              ? 'border-elite-red bg-red-50/70 ring-1 ring-elite-red'
                              : 'border-stone-200 hover:border-stone-300'
                          }`}
                        >
                          <div className="text-xs font-extrabold text-[#0d263a]">{v.label}</div>
                          <div className="text-xs font-bold text-elite-red mt-0.5">{v.inStock ? `₹${v.price}` : 'Out of stock'}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cutting Styles — strictly hidden for Eggs and Pickles (PDF Sec 07) */}
                {compatibleCuts.length > 0 ? (
                  <div>
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-stone-500 mb-2">
                      2. Choose Cutting Style (SKU-Validated)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[190px] overflow-y-auto pr-1">
                      {compatibleCuts.map((cut) => {
                        const active = activeCut?.id === cut.id;
                        return (
                          <button
                            key={cut.id}
                            type="button"
                            onClick={() => setSelectedCutId(cut.id)}
                            className={`p-2.5 rounded-xl border text-left transition flex items-start justify-between gap-2 ${
                              active
                                ? 'border-elite-red bg-red-50/70 ring-1 ring-elite-red'
                                : 'border-stone-200 hover:border-stone-300'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-extrabold text-[#0d263a]">{cut.label}</div>
                              <div className="text-[11px] text-stone-500">{cut.note}</div>
                            </div>
                            <span className="text-xs font-bold text-stone-700 shrink-0">
                              {cut.surcharge > 0 ? `+₹${cut.surcharge}` : 'Free'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-600">
                    <i className="fa-solid fa-box-archive mr-1.5 text-stone-500" />
                    Pre-packed SKU ({selectedProduct.unit}) — cutting options are not applicable for eggs or pickles.
                  </div>
                )}

                {/* Price + Quantity + Add CTA */}
                <div className="pt-2 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-stone-500">Total Price ({qty} pack)</div>
                    <div className="text-2xl font-black text-[#0d263a]">
                      ₹{unitTotal * qty}
                      {cutSurcharge > 0 && (
                        <span className="ml-2 text-xs font-semibold text-stone-500">
                          (incl. ₹{cutSurcharge} cut prep)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center border border-stone-300 rounded-xl overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        className="px-3 py-2 text-sm font-bold hover:bg-stone-100"
                        aria-label="Decrease packs"
                      >
                        -
                      </button>
                      <span className="px-3 text-sm font-extrabold">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.min(20, q + 1))}
                        className="px-3 py-2 text-sm font-bold hover:bg-stone-100"
                        aria-label="Increase packs"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={Boolean(matchingHold)}
                      onClick={handleAddConfigured}
                      className="px-5 py-2.5 rounded-xl bg-elite-red hover:bg-red-700 disabled:bg-stone-300 text-white font-extrabold text-sm shadow-lg shadow-red-500/20 transition"
                    >
                      {matchingHold ? 'Currently Unavailable' : canOrder ? `Add to Cart • ₹${unitTotal * qty}` : 'Enter Hyderabad PIN to Order'}
                    </button>
                  </div>
                </div>

                {/* Smart Upsell Pairings */}
                {upsellProducts.length > 0 && (
                  <div className="pt-3 border-t border-stone-100">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-stone-500 mb-2">
                      Frequently Paired With
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {upsellProducts.map((up) => (
                        <div key={up.id} className="flex items-center justify-between gap-2 p-2 rounded-xl border border-stone-200 bg-stone-50/70">
                          <button
                            type="button"
                            onClick={() => openProductConfigurator(up)}
                            className="flex items-center gap-2 text-left min-w-0"
                          >
                            <img src={up.img} alt={up.name} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#0d263a] truncate">{up.name}</div>
                              <div className="text-[11px] text-stone-500">₹{up.price} • {up.unit}</div>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => addToCart(up)}
                            className="px-2.5 py-1 rounded-lg bg-elite-navy text-white text-[11px] font-bold hover:bg-elite-navyLight shrink-0"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* Reviews Tab */
              <div className="space-y-4">
                <div className="space-y-2.5 max-h-[210px] overflow-y-auto pr-1">
                  {reviews.map((r) => (
                    <div key={r.id} className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs">
                      <div className="flex items-center justify-between font-bold text-[#0d263a]">
                        <span>{r.author}</span>
                        <span className="text-amber-500">{'★'.repeat(r.rating)}</span>
                      </div>
                      <p className="mt-1 text-stone-600">{r.text}</p>
                      <span className="text-[10px] text-stone-400">{r.date}</span>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleReviewSubmit} className="p-3 rounded-xl border border-stone-200 space-y-2">
                  <div className="text-xs font-extrabold text-stone-800">Write a Verified Review</div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs"
                    >
                      <option value={5}>5 Stars — Excellent</option>
                      <option value={4}>4 Stars — Fresh</option>
                      <option value={3}>3 Stars — Good</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="Share cut quality, packaging, or delivery feedback..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs"
                    required
                  />
                  <button type="submit" className="px-3 py-1.5 rounded-lg bg-elite-red text-white text-xs font-bold">
                    Submit Review
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
