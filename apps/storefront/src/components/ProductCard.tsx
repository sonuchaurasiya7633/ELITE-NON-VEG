'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { formatINR } from '@elite/constants';
import { Badge, Button, Modal } from '@elite/ui';
import { Check, Clock, Eye, Heart, ShoppingBag, Star } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { api } from '../services/api';
import { setCart, showToast, type HydratedCartState } from '../store';

export interface StorefrontProduct {
  _id: string;
  name: string;
  slug: string;
  shortDescription?: string;
  description?: string;
  highlights?: string[];
  isFreshCatch?: boolean;
  isFishPrebookEligible?: boolean;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  primaryImage?: { url: string; alt?: string };
  variants: Array<{
    sku: string;
    label: string;
    weightGrams: number;
    mrpPaise: number;
    sellingPricePaise: number;
    discountPricePaise?: number;
    stockQty: number;
  }>;
  cuttingRules?: Array<{ cuttingStyleId?: string; name: string; extraChargePaise: number }>;
  ratingAvg?: number;
  ratingCount?: number;
}

export const ProductCard: React.FC<{ product: StorefrontProduct }> = ({ product }) => {
  const dispatch = useDispatch();
  const [variantIdx, setVariantIdx] = useState(0);
  const [selectedCut, setSelectedCut] = useState(product.cuttingRules?.[0]?.name || '');
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);

  const v = product.variants[variantIdx] || product.variants[0];
  if (!v) return null;

  const cutRule = product.cuttingRules?.find((r) => r.name === selectedCut);
  const basePrice = v.discountPricePaise ?? v.sellingPricePaise;
  const priceWithCut = basePrice + (cutRule?.extraChargePaise || 0);
  const discountPct = v.mrpPaise > basePrice ? Math.round(((v.mrpPaise - basePrice) / v.mrpPaise) * 100) : 0;

  async function addToCart(e?: React.MouseEvent, count = 1) {
    e?.preventDefault();
    setAdding(true);
    try {
      const res = await api.post<HydratedCartState>('/cart/items', {
        productId: product._id,
        variantSku: v.sku,
        cuttingStyleId: cutRule?.name || undefined,
        quantity: count,
      });
      if (res.data) dispatch(setCart(res.data));
      dispatch(showToast(`Added ${product.name} (${v.label}) to cart`));
      setTimeout(() => dispatch(showToast(null)), 2500);
      setQuickViewOpen(false);
    } catch (err) {
      dispatch(showToast(err instanceof Error ? err.message : 'Unable to add item'));
      setTimeout(() => dispatch(showToast(null)), 3000);
    } finally {
      setAdding(false);
    }
  }

  async function toggleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    setWishlisted((w) => !w);
    try {
      await api.post(`/auth/wishlist/${product._id}`);
      dispatch(showToast(wishlisted ? 'Removed from wishlist' : 'Saved to wishlist'));
      setTimeout(() => dispatch(showToast(null)), 2000);
    } catch {
      dispatch(showToast('Saved locally — sign in to sync wishlist'));
      setTimeout(() => dispatch(showToast(null)), 2200);
    }
  }

  return (
    <>
      <motion.div
        whileHover={{ y: -4 }}
        transition={{ duration: 0.2 }}
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white shadow-xs transition-shadow hover:shadow-lg"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-[#0d263a]/5">
          <Link href={`/product/${product.slug}`} className="block h-full w-full overflow-hidden">
            <img
              src={product.primaryImage?.url}
              alt={product.primaryImage?.alt || product.name}
              loading="lazy"
              className="h-full w-full object-cover transition-all duration-500 ease-out group-hover:scale-115 group-hover:brightness-105 group-hover:contrast-105"
            />
          </Link>

          {/* Top Left Badges (fade gently on hover for unobstructed clear image view) */}
          <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap gap-1 transition-opacity duration-300 group-hover:opacity-85">
            {discountPct > 0 && (
              <span className="rounded-md bg-[#D32323] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs">
                {discountPct}% OFF
              </span>
            )}
            {product.isFishPrebookEligible && (
              <span className="rounded-md bg-[#0d263a]/85 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                Pre-Book
              </span>
            )}
            {product.isFreshCatch && !product.isFishPrebookEligible && (
              <span className="rounded-md bg-[#136F3A] px-2 py-0.5 text-[10px] font-bold text-white">
                Fresh Catch
              </span>
            )}
          </div>

          {/* Top Right Actions: Wishlist & Quick View */}
          <div className="absolute right-2.5 top-2.5 flex flex-col gap-1.5">
            <button
              onClick={toggleWishlist}
              aria-label="Toggle wishlist"
              className={`flex h-8 w-8 items-center justify-center rounded-full shadow-sm backdrop-blur-sm transition cursor-pointer ${
                wishlisted ? 'bg-[#D32323] text-white' : 'bg-white/90 text-[#0d263a] hover:bg-[#D32323] hover:text-white'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${wishlisted ? 'fill-current' : ''}`} />
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                setQuickViewOpen(true);
              }}
              aria-label="Quick view"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#0d263a] shadow-sm backdrop-blur-sm transition hover:bg-[#0d263a] hover:text-white cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col p-3.5 sm:p-4">
          {/* Rating & Delivery Meta */}
          <div className="flex items-center justify-between text-[11px] text-[#64748B]">
            <span className="inline-flex items-center gap-1 font-medium">
              <Clock className="h-3 w-3 text-[#D32323]" /> Fresh-cut
            </span>
            {product.ratingAvg ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-bold text-[#0d263a]">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {product.ratingAvg} <span className="font-normal text-[#64748B]">({product.ratingCount || 0})</span>
              </span>
            ) : null}
          </div>

          <Link href={`/product/${product.slug}`} className="mt-1.5 line-clamp-1 text-sm sm:text-[15px] font-bold text-[#0d263a] hover:text-[#D32323] transition">
            {product.name}
          </Link>
          <p className="mt-0.5 line-clamp-2 text-xs text-[#64748B] leading-relaxed">{product.shortDescription}</p>

          {/* Inline Weight Selector Pills */}
          {product.variants.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {product.variants.slice(0, 3).map((variant, idx) => (
                <button
                  key={variant.sku}
                  type="button"
                  onClick={() => setVariantIdx(idx)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    idx === variantIdx
                      ? 'border-[#D32323] bg-[#FFF1F1] text-[#D32323]'
                      : 'border-[#E2E6EC] bg-[#F6F7F9] text-[#0d263a] hover:border-[#0d263a]'
                  }`}
                >
                  {variant.label}
                </button>
              ))}
            </div>
          )}

          {/* Price + Add to Cart */}
          <div className="mt-auto pt-3.5 flex items-center justify-between gap-2 border-t border-[#E2E6EC]/70">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-base sm:text-lg font-black text-[#0d263a]">{formatINR(basePrice)}</span>
                {v.mrpPaise > basePrice && (
                  <span className="text-xs text-[#64748B] line-through">{formatINR(v.mrpPaise)}</span>
                )}
              </div>
              {v.stockQty <= 10 && v.stockQty > 0 && (
                <div className="text-[10px] font-semibold text-[#D32323]">Only {v.stockQty} left</div>
              )}
            </div>

            <Button size="sm" onClick={(e) => addToCart(e, 1)} loading={adding} className="rounded-xl px-3.5">
              <ShoppingBag className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Quick View Modal */}
      <Modal open={quickViewOpen} onClose={() => setQuickViewOpen(false)} title={product.name} size="lg">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-[#E2E6EC] bg-[#F6F7F9]">
            <img src={product.primaryImage?.url} alt={product.name} className="h-64 w-full object-cover" />
          </div>
          <div className="flex flex-col space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {discountPct > 0 && <Badge tone="red">{discountPct}% OFF</Badge>}
              {product.isFishPrebookEligible && <Badge tone="blue">Fish Pre-Booking</Badge>}
              <Badge tone="green">0–4°C Chilled</Badge>
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed">{product.description || product.shortDescription}</p>

            <div>
              <div className="text-[11px] font-bold uppercase text-[#64748B] mb-1.5">Weight / Pack</div>
              <div className="flex flex-wrap gap-1.5">
                {product.variants.map((variant, idx) => (
                  <button
                    key={variant.sku}
                    onClick={() => setVariantIdx(idx)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                      idx === variantIdx ? 'border-[#D32323] bg-[#FFF1F1] text-[#D32323]' : 'border-[#E2E6EC]'
                    }`}
                  >
                    {variant.label} · {formatINR(variant.sellingPricePaise)}
                  </button>
                ))}
              </div>
            </div>

            {product.cuttingRules && product.cuttingRules.length > 0 && (
              <div>
                <div className="text-[11px] font-bold uppercase text-[#64748B] mb-1.5">Cutting Style</div>
                <div className="flex flex-wrap gap-1.5">
                  {product.cuttingRules.map((rule) => (
                    <button
                      key={rule.name}
                      onClick={() => setSelectedCut(rule.name)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        selectedCut === rule.name ? 'border-[#0d263a] bg-[#0d263a] text-white' : 'border-[#E2E6EC]'
                      }`}
                    >
                      {rule.name} {rule.extraChargePaise > 0 ? `(+${formatINR(rule.extraChargePaise)})` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <div className="text-xl font-black text-[#0d263a]">{formatINR(priceWithCut * qty)}</div>
              <div className="inline-flex items-center rounded-lg border border-[#E2E6EC]">
                <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-2.5 py-1 text-sm font-bold cursor-pointer">−</button>
                <span className="px-3 text-xs font-bold">{qty}</span>
                <button onClick={() => setQty(Math.min(10, qty + 1))} className="px-2.5 py-1 text-sm font-bold cursor-pointer">+</button>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button onClick={() => addToCart(undefined, qty)} loading={adding} className="flex-1">
                <ShoppingBag className="h-4 w-4" /> Add to Cart
              </Button>
              <Link href={`/product/${product.slug}`} onClick={() => setQuickViewOpen(false)}>
                <Button variant="outline">Full Details</Button>
              </Link>
            </div>

            <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-[#136F3A]">
              <span className="inline-flex items-center gap-1"><Check className="h-3 w-3" /> Fresh-cut on order</span>
              <span className="inline-flex items-center gap-1"><Check className="h-3 w-3" /> Vacuum sealed</span>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
};
