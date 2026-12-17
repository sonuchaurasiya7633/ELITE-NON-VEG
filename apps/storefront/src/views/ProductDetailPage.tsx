'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { Check, Clock, Heart, ShieldCheck, ShoppingBag, Star } from 'lucide-react';
import { formatINR } from '@elite/constants';
import { Badge, Button, Card, Skeleton } from '@elite/ui';
import { ProductCard, type StorefrontProduct } from '../components/ProductCard';
import { api } from '../services/api';
import { setCart, showToast, type HydratedCartState, type RootState } from '../store';

type DetailedProduct = StorefrontProduct & {
  description?: string;
  highlights?: string[];
  deliverySettings?: { prepMinutes?: number; packagingInstructions?: string };
};

export const ProductDetailPage: React.FC<{ slug: string; initialProduct?: DetailedProduct | null; initialRelated?: StorefrontProduct[] }> = ({
  slug,
  initialProduct,
  initialRelated,
}) => {
  const router = useRouter();
  const dispatch = useDispatch();
  const zoneLabel = useSelector((s: RootState) => s.app.zoneLabel);

  const [product, setProduct] = useState<DetailedProduct | null>(initialProduct || null);
  const [related, setRelated] = useState<StorefrontProduct[]>(initialRelated || []);
  const [reviews, setReviews] = useState<Array<{ _id: string; customerName: string; rating: number; comment: string; isVerifiedPurchase: boolean }>>([]);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedCut, setSelectedCut] = useState(initialProduct?.cuttingRules?.[0]?.name || '');
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!slug) return;
    api.get<{ product: DetailedProduct; related: StorefrontProduct[] }>(`/products/${slug}`).then((res) => {
      if (res.data?.product) {
        setProduct(res.data.product);
        setSelectedVariantIdx(0);
        setSelectedCut(res.data.product.cuttingRules?.[0]?.name || '');
        setRelated(res.data.related || []);
        api.get<typeof reviews>(`/customers/reviews?productId=${res.data.product._id}&publicOnly=true`).then((r) => setReviews(r.data || []));
      }
    }).catch(() => {});
  }, [slug]);

  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 grid gap-8 md:grid-cols-2">
        <Skeleton className="h-96" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const variant = product.variants[selectedVariantIdx] || product.variants[0];
  const cutRule = product.cuttingRules?.find((r) => r.name === selectedCut);
  const unitPrice = (variant.discountPricePaise ?? variant.sellingPricePaise) + (cutRule?.extraChargePaise || 0);
  const totalPaise = unitPrice * qty;

  async function addToCart(goCheckout = false) {
    setAdding(true);
    try {
      const res = await api.post<HydratedCartState>('/cart/items', {
        productId: product!._id,
        variantSku: variant.sku,
        cuttingStyleId: cutRule?.name || undefined,
        quantity: qty,
      });
      if (res.data) dispatch(setCart(res.data));
      if (goCheckout) {
        router.push('/checkout');
      } else {
        dispatch(showToast(`Added ${product!.name} (${variant.label}) to cart`));
        setTimeout(() => dispatch(showToast(null)), 2500);
      }
    } catch (err) {
      dispatch(showToast(err instanceof Error ? err.message : 'Unable to add to cart'));
      setTimeout(() => dispatch(showToast(null)), 3000);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-12">
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="group overflow-hidden rounded-3xl border border-[#E2E6EC] bg-white">
          <img
            src={product.primaryImage?.url}
            alt={product.primaryImage?.alt || product.name}
            className="h-[420px] w-full object-cover transition-all duration-500 ease-out group-hover:scale-110 group-hover:brightness-105 cursor-zoom-in"
          />
        </div>

        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {product.isFishPrebookEligible && <Badge tone="blue">Fish Pre-Booking Eligible</Badge>}
            {product.isFreshCatch && <Badge tone="green">Daily Fresh Catch</Badge>}
            <Badge tone="slate">SKU: {variant.sku}</Badge>
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0d263a]">{product.name}</h1>
            <p className="mt-2 text-sm text-[#64748B]">{product.description || product.shortDescription}</p>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-black text-[#0d263a]">{formatINR(totalPaise)}</span>
            {variant.mrpPaise > variant.sellingPricePaise && (
              <span className="text-base text-[#64748B] line-through">{formatINR(variant.mrpPaise * qty)}</span>
            )}
            {cutRule && cutRule.extraChargePaise > 0 && (
              <span className="text-xs font-medium text-[#D32323]">(includes +{formatINR(cutRule.extraChargePaise)}/pack {cutRule.name} charge)</span>
            )}
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">Select Weight / Pack</div>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((v, idx) => (
                <button
                  key={v.sku}
                  onClick={() => setSelectedVariantIdx(idx)}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                    idx === selectedVariantIdx ? 'border-[#D32323] bg-[#FFF1F1] text-[#D32323]' : 'border-[#E2E6EC] bg-white hover:border-[#0d263a]'
                  }`}
                >
                  {v.label} · {formatINR(v.sellingPricePaise)}
                </button>
              ))}
            </div>
          </div>

          {product.cuttingRules && product.cuttingRules.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">Select Cutting Style</div>
              <div className="flex flex-wrap gap-2">
                {product.cuttingRules.map((rule) => (
                  <button
                    key={rule.name}
                    onClick={() => setSelectedCut(rule.name)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                      selectedCut === rule.name ? 'border-[#0d263a] bg-[#0d263a] text-white' : 'border-[#E2E6EC] bg-white hover:border-[#0d263a]'
                    }`}
                  >
                    {rule.name} {rule.extraChargePaise > 0 ? `(+${formatINR(rule.extraChargePaise)})` : '(Free)'}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center rounded-xl border border-[#E2E6EC] bg-white">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-3.5 py-2 text-lg font-bold cursor-pointer">−</button>
              <span className="px-4 text-sm font-bold">{qty}</span>
              <button onClick={() => setQty(Math.min(10, qty + 1))} className="px-3.5 py-2 text-lg font-bold cursor-pointer">+</button>
            </div>
            <Button size="lg" onClick={() => addToCart(false)} loading={adding} className="flex-1">
              <ShoppingBag className="h-4 w-4" /> Add to Cart
            </Button>
            <Button size="lg" variant="secondary" onClick={() => addToCart(true)} loading={adding}>
              Buy Now
            </Button>
            <Button
              size="lg"
              variant="outline"
              aria-label="Add to wishlist"
              onClick={() => api.post(`/auth/wishlist/${product._id}`).then(() => dispatch(showToast('Updated wishlist'))).catch(() => dispatch(showToast('Please login to save wishlist')))}
            >
              <Heart className="h-4 w-4" />
            </Button>
          </div>

          <Card className="p-4 space-y-2 text-xs text-[#64748B]">
            <div className="flex items-center gap-2 text-[#0d263a] font-semibold">
              <Clock className="h-4 w-4 text-[#D32323]" /> Delivering to {zoneLabel} · Prep time ~{product.deliverySettings?.prepMinutes || 20} mins
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#136F3A]" /> {product.deliverySettings?.packagingInstructions || 'Vacuum sealed food-grade cold pack (0–4°C)'}
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              {(product.highlights || []).map((h) => (
                <span key={h} className="inline-flex items-center gap-1 text-[#0d263a]"><Check className="h-3.5 w-3.5 text-[#136F3A]" /> {h}</span>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-[#0d263a]">Customer Reviews ({reviews.length})</h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-[#64748B]">No approved reviews yet for this product.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <Card key={r._id} className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{r.customerName}</span>
                  <div className="flex items-center gap-1">
                    {r.isVerifiedPurchase && <Badge tone="green">Verified Purchase</Badge>}
                    <span className="inline-flex items-center gap-0.5 text-xs font-bold"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {r.rating}</span>
                  </div>
                </div>
                <p className="text-sm text-[#0d263a]">{r.comment}</p>
              </Card>
            ))}
          </div>
        )}
      </section>

      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-[#0d263a]">Frequently Bought Together</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
};
