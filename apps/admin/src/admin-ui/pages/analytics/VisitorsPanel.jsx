'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Download,
  Eye,
  MessageCircle,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';

const STAGE_LABELS = {
  BROWSING: 'Browsing',
  PRODUCT_VIEW: 'Product View',
  IN_CART: 'In Cart',
  CHECKOUT: 'Checkout',
  PURCHASED: 'Purchased',
};

const STAGE_STYLE = {
  CHECKOUT: 'bg-[#FFF1F1] text-[#D32323] ring-1 ring-[#D32323]/25',
  IN_CART: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  PURCHASED: 'bg-[#0F2B40] text-white',
  PRODUCT_VIEW: 'bg-slate-100 text-slate-800',
  BROWSING: 'bg-slate-100 text-slate-600',
};

/** Who is on the website now (`tab` "live") and groups of visitors for ads ("audiences"). */
export default function VisitorsPanel({ tab: activeTab }) {
  const {
    notify,
    setActiveModule,
    fetchVisitorAnalytics,
    fetchRetargetingAudiences,
    syncRetargetingAudience,
  } = useAdmin();

  const [analytics, setAnalytics] = useState(null);
  const [audiences, setAudiences] = useState([]);
  const [loading, setLoading] = useState(false);
  const [syncingId, setSyncingId] = useState(null);
  const [stageFilter, setStageFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [visData, audData] = await Promise.all([
        fetchVisitorAnalytics().catch(() => null),
        fetchRetargetingAudiences().catch(() => []),
      ]);
      if (visData) setAnalytics(visData);
      if (Array.isArray(audData)) setAudiences(audData);
    } finally {
      setLoading(false);
    }
  }, [fetchVisitorAnalytics, fetchRetargetingAudiences]);

  useEffect(() => {
    loadAll();
    const timer = window.setInterval(loadAll, 20000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  const visitors = analytics?.visitors || [];
  const summary = analytics?.summary || {
    visitorsRightNow: 0,
    active24hCount: 0,
    browsingCount: 0,
    inCartCount: 0,
    checkoutCount: 0,
    purchasedCount: 0,
    anonymousCount: 0,
    identifiedCount: 0,
    retargetingOptInCount: 0,
    capiDedupRate: 100,
  };
  const funnel = analytics?.funnel || [];
  const topSources = analytics?.topSources || [];
  const topPages = analytics?.topPages || [];

  const filteredVisitors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visitors.filter((v) => {
      if (stageFilter === 'BROWSING' && !['BROWSING', 'PRODUCT_VIEW'].includes(v.stage)) return false;
      if (stageFilter === 'IN_CART' && v.stage !== 'IN_CART') return false;
      if (stageFilter === 'CHECKOUT' && v.stage !== 'CHECKOUT') return false;
      if (stageFilter === 'IDENTIFIED' && !v.rawPhone) return false;
      if (!q) return true;
      return (
        String(v.name || '').toLowerCase().includes(q) ||
        String(v.phone || '').toLowerCase().includes(q) ||
        String(v.location || '').toLowerCase().includes(q) ||
        String(v.page || '').toLowerCase().includes(q) ||
        String(v.cartItem || '').toLowerCase().includes(q)
      );
    });
  }, [visitors, stageFilter, search]);

  const exportVisitorsCsv = (rowsToExport = filteredVisitors, fileName = 'elite-nonveg-live-visitors.csv') => {
    const headers = ['name', 'phone', 'location', 'source', 'page', 'stage', 'cart', 'cartItem', 'lastSeen'];
    const rows = rowsToExport.map((v) =>
      headers.map((h) => `"${String(v[h] ?? '').replace(/"/g, '""')}"`).join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${rowsToExport.length} record(s) to CSV`);
  };

  const sendToCampaignTab = (list, label) => {
    const cleanList = (list || []).map((v) => ({
      name: v.name || 'Customer',
      phone: v.phone || '',
      stage: STAGE_LABELS[v.stage] || v.stage || 'Visitor',
      cartItem: v.cartItem || v.cartSummary || '',
    }));
    localStorage.setItem(
      'elite_visitor_campaign_draft',
      JSON.stringify({ label, count: cleanList.length, visitors: cleanList })
    );
    notify(`Loaded ${cleanList.length} contact(s) into WhatsApp Campaigns`);
    setActiveModule('whatsapp');
  };

  const handleSyncAudience = async (aud, createCampaign = false) => {
    setSyncingId(aud.id);
    try {
      await syncRetargetingAudience({
        audienceId: aud.id,
        audienceName: aud.name,
        size: aud.size,
        createCampaign,
      });
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Audience sync failed', 'error');
    } finally {
      setSyncingId(null);
    }
  };

  const maxFunnel = Math.max(1, ...funnel.map((f) => Number(f.count || 0)));

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportVisitorsCsv(filteredVisitors)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#0F2B40] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => sendToCampaignTab(filteredVisitors, 'Live Storefront Visitors')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2B40] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#D32323] transition"
          >
            <Send className="h-3.5 w-3.5" /> Schedule Campaign
          </button>
          <button
            type="button"
            onClick={loadAll}
            className="rounded-xl border border-slate-200 bg-white p-2 text-[#0F2B40] hover:bg-slate-50"
            title="Refresh Live Analytics"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </section>

      {activeTab === 'live' ? (
        <div className="space-y-5">
          {/* 5 Real-Time Funnel KPI Cards */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { id: 'ALL', label: 'Visitors right now', value: summary.visitorsRightNow, sub: `${summary.active24hCount} in 24h` },
              { id: 'BROWSING', label: 'Browsing / Viewing', value: summary.browsingCount, sub: 'Storefront active' },
              { id: 'IN_CART', label: 'In cart', value: summary.inCartCount, sub: 'Ready to convert' },
              { id: 'CHECKOUT', label: 'Checkout', value: summary.checkoutCount, sub: 'High intent' },
              { id: 'IDENTIFIED', label: 'Purchased (24h)', value: summary.purchasedCount, sub: `${summary.identifiedCount} identified` },
            ].map((stat) => {
              const active = stageFilter === stat.id;
              return (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => setStageFilter(stat.id)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    active ? 'border-[#0F2B40] bg-[#0F2B40] text-white shadow-sm' : 'border-slate-200 bg-white text-[#0F2B40] hover:border-slate-300'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">{stat.label}</div>
                  <div className="mt-1.5 text-2xl font-extrabold">{stat.value}</div>
                  <div className="mt-0.5 text-[10.5px] opacity-75">{stat.sub}</div>
                </button>
              );
            })}
          </section>

          {/* 24h Conversion Funnel + Traffic Sources + Top Pages */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F2B40]">
                  <TrendingUp className="h-4 w-4 text-[#D32323]" />
                  <span>24-Hour Conversion Funnel (MongoDB Live)</span>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">Auto-refreshes 20s</span>
              </div>
              <div className="space-y-2.5">
                {funnel.map((step) => {
                  const pct = Math.max(4, Math.round((Number(step.count || 0) / maxFunnel) * 100));
                  return (
                    <div key={step.stage} className="space-y-1 text-xs">
                      <div className="flex justify-between font-bold text-[#0F2B40]">
                        <span>{step.stage}</span>
                        <span>{step.count}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#F6F7F9] overflow-hidden">
                        <div className="h-full rounded-full bg-[#D32323]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
                {funnel.length === 0 && <p className="text-xs text-slate-500">Waiting for storefront traffic...</p>}
              </div>
            </div>

            <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
              <div className="text-xs font-extrabold text-[#0F2B40]">Top Traffic Sources</div>
              <div className="space-y-2 text-xs">
                {topSources.map((s) => (
                  <div key={s.source} className="flex items-center justify-between rounded-xl bg-[#F6F7F9] px-3 py-2">
                    <span className="font-semibold text-[#0F2B40] truncate">{s.source}</span>
                    <span className="font-extrabold text-[#D32323]">{s.count}</span>
                  </div>
                ))}
                {topSources.length === 0 && <p className="text-xs text-slate-400">No visits logged in 24h.</p>}
              </div>
            </div>

            <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
              <div className="text-xs font-extrabold text-[#0F2B40]">Top Active Pages</div>
              <div className="space-y-2 text-xs">
                {topPages.map((p) => (
                  <div key={p.page} className="flex items-center justify-between rounded-xl bg-[#F6F7F9] px-3 py-2">
                    <code className="text-[11px] font-semibold text-[#0F2B40] truncate">{p.page}</code>
                    <span className="font-extrabold text-[#0F2B40]">{p.count}</span>
                  </div>
                ))}
                {topPages.length === 0 && <p className="text-xs text-slate-400">No page views logged in 24h.</p>}
              </div>
            </div>
          </section>

          {/* Search & Live Visitor Sessions Table */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h3 className="text-sm font-extrabold text-[#0F2B40]">
                  Live Storefront Sessions ({filteredVisitors.length})
                </h3>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search guest, phone, area, page, cart..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F6F7F9] py-2 pl-8 pr-3 text-xs font-medium text-[#0F2B40] focus:border-[#D32323] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="admin-table w-full table-fixed text-left text-xs">
                <thead>
                  <tr>
                    <th className="w-[22%]">Visitor &amp; Device</th>
                    <th className="w-[17%]">Location &amp; Source</th>
                    <th className="w-[12%]">Page</th>
                    <th className="w-[11%]">Stage</th>
                    <th className="w-[14%]">Cart</th>
                    <th className="w-[11%]">Seen</th>
                    <th className="w-[13%] text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVisitors.map((v) => {
                    const cleanPhone = String(v.rawPhone || '').replace(/\D/g, '').slice(-10);
                    return (
                      <tr key={v._id || v.id}>
                        <td className="px-2.5 py-2.5">
                          <div className="flex items-center gap-1 font-extrabold text-[#0F2B40] min-w-0">
                            {v.isLiveNow && <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" title="Active in last 5 mins" />}
                            <span className="truncate">{v.name}</span>
                          </div>
                          <div className="text-[10.5px] text-slate-500 truncate">
                            {v.phone ? `${v.phone} · ` : ''}{v.device}
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5">
                          <div className="font-semibold text-[#0F2B40] truncate" title={v.location}>{v.location}</div>
                          <div className="text-[10.5px] text-slate-500 truncate">{v.source}</div>
                        </td>
                        <td className="px-2.5 py-2.5">
                          <code className="block truncate font-mono text-[10.5px] text-slate-700" title={v.page}>{v.page}</code>
                        </td>
                        <td className="px-2.5 py-2.5">
                          <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${STAGE_STYLE[v.stage] || STAGE_STYLE.BROWSING}`}>
                            {STAGE_LABELS[v.stage] || v.stage}
                          </span>
                        </td>
                        <td className="px-2.5 py-2.5">
                          <div className="font-bold text-[#0F2B40] truncate">
                            {v.cart}{v.cartValueRupees > 0 ? ` · ₹${v.cartValueRupees}` : ''}
                          </div>
                          <div className="text-[10.5px] text-slate-500 truncate" title={v.cartItem}>{v.cartItem}</div>
                        </td>
                        <td className="px-2.5 py-2.5">
                          <div className="font-semibold text-[#0F2B40] truncate">{v.lastSeen}</div>
                          <div className="text-[10px] text-slate-500 truncate">{v.duration}</div>
                        </td>
                        <td className="px-2.5 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {cleanPhone && (
                              <>
                                <a
                                  href={`tel:+91${cleanPhone}`}
                                  onClick={() => notify(`Calling ${v.name} (+91 ${cleanPhone})`)}
                                  title={`Call +91 ${cleanPhone}`}
                                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1 text-[#0F2B40] hover:bg-slate-50"
                                >
                                  <Phone className="h-3 w-3" />
                                </a>
                                <a
                                  href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hi ${v.name}, we noticed your fresh cuts in cart at Elite Nonveg! Reply if you need help completing your order.`)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="WhatsApp"
                                  className="inline-flex items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 p-1 text-emerald-700"
                                >
                                  <MessageCircle className="h-3 w-3" />
                                </a>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => sendToCampaignTab([v], `${v.name} (${STAGE_LABELS[v.stage] || v.stage})`)}
                              className="rounded-lg bg-[#D32323] px-2 py-1 text-[10.5px] font-bold text-white hover:bg-[#A91818]"
                            >
                              Camp →
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredVisitors.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-xs text-slate-500">
                        No live storefront sessions recorded yet matching this filter. Open Storefront (:3000) to see live telemetry populate automatically!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Privacy & Server-Side CAPI Guardrails */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                <Eye className="h-4 w-4 text-[#0F2B40]" /> Anonymous vs Identified Sessions (24h)
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#0F2B40]">
                {summary.anonymousCount} anon · {summary.identifiedCount} identified
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {summary.retargetingOptInCount} session(s) opted into retargeting pixels
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                <Activity className="h-4 w-4 text-emerald-600" /> Server-Side Event ID Dedup Rate
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#0F2B40]">{summary.capiDedupRate}%</div>
              <div className="mt-1 text-[11px] text-slate-500">Event ID deduplication across Browser &amp; API Beacon</div>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
                <ShieldCheck className="h-4 w-4" /> IP &amp; Consent Policy Enforced
              </div>
              <p className="mt-1 text-[11px] text-amber-800 leading-relaxed">
                Visitor IP is never stored as personal identity or contact permission. Only consent-eligible sessions appear in retargeting segments.
              </p>
            </div>
          </section>
        </div>
      ) : (
        /* TAB 2: REAL CONSENT-AWARE RETARGETING AUDIENCES */
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-[#D32323]" />
                <div>
                  <h2 className="text-sm font-extrabold text-[#0F2B40]">Consent-Aware Retargeting Audiences (Live MongoDB)</h2>
                  <p className="text-[11px] text-slate-500">
                    Automatically suppresses recent buyers &amp; unconsented sessions before syncing or launching recovery campaigns.
                  </p>
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {audiences.map((a) => {
                const isBusy = syncingId === a.id;
                return (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#0F2B40]">{a.name}</span>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                          {a.policyStatus}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Channel: <strong>{a.channel}</strong> · Suppressed: {a.suppressed}
                      </div>
                      {a.lastSyncedAt && (
                        <div className="text-[10.5px] text-slate-400">
                          Last synced: {new Date(a.lastSyncedAt).toLocaleString('en-IN')}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-xl bg-[#F6F7F9] px-3 py-1.5 text-xs font-extrabold text-[#0F2B40]">
                        {a.size} users
                      </span>
                      <button
                        type="button"
                        onClick={() => exportVisitorsCsv(a.contacts || [], `${a.id.toLowerCase()}.csv`)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-bold text-[#0F2B40] hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" /> CSV
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSyncAudience(a, false)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-bold text-[#0F2B40] hover:border-[#D32323] hover:text-[#D32323] disabled:opacity-50"
                      >
                        {isBusy ? 'Syncing...' : 'Sync Audience'}
                      </button>
                      <button
                        type="button"
                        onClick={() => sendToCampaignTab(a.contacts || [], a.name)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#D32323] px-3 py-1.5 font-bold text-white hover:bg-[#A91818]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" /> Campaign →
                      </button>
                    </div>
                  </div>
                );
              })}
              {audiences.length === 0 && (
                <div className="px-5 py-10 text-center text-xs text-slate-500">
                  Loading live retargeting audience segments...
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
