'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { Bike, Building2, CheckCircle2, Gift, Package, Truck } from 'lucide-react';
import { formatINR } from '@elite/constants';
import { Badge, Button, Card } from '@elite/ui';
import { api } from '../services/api';
import type { RootState } from '../store';

export const OrderTrackingPage: React.FC<{ initialOrder?: string }> = ({ initialOrder = '' }) => {
  const [orderNum, setOrderNum] = useState(initialOrder || 'EN1001');
  const [order, setOrder] = useState<{ orderNumber: string; status: string; paymentStatus: string; deliverySlotLabel: string; totalPaise: number; items: Array<{ productName: string; weightLabel: string; quantity: number }>; statusHistory: Array<{ status: string; note?: string; at: string }> } | null>(null);
  const [err, setErr] = useState('');

  async function lookup(e?: React.FormEvent) {
    e?.preventDefault();
    setErr('');
    try {
      const res = await api.get<typeof order>(`/orders/track/${orderNum.trim()}`);
      setOrder(res.data || null);
    } catch (error) {
      setOrder(null);
      setErr(error instanceof Error ? error.message : 'Order not found');
    }
  }

  useEffect(() => {
    if (initialOrder) lookup();
  }, [initialOrder]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      <div className="text-center space-y-2">
        <Truck className="mx-auto h-10 w-10 text-[#D32323]" />
        <h1 className="text-2xl font-extrabold">Live Order Tracking</h1>
        <p className="text-sm text-[#64748B]">Enter your Order ID (e.g. EN1001) to view real-time preparation & delivery status.</p>
      </div>
      <form onSubmit={lookup} className="flex gap-2">
        <input value={orderNum} onChange={(e) => setOrderNum(e.target.value)} placeholder="Order ID e.g. EN1001" className="flex-1 rounded-xl border border-[#E2E6EC] bg-white px-4 py-2.5 text-sm" />
        <Button type="submit">Track Order</Button>
      </form>
      {err && <p className="text-sm text-[#B91C1C]">{err}</p>}
      {order && (
        <Card className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6EC] pb-3">
            <div>
              <div className="text-lg font-extrabold">Order #{order.orderNumber}</div>
              <div className="text-xs text-[#64748B]">Slot: {order.deliverySlotLabel}</div>
            </div>
            <div className="flex gap-2">
              <Badge tone="red">{order.status}</Badge>
              <Badge tone="green">{order.paymentStatus}</Badge>
            </div>
          </div>
          <div className="space-y-2">
            {order.statusHistory.map((h, i) => (
              <div key={i} className="flex items-start gap-2.5 text-sm">
                <CheckCircle2 className="h-4 w-4 text-[#136F3A] mt-0.5 shrink-0" />
                <div>
                  <span className="font-bold">{h.status}</span> — <span className="text-[#64748B]">{h.note}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-[#E2E6EC] pt-3 text-sm font-bold flex justify-between">
            <span>Total ({order.items.length} item types)</span>
            <span>{formatINR(order.totalPaise)}</span>
          </div>
        </Card>
      )}
    </div>
  );
};

export const CustomerAccountPage: React.FC = () => {
  const user = useSelector((s: RootState) => s.app.user);
  const [orders, setOrders] = useState<Array<{ _id: string; orderNumber: string; status: string; totalPaise: number; deliverySlotLabel: string }>>([]);

  useEffect(() => {
    if (user) api.get<typeof orders>('/orders/my').then((r) => setOrders(r.data || [])).catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 text-center">
        <Card className="p-8 space-y-3">
          <Package className="mx-auto h-10 w-10 text-[#D32323]" />
          <h1 className="text-xl font-extrabold">Sign in to Your Customer Dashboard</h1>
          <p className="text-sm text-[#64748B]">Use the Login button in the top header to sign in with Mobile/Email OTP or Firebase Auth and manage orders, addresses, wallet, referrals, and memberships.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Hello, {user.name}</h1>
          <p className="text-sm text-[#64748B]">{user.phone || user.email} · Referral Code: <strong>{user.referralCode || 'ELITE'}</strong></p>
        </div>
        <div className="flex gap-3">
          <Card className="px-4 py-2 text-center"><div className="text-[11px] text-[#64748B]">Wallet Credits</div><div className="font-extrabold text-[#D32323]">{formatINR(user.walletBalancePaise || 0)}</div></Card>
          <Card className="px-4 py-2 text-center"><div className="text-[11px] text-[#64748B]">Loyalty Points</div><div className="font-extrabold">{user.loyaltyPoints || 0} pts</div></Card>
        </div>
      </div>

      <Card className="p-5">
        <h2 className="font-bold text-base mb-4">Your Orders ({orders.length})</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-[#64748B]">You have not placed any orders yet.</p>
        ) : (
          <div className="space-y-3">
            {orders.map((o) => (
              <div key={o._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6EC] p-3 text-sm">
                <div>
                  <div className="font-bold">#{o.orderNumber}</div>
                  <div className="text-xs text-[#64748B]">{o.deliverySlotLabel}</div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone="blue">{o.status}</Badge>
                  <span className="font-bold">{formatINR(o.totalPaise)}</span>
                  <Link href={`/track-order?order=${o.orderNumber}`} className="text-xs font-semibold text-[#D32323] hover:underline">Track →</Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export const RiderJoinUsPage: React.FC = () => {
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', city: 'Hyderabad', pincode: '', address: '', vehicleType: 'BIKE', hasOwnBike: true, vehicleNumber: '', drivingLicenceNumber: '', availability: 'FULL_TIME' });
  const [msg, setMsg] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api.post('/riders/apply', form);
      setMsg(res.message || 'Application submitted!');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Submission failed');
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Card className="p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <Bike className="h-9 w-9 text-[#D32323]" />
          <div>
            <h1 className="text-2xl font-extrabold">Rider Join Us — Delivery Partner Onboarding</h1>
            <p className="text-xs text-[#64748B]">Deliver fresh chilled orders using our installable Rider PWA with weekly payouts & flexible shifts.</p>
          </div>
        </div>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          <input required placeholder="10-digit Mobile" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          <input required maxLength={6} placeholder="6-digit Pincode" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          <input required placeholder="Full Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm sm:col-span-2" />
          <input required placeholder="Vehicle Registration Number" value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          <input required placeholder="Driving Licence Number (KYC)" value={form.drivingLicenceNumber} onChange={(e) => setForm({ ...form, drivingLicenceNumber: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          <Button type="submit" className="sm:col-span-2">Submit Rider Application</Button>
        </form>
        {msg && <p className="text-sm font-medium text-[#136F3A]">{msg}</p>}
      </Card>
    </div>
  );
};

export const BulkOrderPage: React.FC = () => {
  const [form, setForm] = useState({ businessName: '', contactName: '', phone: '', email: '', city: 'Hyderabad', estimatedOrderKg: 25, categories: ['Chicken', 'Mutton'], frequency: 'WEEKLY', notes: '' });
  const [msg, setMsg] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api.post('/customers/bulk-enquiries', form);
      setMsg(res.message || 'Bulk enquiry submitted!');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Submission failed');
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Card className="p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <Building2 className="h-9 w-9 text-[#D32323]" />
          <div>
            <h1 className="text-2xl font-extrabold">Bulk & Restaurant Order Enquiry</h1>
            <p className="text-xs text-[#64748B]">Dedicated cold-chain B2B supply for restaurants, cloud kitchens, caterers & events.</p>
          </div>
        </div>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <input required placeholder="Restaurant / Business Name" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          <input required placeholder="Contact Person" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          <input required placeholder="10-digit Mobile" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          <input type="number" required min={5} placeholder="Est. Quantity (kg)" value={form.estimatedOrderKg} onChange={(e) => setForm({ ...form, estimatedOrderKg: Number(e.target.value) })} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          <textarea placeholder="Specific cuts, delivery schedule & requirements" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} className="rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm sm:col-span-2" />
          <Button type="submit" className="sm:col-span-2">Request B2B Quote</Button>
        </form>
        {msg && <p className="text-sm font-medium text-[#136F3A]">{msg}</p>}
      </Card>
    </div>
  );
};

export const BlogListPage: React.FC = () => {
  const [posts, setPosts] = useState<Array<{ _id: string; title: string; slug: string; category: string; summary: string; featuredImage?: string }>>([]);
  useEffect(() => {
    api.get<typeof posts>('/blogs').then((r) => setPosts(r.data || [])).catch(() => {});
  }, []);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-6">
      <h1 className="text-3xl font-extrabold">Elite Nonveg Blog & Seafood Guides</h1>
      <div className="grid gap-6 md:grid-cols-3">
        {posts.map((p) => (
          <Link key={p._id} href={`/blog/${p.slug}`} className="overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white hover:shadow-md transition">
            {p.featuredImage && <img src={p.featuredImage} alt={p.title} className="h-44 w-full object-cover" />}
            <div className="p-5 space-y-2">
              <Badge tone="red">{p.category}</Badge>
              <h2 className="font-bold text-base">{p.title}</h2>
              <p className="text-xs text-[#64748B]">{p.summary}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export const BlogDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const [post, setPost] = useState<{ title: string; category: string; authorName: string; featuredImage?: string; content: string } | null>(null);
  useEffect(() => {
    if (slug) api.get<typeof post>(`/blogs/${slug}`).then((r) => setPost(r.data || null)).catch(() => {});
  }, [slug]);
  if (!post) return <div className="mx-auto max-w-3xl px-4 py-12 text-sm text-[#64748B]">Loading article...</div>;
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 space-y-5">
      <Badge tone="red">{post.category}</Badge>
      <h1 className="text-3xl font-extrabold">{post.title}</h1>
      <div className="text-xs text-[#64748B]">By {post.authorName}</div>
      {post.featuredImage && <img src={post.featuredImage} alt={post.title} className="w-full h-72 object-cover rounded-2xl" />}
      <Card className="p-6 text-sm leading-relaxed text-[#0d263a] whitespace-pre-line">{post.content}</Card>
    </article>
  );
};

export const MembershipReferralPage: React.FC<{ mode: 'membership' | 'referrals' | 'faq' | 'about' | 'contact' | 'support' | 'wishlist' }> = ({ mode }) => {
  const cms = useSelector((s: RootState) => s.app.cms);
  const [plans, setPlans] = useState<Array<{ _id: string; name: string; pricePaise: number; durationDays: number; benefits: string[] }>>([]);
  const [ticketSub, setTicketSub] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');
  const [ticketRes, setTicketRes] = useState('');

  useEffect(() => {
    if (mode === 'membership') api.get<typeof plans>('/customers/memberships').then((r) => setPlans(r.data || [])).catch(() => {});
  }, [mode]);

  if (mode === 'membership') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 space-y-6">
        <h1 className="text-3xl font-extrabold">Elite Fresh Club Membership</h1>
        <div className="grid gap-5 md:grid-cols-2">
          {plans.map((p) => (
            <Card key={p._id} className="p-6 space-y-4 border-[#D32323]">
              <Badge tone="red">POPULAR</Badge>
              <h2 className="text-xl font-extrabold">{p.name}</h2>
              <div className="text-3xl font-black text-[#D32323]">{formatINR(p.pricePaise)} <span className="text-xs font-normal text-[#64748B]">/ {p.durationDays} days</span></div>
              <ul className="space-y-2 text-sm">
                {p.benefits.map((b) => <li key={b} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#136F3A]" /> {b}</li>)}
              </ul>
              <Link href="/account"><Button className="w-full">Activate Membership</Button></Link>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'faq') {
    const faqs = (cms?.faqs as Array<{ _id: string; question: string; answer: string }> | undefined) || [];
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 space-y-4">
        <h1 className="text-3xl font-extrabold">Frequently Asked Questions</h1>
        {faqs.map((f) => (
          <Card key={f._id} className="p-5">
            <h3 className="font-bold text-sm">{f.question}</h3>
            <p className="mt-1.5 text-sm text-[#64748B]">{f.answer}</p>
          </Card>
        ))}
      </div>
    );
  }

  if (mode === 'support' || mode === 'contact') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <Card className="p-6 space-y-4">
          <h1 className="text-2xl font-extrabold">{mode === 'support' ? 'Customer Support & Tickets' : 'Contact Elite Nonveg'}</h1>
          <p className="text-sm text-[#64748B]">Have an order, quality, or delivery question? Raise a support ticket and our operations team will respond promptly.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await api.post('/customers/tickets', { subject: ticketSub, message: ticketMsg });
              setTicketRes(`Ticket created! ${res.message || ''}`);
              setTicketSub('');
              setTicketMsg('');
            }}
            className="space-y-3"
          >
            <input required placeholder="Subject" value={ticketSub} onChange={(e) => setTicketSub(e.target.value)} className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
            <textarea required rows={3} placeholder="Describe your issue or enquiry" value={ticketMsg} onChange={(e) => setTicketMsg(e.target.value)} className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
            <Button type="submit">Submit Support Ticket</Button>
          </form>
          {ticketRes && <p className="text-sm font-medium text-[#136F3A]">{ticketRes}</p>}
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Card className="p-8 space-y-4">
        <Gift className="h-9 w-9 text-[#D32323]" />
        <h1 className="text-2xl font-extrabold capitalize">{mode.replace('-', ' ')}</h1>
        <p className="text-sm text-[#64748B] leading-relaxed">
          {mode === 'referrals'
            ? 'Share your unique referral code from your Customer Dashboard and earn ₹100 promotional wallet credit when your friend completes their first fresh order.'
            : mode === 'wishlist'
            ? 'Sign in to view and manage your saved fresh cuts and coastal seafood favorites.'
            : 'Elite Nonveg delivers farm-fresh chicken, tender goat mutton, coastal seafood, ready-to-cook marinades, cooked biryani, and Andhra pickles cut fresh on order and chilled at 0–4°C.'}
        </p>
        <Link href="/products"><Button>Explore Fresh Catalog</Button></Link>
      </Card>
    </div>
  );
};

export const DynamicCmsPage: React.FC<{ slug: string }> = ({ slug }) => {
  const [page, setPage] = useState<{ title: string; content: string } | null>(null);
  useEffect(() => {
    if (slug) api.get<typeof page>(`/cms/pages/${slug}`).then((r) => setPage(r.data || null)).catch(() => setPage(null));
  }, [slug]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Card className="p-8 space-y-4">
        <h1 className="text-2xl font-extrabold">{page?.title || slug.replace(/-/g, ' ')}</h1>
        <p className="text-sm leading-relaxed text-[#0d263a] whitespace-pre-line">{page?.content || 'Loading policy content from CMS...'}</p>
      </Card>
    </div>
  );
};
