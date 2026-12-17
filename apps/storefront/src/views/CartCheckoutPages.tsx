'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { CheckCircle2, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import { formatINR } from '@elite/constants';
import { Badge, Button, Card, EmptyState } from '@elite/ui';
import { api } from '../services/api';
import { setCart, showToast, type HydratedCartState, type RootState } from '../store';

export const CartPage: React.FC = () => {
  const dispatch = useDispatch();
  const cart = useSelector((s: RootState) => s.app.cart);
  const [couponInput, setCouponInput] = useState(cart.couponCode || '');
  const [couponMsg, setCouponMsg] = useState('');

  async function updateQty(item: HydratedCartState['items'][number], nextQty: number) {
    const res = await api.patch<HydratedCartState>('/cart/items', {
      productId: item.productId,
      variantSku: item.variantSku,
      cuttingStyleId: item.cuttingStyleId,
      quantity: nextQty,
    });
    if (res.data) dispatch(setCart(res.data));
  }

  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    setCouponMsg('');
    try {
      const res = await api.post<HydratedCartState>('/cart/coupon', { code: couponInput });
      if (res.data) dispatch(setCart(res.data));
      setCouponMsg(res.message || 'Coupon applied');
    } catch (err) {
      setCouponMsg(err instanceof Error ? err.message : 'Invalid coupon');
    }
  }

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14">
        <EmptyState
          title="Your Fresh Cart is Empty"
          description="Explore fresh-cut chicken, tender goat mutton, coastal fish, prawns, and homemade Andhra pickles."
          action={<Link href="/products"><Button>Browse Products</Button></Link>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-[#0d263a] mb-6">Shopping Cart ({cart.itemCount} items)</h1>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {cart.items.map((item) => (
            <Card key={`${item.variantSku}-${item.cuttingStyleId || ''}`} className="p-4 flex gap-4 items-center">
              <img src={item.imageUrl} alt={item.productName} className="h-20 w-20 rounded-xl object-cover shrink-0" />
              <div className="flex-1 min-w-0">
                <Link href={`/product/${item.slug}`} className="font-bold text-sm text-[#0d263a] hover:text-[#D32323]">{item.productName}</Link>
                <div className="text-xs text-[#64748B] mt-0.5">
                  {item.weightLabel} {item.cuttingStyleName ? `· ${item.cuttingStyleName}` : ''}
                  {item.cuttingChargePaise > 0 ? ` (+${formatINR(item.cuttingChargePaise)}/pack)` : ''}
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <div className="inline-flex items-center rounded-lg border border-[#E2E6EC]">
                    <button onClick={() => updateQty(item, item.quantity - 1)} className="px-2.5 py-1 text-sm font-bold cursor-pointer">−</button>
                    <span className="px-3 text-xs font-bold">{item.quantity}</span>
                    <button onClick={() => updateQty(item, item.quantity + 1)} className="px-2.5 py-1 text-sm font-bold cursor-pointer">+</button>
                  </div>
                  <button onClick={() => updateQty(item, 0)} className="text-xs text-[#64748B] hover:text-[#D32323] inline-flex items-center gap-1 cursor-pointer">
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
              <div className="text-right font-extrabold text-sm">{formatINR(item.lineTotalPaise)}</div>
            </Card>
          ))}
        </div>

        <Card className="p-5 h-fit space-y-4">
          <h2 className="text-base font-bold text-[#0d263a]">Order Summary</h2>
          <form onSubmit={applyCoupon} className="flex gap-2">
            <input value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="Coupon (e.g. ELITE50)" className="flex-1 rounded-lg border border-[#E2E6EC] px-3 py-1.5 text-xs uppercase" />
            <Button size="sm" variant="secondary" type="submit">Apply</Button>
          </form>
          {couponMsg && <p className="text-xs font-medium text-[#D32323]">{couponMsg}</p>}

          <div className="space-y-2 border-t border-[#E2E6EC] pt-3 text-sm">
            <div className="flex justify-between text-[#64748B]"><span>Items Subtotal</span><span>{formatINR(cart.subtotalPaise)}</span></div>
            {cart.cuttingTotalPaise > 0 && <div className="flex justify-between text-[#64748B]"><span>Cutting Charges</span><span>{formatINR(cart.cuttingTotalPaise)}</span></div>}
            <div className="flex justify-between text-[#64748B]"><span>Chilled Delivery</span><span>{cart.deliveryFeePaise === 0 ? 'FREE' : formatINR(cart.deliveryFeePaise)}</span></div>
            {cart.discountPaise > 0 && <div className="flex justify-between text-[#136F3A] font-medium"><span>Coupon Discount</span><span>−{formatINR(cart.discountPaise)}</span></div>}
            <div className="flex justify-between border-t border-[#E2E6EC] pt-2 text-base font-extrabold text-[#0d263a]">
              <span>Total Payable</span><span>{formatINR(cart.totalPaise)}</span>
            </div>
          </div>

          <Link href="/checkout" className="block"><Button size="lg" className="w-full">Proceed to Checkout →</Button></Link>
        </Card>
      </div>
    </div>
  );
};

