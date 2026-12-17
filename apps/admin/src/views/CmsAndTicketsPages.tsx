'use client';

import React, { useEffect, useState } from 'react';
import { Badge, Button, Card } from '@elite/ui';
import { adminApi } from '../services/api';

interface TicketMessage {
  senderRole: string;
  senderName: string;
  body: string;
  isInternal?: boolean;
  at?: string;
}

interface SupportTicket {
  _id: string;
  ticketNumber: string;
  customerName: string;
  customerPhone: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  messages: TicketMessage[];
  createdAt: string;
}

export const AdminSupportTicketsPage: React.FC = () => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [nextStatus, setNextStatus] = useState('IN_PROGRESS');
  const [msg, setMsg] = useState('');

  async function load() {
    const q = statusFilter === 'ALL' ? '' : `?status=${statusFilter}`;
    const res = await adminApi.get<SupportTicket[]>(`/customers/tickets${q}`);
    const list = res.data || [];
    setTickets(list);
    if (list.length > 0 && !selectedId) {
      setSelectedId(list[0]._id);
      setNextStatus(list[0].status);
    }
  }

  useEffect(() => {
    load();
  }, [statusFilter]);

  const active = tickets.find((t) => t._id === selectedId) || tickets[0] || null;

  async function submitReply(e: React.FormEvent) {
    e.preventDefault();
    if (!active) return;
    try {
      const res = await adminApi.patch<SupportTicket>(`/customers/tickets/${active._id}`, {
        status: nextStatus,
        reply: reply.trim() || undefined,
      });
      setReply('');
      setMsg(`Ticket ${active.ticketNumber} updated (${nextStatus})`);
      if (res.data) {
        setTickets((prev) => prev.map((t) => (t._id === active._id ? res.data! : t)));
      } else {
        await load();
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Update failed');
    }
  }

  const openCount = tickets.filter((t) => t.status === 'OPEN').length;
  const progressCount = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
  const resolvedCount = tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Customer Support Tickets</h1>
          <p className="text-xs text-[#64748B]">Live 2-way support desk synced with Customer Storefront (/support)</p>
        </div>
        <div className="flex items-center gap-2">
          {msg && <Badge tone="green">{msg}</Badge>}
          <Button size="sm" variant="outline" onClick={load}>Refresh</Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 max-w-xl">
        <Card className="p-3.5 text-center">
          <div className="text-[11px] text-[#64748B]">Open</div>
          <div className="text-xl font-black text-[#D32323]">{openCount}</div>
        </Card>
        <Card className="p-3.5 text-center">
          <div className="text-[11px] text-[#64748B]">In Progress</div>
          <div className="text-xl font-black text-sky-600">{progressCount}</div>
        </Card>
        <Card className="p-3.5 text-center">
          <div className="text-[11px] text-[#64748B]">Resolved</div>
          <div className="text-xl font-black text-[#136F3A]">{resolvedCount}</div>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2">
        {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
              statusFilter === st ? 'bg-[#0F2B40] text-white' : 'bg-white border border-[#E2E6EC] text-[#0F2B40]'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      {tickets.length === 0 ? (
        <Card className="p-10 text-center text-sm text-[#64748B]">
          No support tickets in this filter right now. Customers can create tickets from Storefront → Support Tickets.
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-2.5 max-h-[600px] overflow-y-auto">
            {tickets.map((t) => (
              <button
                key={t._id}
                onClick={() => {
                  setSelectedId(t._id);
                  setNextStatus(t.status);
                }}
                className={`w-full rounded-xl border p-3.5 text-left transition cursor-pointer ${
                  active?._id === t._id ? 'border-[#D32323] bg-[#FFF1F1]/70' : 'border-[#E2E6EC] bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold">{t.ticketNumber}</span>
                  <div className="flex gap-1">
                    <Badge tone={t.priority === 'URGENT' || t.priority === 'HIGH' ? 'red' : 'slate'}>{t.priority}</Badge>
                    <Badge tone={t.status === 'RESOLVED' ? 'green' : t.status === 'OPEN' ? 'amber' : 'blue'}>{t.status}</Badge>
                  </div>
                </div>
                <div className="font-bold text-sm mt-1 line-clamp-1">{t.subject}</div>
                <div className="text-xs text-[#64748B] mt-0.5">
                  {t.customerName} · {t.customerPhone} · {t.category}
                </div>
              </button>
            ))}
          </div>

          {active && (
            <Card className="lg:col-span-7 p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E2E6EC] pb-3">
                  <div>
                    <div className="font-mono text-xs font-bold text-[#D32323]">{active.ticketNumber} · {active.category}</div>
                    <h2 className="text-base font-extrabold">{active.subject}</h2>
                    <div className="text-xs text-[#64748B]">{active.customerName} ({active.customerPhone})</div>
                  </div>
                  <Badge tone={active.status === 'RESOLVED' ? 'green' : 'amber'}>{active.status}</Badge>
                </div>

                <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                  {(active.messages || []).map((m, i) => (
                    <div key={i} className={`rounded-xl p-3 text-xs ${m.senderRole === 'STAFF' ? 'bg-[#0F2B40] text-white ml-8' : 'bg-[#F6F7F9] border border-[#E2E6EC] mr-8'}`}>
                      <div className={`text-[10px] font-bold mb-1 ${m.senderRole === 'STAFF' ? 'text-amber-300' : 'text-[#D32323]'}`}>
                        {m.senderName} ({m.senderRole})
                      </div>
                      <div>{m.body}</div>
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={submitReply} className="space-y-3 border-t border-[#E2E6EC] pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs font-bold text-[#64748B]">Update Status:</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="rounded-lg border border-[#E2E6EC] px-3 py-1.5 text-xs font-bold"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="WAITING_CUSTOMER">WAITING_CUSTOMER</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write customer-visible reply..."
                  className="w-full rounded-xl border border-[#E2E6EC] p-3 text-xs outline-none focus:border-[#D32323]"
                />
                <Button type="submit" className="w-full">Send Reply &amp; Update Ticket</Button>
              </form>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};

interface CmsBanner {
  _id: string;
  title: string;
  subtitle: string;
  badge?: string;
  desktopImageUrl: string;
  ctaPrimaryLabel?: string;
  ctaPrimaryUrl?: string;
  isActive: boolean;
}

interface CmsSection {
  _id: string;
  key: string;
  sectionType: string;
  title: string;
  subtitle: string;
  backgroundColor?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  isVisible: boolean;
  displayOrder: number;
}

interface CmsFaq {
  _id: string;
  question: string;
  answer: string;
  category?: string;
  isPublished: boolean;
}

export const AdminCmsManagerPage: React.FC = () => {
  const [tab, setTab] = useState<'BANNERS' | 'SECTIONS' | 'FAQS'>('BANNERS');
  const [banners, setBanners] = useState<CmsBanner[]>([]);
  const [sections, setSections] = useState<CmsSection[]>([]);
  const [faqs, setFaqs] = useState<CmsFaq[]>([]);
  const [msg, setMsg] = useState('');

  // New Banner form
  const [bTitle, setBTitle] = useState('');
  const [bSub, setBSub] = useState('');
  const [bBadge, setBBadge] = useState('Fresh Offer');
  const [bImg, setBImg] = useState('/images/chicken-curry-cut.jpg');
  const [bUrl, setBUrl] = useState('/shop');

  // New Custom Section form
  const [sTitle, setSTitle] = useState('');
  const [sSub, setSSub] = useState('');
  const [sCta, setSCta] = useState('Shop Now');
  const [sUrl, setSUrl] = useState('/shop');
  const [sBg, setSBg] = useState('#FFF1F1');

  // New FAQ form
  const [fQ, setFQ] = useState('');
  const [fA, setFA] = useState('');

  async function load() {
    const [bRes, sRes, fRes] = await Promise.all([
      adminApi.get<CmsBanner[]>('/cms/banners').catch(() => ({ data: [] })),
      adminApi.get<CmsSection[]>('/cms/sections').catch(() => ({ data: [] })),
      adminApi.get<CmsFaq[]>('/cms/faqs').catch(() => ({ data: [] })),
    ]);
    setBanners(bRes.data || []);
    setSections(sRes.data || []);
    setFaqs(fRes.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function addBanner(e: React.FormEvent) {
    e.preventDefault();
    if (!bTitle.trim()) return;
    await adminApi.post('/cms/banners', {
      title: bTitle.trim(),
      subtitle: bSub.trim(),
      badge: bBadge.trim(),
      desktopImageUrl: bImg.trim() || '/images/chicken-curry-cut.jpg',
      ctaPrimaryLabel: 'Shop Now',
      ctaPrimaryUrl: bUrl.trim() || '/shop',
      isActive: true,
      displayOrder: banners.length + 1,
    });
    setBTitle('');
    setBSub('');
    setMsg('Banner published live to Storefront!');
    load();
  }

  async function addSection(e: React.FormEvent) {
    e.preventDefault();
    if (!sTitle.trim()) return;
    await adminApi.post('/cms/sections', {
      title: sTitle.trim(),
      subtitle: sSub.trim(),
      sectionType: 'CUSTOM',
      backgroundColor: sBg,
      ctaLabel: sCta.trim(),
      ctaUrl: sUrl.trim() || '/shop',
      isVisible: true,
      status: 'PUBLISHED',
      displayOrder: sections.length + 1,
    });
    setSTitle('');
    setSSub('');
    setMsg('Homepage CMS section published live!');
    load();
  }

  async function addFaq(e: React.FormEvent) {
    e.preventDefault();
    if (!fQ.trim() || !fA.trim()) return;
    await adminApi.post('/cms/faqs', { question: fQ.trim(), answer: fA.trim(), isPublished: true });
    setFQ('');
    setFA('');
    setMsg('FAQ added to CMS!');
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Storefront CMS &amp; Homepage Builder</h1>
          <p className="text-xs text-[#64748B]">Publish banners, custom homepage strips, and FAQs live to Customer Storefront without code deploy</p>
        </div>
        {msg && <Badge tone="green">{msg}</Badge>}
      </div>

      <div className="flex flex-wrap gap-2">
        {(['BANNERS', 'SECTIONS', 'FAQS'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
              tab === t ? 'bg-[#D32323] text-white' : 'bg-white border border-[#E2E6EC] text-[#0F2B40]'
            }`}
          >
            {t === 'BANNERS' ? `Campaign Banners (${banners.length})` : t === 'SECTIONS' ? `Homepage Sections (${sections.length})` : `FAQs (${faqs.length})`}
          </button>
        ))}
      </div>

      {tab === 'BANNERS' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 p-5 space-y-3 h-fit">
            <h2 className="font-bold text-sm">+ Publish New Storefront Banner</h2>
            <form onSubmit={addBanner} className="space-y-3 text-xs">
              <input required value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="Banner Headline *" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
              <input value={bSub} onChange={(e) => setBSub(e.target.value)} placeholder="Short Subtitle / Offer Detail" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
              <div className="grid grid-cols-2 gap-2">
                <input value={bBadge} onChange={(e) => setBBadge(e.target.value)} placeholder="Badge (e.g. 20% OFF)" className="rounded-lg border border-[#E2E6EC] px-3 py-2" />
                <input value={bUrl} onChange={(e) => setBUrl(e.target.value)} placeholder="Link (e.g. /shop/seafood)" className="rounded-lg border border-[#E2E6EC] px-3 py-2" />
              </div>
              <input value={bImg} onChange={(e) => setBImg(e.target.value)} placeholder="Image URL (/images/... or https://...)" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
              <div className="flex flex-wrap gap-1.5">
                {['/images/chicken-curry-cut.jpg', '/images/mutton-biryani-cut.jpg', '/images/seer-fish-vanjaram.jpg', '/images/tiger-prawns.jpg'].map((preset) => (
                  <button type="button" key={preset} onClick={() => setBImg(preset)} className="px-2 py-1 rounded bg-[#F6F7F9] border border-[#E2E6EC] text-[10px] hover:border-[#D32323] cursor-pointer">
                    {preset.split('/').pop()}
                  </button>
                ))}
              </div>
              <Button type="submit" className="w-full">Publish Banner Live</Button>
            </form>
          </Card>

          <div className="lg:col-span-7 space-y-3">
            {banners.map((b) => (
              <Card key={b._id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={b.desktopImageUrl} alt={b.title} className="h-14 w-20 rounded-lg object-cover bg-slate-100 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{b.title}</div>
                    <div className="text-[#64748B] truncate">{b.subtitle}</div>
                    <div className="mt-1 flex gap-1.5">
                      <Badge tone={b.isActive ? 'green' : 'slate'}>{b.isActive ? 'LIVE' : 'HIDDEN'}</Badge>
                      {b.badge && <Badge tone="red">{b.badge}</Badge>}
                    </div>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => adminApi.patch(`/cms/banners/${b._id}`, { isActive: !b.isActive }).then(load)}>
                    {b.isActive ? 'Hide' : 'Show'}
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => adminApi.delete(`/cms/banners/${b._id}`).then(load)}>
                    Delete
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'SECTIONS' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 p-5 space-y-3 h-fit">
            <h2 className="font-bold text-sm">+ Add Live Homepage Promo Section</h2>
            <form onSubmit={addSection} className="space-y-3 text-xs">
              <input required value={sTitle} onChange={(e) => setSTitle(e.target.value)} placeholder="Section Heading *" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
              <input value={sSub} onChange={(e) => setSSub(e.target.value)} placeholder="Description / Announcement text" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
              <div className="grid grid-cols-2 gap-2">
                <input value={sCta} onChange={(e) => setSCta(e.target.value)} placeholder="Button Label" className="rounded-lg border border-[#E2E6EC] px-3 py-2" />
                <input value={sUrl} onChange={(e) => setSUrl(e.target.value)} placeholder="Target URL" className="rounded-lg border border-[#E2E6EC] px-3 py-2" />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">Background:</span>
                <input type="color" value={sBg} onChange={(e) => setSBg(e.target.value)} className="h-8 w-12 rounded cursor-pointer" />
                <span className="font-mono text-[11px]">{sBg}</span>
              </div>
              <Button type="submit" className="w-full">Publish Section Live</Button>
            </form>
          </Card>

          <div className="lg:col-span-7 space-y-2.5">
            {sections.map((s) => (
              <Card key={s._id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-sm">{s.title} <Badge tone="slate">{s.sectionType}</Badge></div>
                  <div className="text-[#64748B]">{s.subtitle || s.key}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={s.isVisible ? 'green' : 'slate'}>{s.isVisible ? 'VISIBLE' : 'HIDDEN'}</Badge>
                  <Button size="sm" variant="outline" onClick={() => adminApi.put(`/cms/sections/${s._id}`, { isVisible: !s.isVisible }).then(load)}>
                    {s.isVisible ? 'Hide' : 'Publish'}
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => adminApi.delete(`/cms/sections/${s._id}`).then(load)}>
                    Delete
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'FAQS' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 p-5 space-y-3 h-fit">
            <h2 className="font-bold text-sm">+ Add FAQ</h2>
            <form onSubmit={addFaq} className="space-y-3 text-xs">
              <input required value={fQ} onChange={(e) => setFQ(e.target.value)} placeholder="Question *" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
              <textarea required rows={3} value={fA} onChange={(e) => setFA(e.target.value)} placeholder="Answer *" className="w-full rounded-lg border border-[#E2E6EC] p-3" />
              <Button type="submit" className="w-full">Save FAQ</Button>
            </form>
          </Card>
          <div className="lg:col-span-7 space-y-2.5">
            {faqs.map((f) => (
              <Card key={f._id} className="p-4 flex items-start justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-sm">{f.question}</div>
                  <div className="text-[#64748B] mt-1">{f.answer}</div>
                </div>
                <Button size="sm" variant="danger" onClick={() => adminApi.delete(`/cms/faqs/${f._id}`).then(load)}>Delete</Button>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
