'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Wallet,
  Webhook,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { printThermalOrderSlip } from '../utils/thermalPrint';

const RECON_BADGE = {
  MATCHED: { label: 'Matched', cls: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' },
  MANUAL_PAID: { label: 'Manual Paid', cls: 'bg-slate-100 text-slate-800 ring-1 ring-slate-200' },
  COD_COLLECTED: { label: 'COD Settled', cls: 'bg-[#0F2B40] text-white' },
  COD_PENDING: { label: 'COD Pending', cls: 'bg-amber-50 text-amber-900 ring-1 ring-amber-200' },
  AWAITING_CAPTURE: { label: 'Awaiting Capture', cls: 'bg-amber-100 text-amber-900 ring-1 ring-amber-300' },
  FAILED: { label: 'Failed', cls: 'bg-rose-100 text-rose-800 ring-1 ring-rose-300' },
  MISMATCH: { label: 'Mismatch', cls: 'bg-[#D32323] text-white' },
  REFUNDED: { label: 'Refunded', cls: 'bg-slate-200 text-slate-700' },
};

const FILTER_PILLS = [
  { id: 'ALL', label: 'All Orders' },
  { id: 'ATTENTION', label: 'Needs Attention' },
  { id: 'MATCHED', label: 'Online Matched' },
  { id: 'COD_PENDING', label: 'COD Pending' },
  { id: 'COD_COLLECTED', label: 'COD Collected' },
  { id: 'FAILED', label: 'Failed / Unpaid' },
  { id: 'REFUNDED', label: 'Refunded' },
];

export default function RazorpayReconView() {
  const {
    orders,
    can,
    notify,
    openOrderInspector,
    fetchRazorpayRecon,
    syncRazorpayOrder,
    reconcileOrderPayment,
    initiateOrderRefund,
  } = useAdmin();

  const canEdit = can('orders', 'edit');
  const [recon, setRecon] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [filterTab, setFilterTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showWebhooks, setShowWebhooks] = useState(false);

  const loadRecon = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchRazorpayRecon();
      if (data) setRecon(data);
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, [fetchRazorpayRecon]);

  useEffect(() => {
    loadRecon();
  }, [loadRecon]);

  const rows = useMemo(() => {
    if (Array.isArray(recon?.rows) && recon.rows.length > 0) return recon.rows;
    // Fallback projection from orders if recon endpoint is still loading
    return (orders || []).map((o) => ({
      _id: o._id || o.id,
      orderNumber: o.id,
      customerName: o.customer,
      customerPhone: o.phone,
      channel: o.channel || 'WEBSITE',
      orderStatus: o.apiStatus || o.status,
      paymentMethod: o.paymentMethod || 'COD',
      paymentStatus: o.rawPaymentStatus || o.paymentStatus,
      totalPaise: Math.round((Number(o.amount) || 0) * 100),
      riderName: o.rider || null,
      invoiceNumber: null,
      razorpayOrderId: null,
      razorpayPaymentId: null,
      signatureVerified: false,
      webhookVerified: false,
      reconState:
        o.rawPaymentStatus === 'PAID'
          ? 'MATCHED'
          : o.rawPaymentStatus === 'COD_COLLECTED'
          ? 'COD_COLLECTED'
          : o.rawPaymentStatus === 'FAILED'
          ? 'FAILED'
          : 'COD_PENDING',
      createdAt: o.createdAt,
    }));
  }, [recon, orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterTab === 'ATTENTION') {
        if (!['MISMATCH', 'AWAITING_CAPTURE', 'FAILED'].includes(r.reconState)) return false;
      } else if (filterTab === 'MATCHED') {
        if (!['MATCHED', 'MANUAL_PAID'].includes(r.reconState)) return false;
      } else if (filterTab !== 'ALL' && r.reconState !== filterTab) {
        return false;
      }
      if (!q) return true;
      return (
        String(r.orderNumber || '').toLowerCase().includes(q) ||
        String(r.customerName || '').toLowerCase().includes(q) ||
        String(r.customerPhone || '').toLowerCase().includes(q) ||
        String(r.razorpayOrderId || '').toLowerCase().includes(q) ||
        String(r.razorpayPaymentId || '').toLowerCase().includes(q) ||
        String(r.invoiceNumber || '').toLowerCase().includes(q)
      );
    });
  }, [rows, filterTab, search]);

  const summary = recon?.summary || {
    totalOrders: rows.length,
    onlineCapturedPaise: rows.filter((r) => ['MATCHED', 'MANUAL_PAID'].includes(r.reconState)).reduce((s, r) => s + r.totalPaise, 0),
    codPendingPaise: rows.filter((r) => r.reconState === 'COD_PENDING').reduce((s, r) => s + r.totalPaise, 0),
    codCollectedPaise: rows.filter((r) => r.reconState === 'COD_COLLECTED').reduce((s, r) => s + r.totalPaise, 0),
    mismatchCount: rows.filter((r) => r.reconState === 'MISMATCH').length,
    awaitingCaptureCount: rows.filter((r) => r.reconState === 'AWAITING_CAPTURE').length,
    failedCount: rows.filter((r) => r.reconState === 'FAILED').length,
  };

  const attentionCount = (summary.mismatchCount || 0) + (summary.awaitingCaptureCount || 0) + (summary.failedCount || 0);

  const exportCsv = () => {
    const headers = [
      'OrderNumber',
      'Invoice',
      'Customer',
      'Phone',
      'Channel',
      'OrderStatus',
      'Method',
      'PaymentStatus',
      'AmountINR',
      'RazorpayOrderId',
      'RazorpayPaymentId',
      'SigVerified',
      'WebhookVerified',
      'ReconState',
      'CreatedAt',
    ];
    const csvRows = [
      headers.join(','),
      ...filtered.map((r) =>
        [
          r.orderNumber,
          r.invoiceNumber || '',
          `"${String(r.customerName || '').replace(/"/g, '""')}"`,
          r.customerPhone || '',
          r.channel || '',
          r.orderStatus || '',
          r.paymentMethod || '',
          r.paymentStatus || '',
          Math.round((r.totalPaise || 0) / 100),
          r.razorpayOrderId || '',
          r.razorpayPaymentId || '',
          r.signatureVerified ? 'YES' : 'NO',
          r.webhookVerified ? 'YES' : 'NO',
          r.reconState,
          r.createdAt || '',
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `elite-orders-razorpay-recon-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${filtered.length} reconciled rows to CSV`);
  };

  const handleSync = async (row) => {
    setBusyId(row._id);
    try {
      await syncRazorpayOrder(row._id);
      await loadRecon();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Razorpay sync failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleReconcile = async (row) => {
    const isCod = row.paymentMethod === 'COD';
    const note = window.prompt(
      isCod
        ? `Mark COD ₹${Math.round(row.totalPaise / 100)} collected & settled for ${row.orderNumber}? Optional rider/cash note:`
        : `Verify manual/UTR payment ₹${Math.round(row.totalPaise / 100)} for ${row.orderNumber}? Enter UTR / Reference ID:`,
      isCod ? `Rider ${row.riderName || 'counter'} cash settled` : ''
    );
    if (note === null) return;
    setBusyId(row._id);
    try {
      await reconcileOrderPayment(row._id, isCod ? 'MARK_COD_COLLECTED' : 'MARK_PAID', note);
      await loadRecon();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reconciliation failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRefund = async (row) => {
    const rupees = Math.round((row.totalPaise || 0) / 100);
    const reason = window.prompt(`Initiate refund of ₹${rupees} for ${row.orderNumber}? Enter reason:`, 'Customer cancellation / quality adjustment');
    if (!reason) return;
    setBusyId(row._id);
    try {
      await initiateOrderRefund(row._id, rupees, reason);
      await loadRecon();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Refund failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const webhookUrl = recon?.razorpay?.webhookUrl || 'https://elitenonveg.com/api/v1/payments/webhook/razorpay';

  return (
    <div className="space-y-4">
      {/* Summary Recon KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setFilterTab('MATCHED')}
          className={`rounded-2xl border p-4 text-left transition ${
            filterTab === 'MATCHED' ? 'border-[#0F2B40] bg-[#0F2B40] text-white' : 'border-slate-200 bg-white text-[#0F2B40] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider opacity-75">
            <span>Online Captured &amp; Verified</span>
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">
            ₹{Math.round((summary.onlineCapturedPaise || 0) / 100).toLocaleString('en-IN')}
          </div>
          <div className="mt-0.5 text-[11px] opacity-75">Razorpay + UPI/Card/Cash matched</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('ATTENTION')}
          className={`rounded-2xl border p-4 text-left transition ${
            filterTab === 'ATTENTION' ? 'border-[#D32323] bg-[#D32323] text-white' : 'border-slate-200 bg-white text-[#0F2B40] hover:border-[#D32323]/40'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider opacity-80">
            <span>Needs Recon / Mismatch</span>
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">{attentionCount}</div>
          <div className="mt-0.5 text-[11px] opacity-80">
            {summary.awaitingCaptureCount || 0} pending · {summary.failedCount || 0} failed · {summary.mismatchCount || 0} mismatch
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('COD_PENDING')}
          className={`rounded-2xl border p-4 text-left transition ${
            filterTab === 'COD_PENDING' ? 'border-[#0F2B40] bg-[#0F2B40] text-white' : 'border-slate-200 bg-white text-[#0F2B40] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider opacity-75">
            <span>COD Pending Handover</span>
            <Wallet className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">
            ₹{Math.round((summary.codPendingPaise || 0) / 100).toLocaleString('en-IN')}
          </div>
          <div className="mt-0.5 text-[11px] opacity-75">Awaiting rider settlement</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('COD_COLLECTED')}
          className={`rounded-2xl border p-4 text-left transition ${
            filterTab === 'COD_COLLECTED' ? 'border-[#0F2B40] bg-[#0F2B40] text-white' : 'border-slate-200 bg-white text-[#0F2B40] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider opacity-75">
            <span>COD Collected &amp; Settled</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">
            ₹{Math.round((summary.codCollectedPaise || 0) / 100).toLocaleString('en-IN')}
          </div>
          <div className="mt-0.5 text-[11px] opacity-75">Reconciled to store cash</div>
        </button>
      </section>

      {/* Razorpay Gateway & Webhook Status Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2B40] px-2.5 py-1 text-[11px] font-extrabold text-white">
              <Webhook className="h-3.5 w-3.5 text-[#D32323]" />
              Razorpay {recon?.razorpay?.mode ? String(recon.razorpay.mode).toUpperCase() : 'LIVE'}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                recon?.razorpay?.webhookConfigured
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              {recon?.razorpay?.webhookConfigured ? 'Webhook Secret Active' : 'Webhook Secret Pending'}
            </span>
            <code className="hidden sm:inline-block rounded-lg bg-[#F6F7F9] px-2.5 py-1 text-[11px] text-slate-600 border border-slate-200">
              {webhookUrl}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(webhookUrl);
                notify('Copied Razorpay Webhook URL');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:text-[#0F2B40]"
              title="Copy Webhook URL"
            >
              <Copy className="h-3 w-3" /> Copy URL
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowWebhooks((v) => !v)}
              className="rounded-xl border border-slate-200 bg-[#F6F7F9] px-3 py-1.5 text-xs font-bold text-[#0F2B40] hover:bg-slate-200/70"
            >
              Webhook Logs ({(recon?.recentWebhooks || []).length})
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0F2B40] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={loadRecon}
              className="rounded-xl border border-slate-200 bg-white p-1.5 text-[#0F2B40] hover:bg-slate-50"
              title="Refresh Reconciliation Ledger"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Webhook Events Drawer */}
        {showWebhooks && (
          <div className="rounded-xl border border-slate-200 bg-[#F6F7F9] p-3 text-xs space-y-2">
            <div className="font-extrabold text-[#0F2B40]">Recent Incoming Razorpay Webhook Events</div>
            {(recon?.recentWebhooks || []).length === 0 ? (
              <div className="text-slate-500 py-2">No webhook events logged yet.</div>
            ) : (
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 max-h-48 overflow-y-auto">
                {recon.recentWebhooks.map((w) => (
                  <div key={w._id || w.eventId} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-2">
                    <div className="min-w-0">
                      <div className="font-bold text-[#0F2B40] truncate">{w.eventType}</div>
                      <div className="text-[10px] text-slate-500">
                        {w.createdAt ? new Date(w.createdAt).toLocaleString('en-IN') : ''}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        w.processed && !w.error
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {w.verified ? 'Verified' : 'Unverified'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order #, Customer, Phone, pay_..., order_..., INV-..."
              className="w-full rounded-xl border border-slate-200 bg-[#F6F7F9] py-2 pl-9 pr-3 text-xs font-medium text-[#0F2B40] focus:border-[#D32323] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {FILTER_PILLS.map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterTab(pill.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  filterTab === pill.id
                    ? 'bg-[#0F2B40] text-white'
                    : 'bg-[#F6F7F9] text-slate-600 hover:bg-slate-200/70 hover:text-[#0F2B40]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Master Order List & Razorpay Recon Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="admin-table w-full text-left text-xs">
            <thead>
              <tr>
                <th>Order &amp; Invoice</th>
                <th>Customer &amp; Channel</th>
                <th>Amount &amp; Method</th>
                <th>Razorpay IDs &amp; Trust</th>
                <th>Recon State</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => {
                const badge = RECON_BADGE[row.reconState] || RECON_BADGE.MATCHED;
                const matchedOrder = (orders || []).find((o) => o._id === row._id || o.id === row.orderNumber);
                const isBusy = busyId === row._id;
                const needsRecon = ['COD_PENDING', 'AWAITING_CAPTURE', 'FAILED', 'MISMATCH'].includes(row.reconState);
                const canRefund =
                  canEdit &&
                  ['MATCHED', 'MANUAL_PAID'].includes(row.reconState) &&
                  row.paymentStatus !== 'REFUNDED';

                return (
                  <tr key={row._id}>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => openOrderInspector(row.orderNumber || row._id)}
                        className="font-extrabold text-[#0F2B40] hover:text-[#D32323] hover:underline"
                      >
                        {row.orderNumber}
                      </button>
                      <div className="mt-0.5 text-[10.5px] text-slate-500">
                        {row.invoiceNumber || 'No Invoice'} · {row.orderStatus}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-bold text-[#0F2B40]">{row.customerName}</div>
                      <div className="text-[11px] text-slate-500">
                        {row.customerPhone} · {row.channel}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-extrabold text-[#0F2B40]">
                        ₹{Math.round((row.totalPaise || 0) / 100).toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.paymentMethod} · {row.paymentStatus}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {row.razorpayOrderId || row.razorpayPaymentId ? (
                        <div className="space-y-0.5 font-mono text-[10.5px]">
                          {row.razorpayOrderId && <div className="text-slate-700">{row.razorpayOrderId}</div>}
                          {row.razorpayPaymentId && <div className="font-bold text-[#0F2B40]">{row.razorpayPaymentId}</div>}
                          <div className="flex items-center gap-1 pt-0.5 font-sans">
                            <span
                              className={`rounded px-1.5 py-0.2 text-[9.5px] font-bold ${
                                row.signatureVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {row.signatureVerified ? '✓ Sig' : 'No Sig'}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.2 text-[9.5px] font-bold ${
                                row.webhookVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {row.webhookVerified ? '✓ Hook' : 'No Hook'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {row.paymentMethod === 'COD' ? (row.riderName ? `Rider: ${row.riderName}` : 'Cash on Delivery') : 'Counter / Direct'}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {canEdit && row.razorpayOrderId && row.reconState !== 'MATCHED' && row.reconState !== 'REFUNDED' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSync(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-[#0F2B40] hover:border-[#D32323] hover:text-[#D32323] disabled:opacity-50"
                            title="Query live Razorpay API"
                          >
                            <RefreshCw className={`h-3 w-3 ${isBusy ? 'animate-spin' : ''}`} /> Sync RZP
                          </button>
                        )}
                        {canEdit && needsRecon && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReconcile(row)}
                            className="rounded-lg bg-[#D32323] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#A91818] disabled:opacity-50"
                          >
                            {row.paymentMethod === 'COD' ? 'Settle COD' : 'Mark Paid'}
                          </button>
                        )}
                        {canRefund && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRefund(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                            title="Issue Refund"
                          >
                            <RotateCcw className="h-3 w-3" /> Refund
                          </button>
                        )}
                        {matchedOrder && (
                          <button
                            type="button"
                            onClick={() => printThermalOrderSlip(matchedOrder, 'RECEIPT')}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-[#0F2B40] hover:bg-slate-100"
                            title="Print Order Receipt"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openOrderInspector(row.orderNumber || row._id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0F2B40] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
                        >
                          <Eye className="h-3 w-3" /> Open
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-xs text-slate-500">
                    No transactions or orders match the current reconciliation filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
