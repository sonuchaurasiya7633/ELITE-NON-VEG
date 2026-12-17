'use client';

import React, { useEffect, useState } from 'react';
import { formatINR } from '@elite/constants';
import { Badge, Button, Card } from '@elite/ui';
import { adminApi } from '../services/api';

export const CustomersAdminPage: React.FC = () => {
  const [customers, setCustomers] = useState<Array<{ _id: string; name: string; phone?: string; tags?: string[]; orderCount: number; lifetimeValuePaise: number; walletBalancePaise: number }>>([]);
  useEffect(() => {
    adminApi.get<typeof customers>('/customers').then((r) => setCustomers(r.data || []));
  }, []);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Customers, Segments & Lifetime Value</h1>
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E2E6EC] bg-[#F6F7F9] text-[#64748B]">
            <tr><th className="p-3">Customer</th><th className="p-3">Phone</th><th className="p-3">Orders</th><th className="p-3">LTV</th><th className="p-3">Wallet</th><th className="p-3">Tags</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E2E6EC]">
            {customers.map((c) => (
              <tr key={c._id}>
                <td className="p-3 font-bold">{c.name}</td>
                <td className="p-3">{c.phone}</td>
                <td className="p-3">{c.orderCount}</td>
                <td className="p-3 font-bold text-[#136F3A]">{formatINR(c.lifetimeValuePaise)}</td>
                <td className="p-3">{formatINR(c.walletBalancePaise)}</td>
                <td className="p-3 flex gap-1">{(c.tags || []).map((t) => <Badge key={t} tone="red">{t}</Badge>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
};

export const CrmAdminPage: React.FC = () => {
  const [data, setData] = useState<{ leads: Array<{ _id: string; name: string; phone: string; source: string; stage: string; cartValuePaise: number; notes: string }>; pipelineCounts: Record<string, number> } | null>(null);

  async function load() {
    const r = await adminApi.get<typeof data>('/crm/overview');
    setData(r.data || null);
  }
  useEffect(() => {
    load();
  }, []);

  async function advanceLead(id: string, stage: string) {
    await adminApi.patch(`/crm/leads/${id}`, { stage, activitySummary: `Moved to ${stage}` });
    load();
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">CRM Pipeline & Abandoned Checkout Recovery</h1>
      <div className="flex flex-wrap gap-2">
        {Object.entries(data?.pipelineCounts || {}).map(([k, v]) => <Badge key={k} tone="blue">{k}: {v}</Badge>)}
      </div>
      <div className="space-y-3">
        {(data?.leads || []).map((l) => (
          <Card key={l._id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-sm">{l.name} · {l.phone} <Badge tone="slate">{l.source}</Badge></div>
              <div className="text-[#64748B]">{l.notes}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm">{formatINR(l.cartValuePaise)}</span>
              <Badge tone="amber">{l.stage}</Badge>
              <Button size="sm" variant="outline" onClick={() => advanceLead(l._id, 'CONTACTED')}>Mark Contacted</Button>
              <Button size="sm" onClick={() => advanceLead(l._id, 'CONVERTED')}>Convert</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const DeliveryAdminPage: React.FC = () => {
  const [zones, setZones] = useState<Array<{ _id: string; city: string; name: string; pincodes: string[]; deliveryFeePaise: number; freeDeliveryAbovePaise: number }>>([]);
  const [riders, setRiders] = useState<Array<{ _id: string; fullName: string; phone: string; city: string; vehicleNumber: string; kycStatus: string; isAvailable: boolean }>>([]);
  const [apps, setApps] = useState<Array<{ _id: string; fullName: string; phone: string; city: string; vehicleNumber: string; status: string }>>([]);

  async function load() {
    const [z, r, a] = await Promise.all([
      adminApi.get<typeof zones>('/delivery/zones'),
      adminApi.get<typeof riders>('/riders'),
      adminApi.get<typeof apps>('/riders/applications'),
    ]);
    setZones(z.data || []);
    setRiders(r.data || []);
    setApps(a.data || []);
  }
  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Delivery Zones, Slots, Riders & KYC</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-3">
          <h2 className="font-bold text-sm">Serviceable Zones ({zones.length})</h2>
          {zones.map((z) => (
            <div key={z._id} className="rounded-lg border border-[#E2E6EC] p-3 text-xs space-y-1">
              <div className="font-bold">{z.name} ({z.city})</div>
              <div className="text-[#64748B]">Pincodes: {z.pincodes.join(', ')} · Fee: {formatINR(z.deliveryFeePaise)} · Free &gt; {formatINR(z.freeDeliveryAbovePaise)}</div>
            </div>
          ))}
        </Card>
        <Card className="p-5 space-y-3">
          <h2 className="font-bold text-sm">Active Riders ({riders.length}) & Applications ({apps.length})</h2>
          {riders.map((r) => (
            <div key={r._id} className="flex items-center justify-between rounded-lg border border-[#E2E6EC] p-3 text-xs">
              <div><div className="font-bold">{r.fullName} · {r.phone}</div><div className="text-[#64748B]">{r.city} · {r.vehicleNumber}</div></div>
              <Badge tone={r.kycStatus === 'VERIFIED' ? 'green' : 'amber'}>{r.kycStatus}</Badge>
            </div>
          ))}
          {apps.filter((a) => a.status === 'PENDING').map((a) => (
            <div key={a._id} className="flex items-center justify-between rounded-lg border border-[#FDE68A] bg-[#FFF5E5] p-3 text-xs">
              <div><div className="font-bold">Applicant: {a.fullName}</div><div>{a.city} · {a.vehicleNumber}</div></div>
              <Button size="sm" onClick={() => adminApi.patch(`/riders/applications/${a._id}/review`, { status: 'APPROVED' }).then(load)}>Approve KYC</Button>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

export const VendorsAdminPage: React.FC = () => {
  const [data, setData] = useState<{ vendors: Array<{ _id: string; name: string; type: string; contactName: string; phone: string; qualityScore: number }> } | null>(null);
  useEffect(() => {
    adminApi.get<typeof data>('/vendors').then((r) => setData(r.data || null));
  }, []);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Vendors, Suppliers & Purchase Orders</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {(data?.vendors || []).map((v) => (
          <Card key={v._id} className="p-5 text-xs space-y-1.5">
            <div className="flex justify-between"><span className="font-bold text-sm">{v.name}</span><Badge tone="green">Quality {v.qualityScore}%</Badge></div>
            <div className="text-[#64748B]">{v.type} · Contact: {v.contactName} ({v.phone})</div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const MarketingAutomationsPage: React.FC = () => {
  const [coupons, setCoupons] = useState<Array<{ _id: string; code: string; title: string; usedCount: number; isActive: boolean }>>([]);
  const [rules, setRules] = useState<Array<{ _id: string; code: string; name: string; triggerEvent: string; channel: string; isEnabled: boolean; runCount: number }>>([]);

  async function load() {
    const [c, a] = await Promise.all([adminApi.get<typeof coupons>('/marketing/coupons'), adminApi.get<{ rules: typeof rules }>('/marketing/automations')]);
    setCoupons(c.data || []);
    setRules(a.data?.rules || []);
  }
  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Coupons, Campaigns & Central Automation Engine</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-3">
          <h2 className="font-bold text-sm">Active Coupons ({coupons.length})</h2>
          {coupons.map((c) => (
            <div key={c._id} className="flex items-center justify-between rounded-lg border border-[#E2E6EC] p-3 text-xs">
              <div><div className="font-mono font-bold text-[#D32323]">{c.code}</div><div>{c.title}</div></div>
              <Badge tone={c.isActive ? 'green' : 'slate'}>Used: {c.usedCount}</Badge>
            </div>
          ))}
        </Card>
        <Card className="p-5 space-y-3">
          <h2 className="font-bold text-sm">Background Automation Rules ({rules.length})</h2>
          <div className="space-y-2 max-h-[420px] overflow-y-auto text-xs">
            {rules.map((r) => (
              <div key={r._id} className="flex items-center justify-between rounded-lg border border-[#E2E6EC] p-2.5">
                <div><div className="font-semibold">{r.name}</div><div className="text-[11px] text-[#64748B]">{r.triggerEvent} · {r.channel} · Runs: {r.runCount}</div></div>
                <Button size="sm" variant={r.isEnabled ? 'primary' : 'outline'} onClick={() => adminApi.patch(`/marketing/automations/${r._id}`, { isEnabled: !r.isEnabled }).then(load)}>
                  {r.isEnabled ? 'Enabled' : 'Paused'}
                </Button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export const SocialStudioPage: React.FC = () => {
  const [posts, setPosts] = useState<Array<{ _id: string; title: string; headline: string; caption: string; hashtags: string[]; status: string }>>([]);
  const [msg, setMsg] = useState('');

  async function load() {
    const r = await adminApi.get<typeof posts>('/social/posts');
    setPosts(r.data || []);
  }
  useEffect(() => {
    load();
  }, []);

  async function generatePost() {
    const res = await adminApi.post('/social/generate', { contentType: 'FRESH_CATCH', location: 'Hyderabad' });
    setMsg(res.message || 'Generated!');
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Social Media Auto-Studio</h1>
          <p className="text-xs text-[#64748B]">Draft generation, approval workflow, Meta Graph API publishing & WhatsApp Status manual export</p>
        </div>
        <Button onClick={generatePost}>✦ Auto-Generate Daily Post</Button>
      </div>
      {msg && <Badge tone="green">{msg}</Badge>}
      <div className="grid gap-4 md:grid-cols-2">
        {posts.map((p) => (
          <Card key={p._id} className="p-5 space-y-2 text-xs">
            <div className="flex items-center justify-between"><span className="font-bold text-sm">{p.title}</span><Badge tone={p.status === 'PUBLISHED' ? 'green' : 'amber'}>{p.status}</Badge></div>
            <div className="font-semibold">{p.headline}</div>
            <p className="text-[#64748B]">{p.caption}</p>
            <div className="text-[#D32323] font-medium">{p.hashtags.join(' ')}</div>
            <div className="pt-2">
              <Button size="sm" variant="outline" onClick={() => adminApi.post(`/social/posts/${p._id}/publish`).then((r) => { setMsg(r.message || ''); load(); })}>
                Approve & Publish
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const PaymentsSeoBlogCmsPage: React.FC<{ section: 'payments' | 'seo' | 'blogs' | 'cms' | 'integrations' | 'team' | 'settings' | 'ai' }> = ({ section }) => {
  const [payload, setPayload] = useState<unknown>(null);
  const [aiPrompt, setAiPrompt] = useState('Give me today’s sales & low-stock operational summary');
  const [aiReply, setAiReply] = useState('');
  const [msg, setMsg] = useState('');

  // Quick forms
  const [blogTitle, setBlogTitle] = useState('');
  const [blogContent, setBlogContent] = useState('');
  const [settingKey, setSettingKey] = useState('fish_booking_cutoff');
  const [settingVal, setSettingVal] = useState('18:00');
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState('OPERATIONS');

  const map: Record<string, string> = {
    payments: '/payments/transactions',
    seo: '/seo/audit',
    blogs: '/blogs?includeAll=true',
    cms: '/cms/sections',
    integrations: '/admin/integrations',
    team: '/admin/staff',
    settings: '/settings',
    ai: '/ai/mcp/tools',
  };

  async function load() {
    const r = await adminApi.get(map[section]).catch(() => ({ data: null }));
    setPayload(r.data);
  }

  useEffect(() => {
    load();
  }, [section]);

  if (section === 'ai') {
    const mcp = payload as { enabled?: boolean; accessMode?: string; tools?: Array<{ name: string; scope: string; requiresApproval: boolean }> } | null;
    return (
      <div className="space-y-5 max-w-3xl">
        <h1 className="text-2xl font-extrabold">Admin AI Assistant &amp; Scoped MCP Access</h1>
        <Card className="p-5 space-y-3">
          <div className="flex gap-2">
            <input value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} className="flex-1 rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
            <Button onClick={() => adminApi.post<{ reply: string }>('/ai/assistant/admin', { prompt: aiPrompt }).then((r) => setAiReply(r.data?.reply || ''))}>Ask AI</Button>
          </div>
          {aiReply && <div className="rounded-xl bg-[#F6F7F9] border border-[#E2E6EC] p-4 text-sm">{aiReply}</div>}
        </Card>
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm">Scoped MCP Connector Tools</h2>
            <Badge tone={mcp?.enabled ? 'green' : 'amber'}>{mcp?.accessMode || 'READ_ONLY_DEFAULT'}</Badge>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 text-xs">
            {(mcp?.tools || []).map((t) => (
              <div key={t.name} className="rounded-lg border border-[#E2E6EC] p-3 flex items-center justify-between">
                <div>
                  <div className="font-mono font-bold">{t.name}</div>
                  <div className="text-[#64748B]">Scope: {t.scope}</div>
                </div>
                <Badge tone={t.requiresApproval ? 'amber' : 'green'}>{t.requiresApproval ? 'Approval' : 'Read'}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (section === 'payments') {
    const data = payload as { transactions?: Array<{ _id: string; orderNumber?: string; method: string; status: string; amountPaise: number; createdAt: string }>; refunds?: Array<{ _id: string; amountPaise: number; status: string; reason?: string }> } | null;
    const txList = Array.isArray(payload) ? (payload as Array<{ _id: string; orderNumber?: string; method: string; status: string; amountPaise: number; createdAt: string }>) : data?.transactions || [];
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-extrabold">Payments, Razorpay Transactions &amp; COD</h1>
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E6EC] bg-[#F6F7F9] text-[#64748B]">
              <tr><th className="p-3">Reference</th><th className="p-3">Method</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3">Date</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {txList.length === 0 ? (
                <tr><td colSpan={5} className="p-6 text-center text-[#64748B]">No payment transactions recorded yet.</td></tr>
              ) : txList.map((tx) => (
                <tr key={tx._id}>
                  <td className="p-3 font-mono font-bold">{tx.orderNumber || tx._id.slice(-8)}</td>
                  <td className="p-3"><Badge tone="slate">{tx.method}</Badge></td>
                  <td className="p-3 font-extrabold text-[#136F3A]">{formatINR(tx.amountPaise || 0)}</td>
                  <td className="p-3"><Badge tone={tx.status === 'CAPTURED' || tx.status === 'PAID' ? 'green' : 'amber'}>{tx.status}</Badge></td>
                  <td className="p-3 text-[#64748B]">{tx.createdAt ? new Date(tx.createdAt).toLocaleString('en-IN') : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    );
  }

  if (section === 'integrations') {
    const list = Array.isArray(payload) ? (payload as Array<{ provider: string; displayName: string; category: string; status: string; mode: string }>) : [];
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-extrabold">Third-Party Integrations &amp; Live Status</h1>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((it) => (
            <Card key={it.provider} className="p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm">{it.displayName}</span>
                <Badge tone={it.status === 'CONNECTED' ? 'green' : it.status === 'TEST_MODE' ? 'blue' : 'amber'}>{it.status}</Badge>
              </div>
              <div className="text-[#64748B]">{it.category} · Mode: {it.mode}</div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'seo') {
    const seo = payload as { summary?: { totalProducts: number; totalBlogs: number; issueCount: number; redirectCount: number }; issues?: Array<{ type: string; entity: string; detail: string }>; searchConsole?: { status: string; note: string } } | null;
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold">SEO Audit, Sitemap &amp; Search Console</h1>
          <div className="flex gap-2 text-xs">
            <a href="/api/v1/seo/sitemap.xml" target="_blank" rel="noreferrer" className="rounded-lg border border-[#E2E6EC] bg-white px-3 py-1.5 font-bold hover:border-[#D32323]">Sitemap.xml ↗</a>
            <a href="/api/v1/seo/robots.txt" target="_blank" rel="noreferrer" className="rounded-lg border border-[#E2E6EC] bg-white px-3 py-1.5 font-bold hover:border-[#D32323]">Robots.txt ↗</a>
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="p-4"><div className="text-xs text-[#64748B]">Products Audited</div><div className="text-2xl font-black">{seo?.summary?.totalProducts ?? 0}</div></Card>
          <Card className="p-4"><div className="text-xs text-[#64748B]">Blogs Audited</div><div className="text-2xl font-black">{seo?.summary?.totalBlogs ?? 0}</div></Card>
          <Card className="p-4"><div className="text-xs text-[#64748B]">SEO Issues</div><div className="text-2xl font-black text-[#D32323]">{seo?.summary?.issueCount ?? 0}</div></Card>
          <Card className="p-4"><div className="text-xs text-[#64748B]">Active Redirects</div><div className="text-2xl font-black">{seo?.summary?.redirectCount ?? 0}</div></Card>
        </div>
        {seo?.searchConsole && (
          <Card className="p-4 text-xs flex items-center justify-between">
            <span>{seo.searchConsole.note}</span>
            <Badge tone={seo.searchConsole.status === 'CONNECTED' ? 'green' : 'amber'}>{seo.searchConsole.status}</Badge>
          </Card>
        )}
        <Card className="p-4 space-y-2 text-xs">
          <h2 className="font-bold text-sm">Detected Metadata &amp; Alt-Text Alerts ({(seo?.issues || []).length})</h2>
          {(seo?.issues || []).slice(0, 20).map((iss, idx) => (
            <div key={idx} className="flex items-center justify-between rounded-lg border border-[#E2E6EC] p-2.5">
              <span>{iss.detail}</span>
              <Badge tone="amber">{iss.type}</Badge>
            </div>
          ))}
        </Card>
      </div>
    );
  }

  if (section === 'blogs') {
    const posts = Array.isArray(payload) ? (payload as Array<{ _id: string; title: string; slug: string; category: string; status: string }>) : [];
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">Blog CMS &amp; Kitchen Guides</h1>
          {msg && <Badge tone="green">{msg}</Badge>}
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 p-5 space-y-3 h-fit">
            <h2 className="font-bold text-sm">+ Publish Blog Article</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!blogTitle.trim() || !blogContent.trim()) return;
                await adminApi.post('/blogs', { title: blogTitle.trim(), content: blogContent.trim(), status: 'PUBLISHED' });
                setBlogTitle('');
                setBlogContent('');
                setMsg('Blog post published!');
                load();
              }}
              className="space-y-3 text-xs"
            >
              <input required value={blogTitle} onChange={(e) => setBlogTitle(e.target.value)} placeholder="Article Title *" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
              <textarea required rows={4} value={blogContent} onChange={(e) => setBlogContent(e.target.value)} placeholder="Article content / recipe guide..." className="w-full rounded-lg border border-[#E2E6EC] p-3" />
              <Button type="submit" className="w-full">Publish Article</Button>
            </form>
          </Card>
          <div className="lg:col-span-7 space-y-2.5">
            {posts.map((p) => (
              <Card key={p._id} className="p-4 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-sm">{p.title}</div>
                  <div className="text-[#64748B]">/{p.slug} · {p.category}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={p.status === 'PUBLISHED' ? 'green' : 'amber'}>{p.status}</Badge>
                  <Button size="sm" variant="outline" onClick={() => adminApi.patch(`/blogs/${p._id}`, { status: p.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' }).then(load)}>
                    {p.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'team') {
    const team = payload as { users?: Array<{ _id: string; name: string; email: string; roleCode: string; isActive: boolean }>; roles?: Array<{ code: string; name: string }> } | null;
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">Team Members, Roles &amp; Permissions</h1>
          {msg && <Badge tone="green">{msg}</Badge>}
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 p-5 space-y-3 h-fit">
            <h2 className="font-bold text-sm">+ Add Staff Member</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!staffName.trim() || !staffEmail.trim()) return;
                await adminApi.post('/admin/staff', { name: staffName.trim(), email: staffEmail.trim(), password: staffPassword, roleCode: staffRole });
                setStaffName('');
                setStaffEmail('');
                setStaffPassword('');
                setMsg('Staff account created');
                load();
              }}
              className="space-y-3 text-xs"
            >
              <input required value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Full Name *" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
              <input required type="email" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="Staff Email *" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
              <input required type="password" minLength={8} autoComplete="new-password" value={staffPassword} onChange={(e) => setStaffPassword(e.target.value)} placeholder="Initial Password (min 8) *" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
              <select value={staffRole} onChange={(e) => setStaffRole(e.target.value)} className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2">
                <option value="OPERATIONS">Operations</option>
                <option value="SALES_CRM_GROWTH">Sales, CRM &amp; Growth</option>
                <option value="RIDER">Delivery Rider</option>
                <option value="INVENTORY_MANAGER">Inventory Manager</option>
              </select>
              <Button type="submit" className="w-full">Create Staff Account</Button>
            </form>
          </Card>
          <Card className="lg:col-span-7 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E6EC] bg-[#F6F7F9] text-[#64748B]">
                <tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {(team?.users || []).map((u) => (
                  <tr key={u._id}>
                    <td className="p-3 font-bold">{u.name}</td>
                    <td className="p-3">{u.email}</td>
                    <td className="p-3"><Badge tone="blue">{u.roleCode}</Badge></td>
                    <td className="p-3"><Badge tone={u.isActive ? 'green' : 'slate'}>{u.isActive ? 'Active' : 'Disabled'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    );
  }

  // Settings
  const settingsList = Array.isArray(payload) ? (payload as Array<{ _id: string; key: string; category: string; value: unknown }>) : [];
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">General Settings &amp; Owner Controls</h1>
        {msg && <Badge tone="green">{msg}</Badge>}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 p-5 space-y-3 h-fit">
          <h2 className="font-bold text-sm">Update Setting</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!settingKey.trim()) return;
              await adminApi.put(`/settings/${settingKey.trim()}`, { value: settingVal, category: 'GENERAL' });
              setMsg(`Saved setting: ${settingKey}`);
              load();
            }}
            className="space-y-3 text-xs"
          >
            <input required value={settingKey} onChange={(e) => setSettingKey(e.target.value)} placeholder="Setting Key (e.g. fish_booking_cutoff)" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 font-mono" />
            <input required value={settingVal} onChange={(e) => setSettingVal(e.target.value)} placeholder="Value (e.g. 18:00)" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2" />
            <Button type="submit" className="w-full">Save Setting</Button>
          </form>
        </Card>
        <Card className="lg:col-span-7 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E6EC] bg-[#F6F7F9] text-[#64748B]">
              <tr><th className="p-3">Key</th><th className="p-3">Category</th><th className="p-3">Value</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {settingsList.map((s) => (
                <tr key={s._id} onClick={() => { setSettingKey(s.key); setSettingVal(typeof s.value === 'string' ? s.value : JSON.stringify(s.value)); }} className="hover:bg-[#F6F7F9] cursor-pointer">
                  <td className="p-3 font-mono font-bold">{s.key}</td>
                  <td className="p-3"><Badge tone="slate">{s.category}</Badge></td>
                  <td className="p-3 text-[#64748B] truncate max-w-[260px]">{typeof s.value === 'string' ? s.value : JSON.stringify(s.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
};