export const CheckoutPage: React.FC = () => {
  const router = useRouter();
  const dispatch = useDispatch();
  const { cart, user, pincode } = useSelector((s: RootState) => s.app);
  const [slots, setSlots] = useState<Array<{ _id: string; label: string }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    customerName: user?.name || '',
    customerPhone: user?.phone || '',
    customerEmail: user?.email || '',
    line1: '',
    landmark: '',
    city: 'Hyderabad',
    pincode: pincode || '500081',
    deliveryDate: new Date().toISOString().slice(0, 10),
    deliverySlotId: '',
    paymentMethod: 'COD' as 'COD' | 'RAZORPAY' | 'UPI',
    notes: '',
  });

  useEffect(() => {
    api.get<Array<{ _id: string; label: string }>>('/delivery/slots').then((r) => {
      const list = r.data || [];
      setSlots(list);
      if (list[0]) setForm((f) => ({ ...f, deliverySlotId: f.deliverySlotId || list[0]._id }));
    }).catch(() => {});
  }, []);

  function trackCheckoutStep(step: string) {
    if (form.customerPhone.length >= 10) {
      api
        .post('/checkout/session', {
          customerName: form.customerName,
          customerPhone: form.customerPhone,
          customerEmail: form.customerEmail,
          pincode: form.pincode,
          preferredDate: form.deliveryDate,
          preferredSlotId: form.deliverySlotId,
          lastStep: step,
        })
        .catch(() => {});
    }
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const idempotencyKey = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await api.post<{ order: { orderNumber: string; totalPaise: number; paymentMethod: string } }>('/checkout/place-order', {
        customerName: form.customerName,
        customerPhone: form.customerPhone,
        customerEmail: form.customerEmail,
        address: {
          label: 'Home',
          recipientName: form.customerName,
          phone: form.customerPhone,
          line1: form.line1,
          landmark: form.landmark,
          city: form.city,
          state: 'Telangana',
          pincode: form.pincode,
        },
        deliveryDate: form.deliveryDate,
        deliverySlotId: form.deliverySlotId,
        paymentMethod: form.paymentMethod,
        couponCode: cart.couponCode,
        notes: form.notes,
        idempotencyKey,
      });

      const freshCart = await api.get<HydratedCartState>('/cart');
      if (freshCart.data) dispatch(setCart(freshCart.data));
      dispatch(showToast(`Order ${res.data?.order.orderNumber} confirmed!`));
      setTimeout(() => dispatch(showToast(null)), 3000);
      router.push(`/payment-result/success?order=${res.data?.order.orderNumber}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-[#0d263a] mb-6">One-Page Secure Checkout</h1>
      <form onSubmit={placeOrder} className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5 space-y-4">
            <h2 className="font-bold text-base">1. Customer Details</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required placeholder="Full Name" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
              <input required placeholder="10-digit Mobile Number" value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} onBlur={() => trackCheckoutStep('CONTACT')} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
              <input type="email" placeholder="Email (optional for invoice)" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm sm:col-span-2" />
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="font-bold text-base">2. Delivery Address & Slot</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required placeholder="House / Flat / Street Address" value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm sm:col-span-2" />
              <input placeholder="Landmark" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
              <input required maxLength={6} placeholder="Pincode (e.g. 500081)" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} onBlur={() => trackCheckoutStep('ADDRESS')} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
              <input type="date" required value={form.deliveryDate} onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
              <select required value={form.deliverySlotId} onChange={(e) => setForm({ ...form, deliverySlotId: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm">
                {slots.map((s) => <option key={s._id} value={s._id}>{s.label}</option>)}
              </select>
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="font-bold text-base">3. Payment Method</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { id: 'COD', label: 'Cash on Delivery', sub: 'Pay on doorstep' },
                { id: 'UPI', label: 'UPI (Razorpay)', sub: 'GPay / PhonePe / Paytm' },
                { id: 'RAZORPAY', label: 'Cards / NetBanking', sub: 'Secured by Razorpay' },
              ].map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setForm({ ...form, paymentMethod: m.id as 'COD' | 'RAZORPAY' | 'UPI' })}
                  className={`rounded-xl border p-3 text-left cursor-pointer ${form.paymentMethod === m.id ? 'border-[#D32323] bg-[#FFF1F1]' : 'border-[#E2E6EC]'}`}
                >
                  <div className="text-sm font-bold">{m.label}</div>
                  <div className="text-[11px] text-[#64748B]">{m.sub}</div>
                </button>
              ))}
            </div>
            <textarea placeholder="Cutting or delivery instructions (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          </Card>
        </div>

        <Card className="p-5 h-fit space-y-4">
          <h2 className="font-bold text-base">Order Summary</h2>
          <div className="space-y-2 text-xs">
            {cart.items.map((i) => (
              <div key={`${i.variantSku}-${i.cuttingStyleId || ''}`} className="flex justify-between">
                <span>{i.productName} ({i.weightLabel}) × {i.quantity}</span>
                <span className="font-semibold">{formatINR(i.lineTotalPaise)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-[#E2E6EC] pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-[#64748B]"><span>Subtotal</span><span>{formatINR(cart.subtotalPaise + cart.cuttingTotalPaise)}</span></div>
            <div className="flex justify-between text-[#64748B]"><span>Delivery</span><span>{cart.deliveryFeePaise === 0 ? 'FREE' : formatINR(cart.deliveryFeePaise)}</span></div>
            {cart.discountPaise > 0 && <div className="flex justify-between text-[#136F3A]"><span>Discount</span><span>−{formatINR(cart.discountPaise)}</span></div>}
            <div className="flex justify-between border-t border-[#E2E6EC] pt-2 text-base font-extrabold">
              <span>Payable Amount</span><span>{formatINR(cart.totalPaise)}</span>
            </div>
          </div>
          {error && <div className="rounded-lg bg-[#FFEAEA] p-3 text-xs font-medium text-[#B91C1C]">{error}</div>}
          <Button type="submit" size="lg" loading={submitting} className="w-full">
            <ShieldCheck className="h-4 w-4" /> Confirm & Place Order
          </Button>
          <p className="text-[11px] text-center text-[#64748B]">All prices, inventory, pincode & slot availability are verified live on our server.</p>
        </Card>
      </form>
    </div>
  );
};

export const PaymentResultPage: React.FC<{ status: string; orderNumber?: string }> = ({ status, orderNumber = '' }) => {
  const ok = status === 'success';
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <Card className="p-8 space-y-4">
        {ok ? <CheckCircle2 className="mx-auto h-14 w-14 text-[#136F3A]" /> : <XCircle className="mx-auto h-14 w-14 text-[#B91C1C]" />}
        <h1 className="text-2xl font-extrabold">{ok ? 'Order Confirmed!' : 'Payment Failed'}</h1>
        {orderNumber && <Badge tone={ok ? 'green' : 'red'}>Order #{orderNumber}</Badge>}
        <p className="text-sm text-[#64748B]">
          {ok
            ? 'Our operations team has received your order for fresh cutting and chilled packaging. You can track live status anytime.'
            : 'Your payment could not be verified. No duplicate charge has been processed.'}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          {orderNumber && <Link href={`/track-order?order=${orderNumber}`}><Button>Track Order</Button></Link>}
          <Link href="/products"><Button variant="outline">Continue Shopping</Button></Link>
        </div>
      </Card>
    </div>
  );
};
