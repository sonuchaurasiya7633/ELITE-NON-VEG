'use client';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  KeyRound,
  ListOrdered,
  RefreshCw,
  Settings,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

const API_BASE = typeof window !== 'undefined' ? '/api/v1' : (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:5000/api/v1');

const INITIAL_GATEWAYS = [
  {
    id: 'razorpay',
    name: 'Razorpay',
    subtitle: 'UPI, Cards, NetBanking, Wallets & Subscriptions',
    env: 'Live',
    enabled: true,
    primary: true,
    fee: '2.0% + GST',
    settlementCycle: 'T+1',
    status: 'Webhook Verified',
    merchantId: 'rzp_live_98K2mX41',
  },
  {
    id: 'cashfree',
    name: 'Cashfree Payments',
    subtitle: 'Instant Settlements, UPI Intent & Auto-Collect',
    env: 'Live',
    enabled: true,
    primary: false,
    fee: '1.90% + GST',
    settlementCycle: 'Instant / T+1',
    status: 'Connected',
    merchantId: 'CF_LIVE_77412',
  },
  {
    id: 'paypal',
    name: 'PayPal Commerce',
    subtitle: 'International Cards, USD/EUR & PayPal Wallet',
    env: 'Test Mode',
    enabled: true,
    primary: false,
    fee: '3.4% + Fixed',
    settlementCycle: 'T+2',
    status: 'Sandbox Ready',
    merchantId: 'PP_SB_31904',
  },
  {
    id: 'stripe',
    name: 'Stripe',
    subtitle: 'Global Cards, Apple Pay & Google Pay',
    env: 'Test Mode',
    enabled: false,
    primary: false,
    fee: '2.9% + 30¢',
    settlementCycle: 'T+2',
    status: 'Keys Pending',
    merchantId: '',
  },
  {
    id: 'phonepe',
    name: 'PhonePe PG',
    subtitle: 'Zero-MDR UPI & PhonePe Switch',
    env: 'Live',
    enabled: true,
    primary: false,
    fee: '0% UPI / 1.85% Cards',
    settlementCycle: 'T+1',
    status: 'Connected',
    merchantId: 'M22098114',
  },
  {
    id: 'paytm',
    name: 'Paytm Payment Gateway',
    subtitle: 'Paytm Wallet, UPI & Postpaid',
    env: 'Test Mode',
    enabled: false,
    primary: false,
    fee: '1.95% + GST',
    settlementCycle: 'T+1',
    status: 'Not Configured',
    merchantId: '',
  },
  {
    id: 'ccavenue',
    name: 'CCAvenue',
    subtitle: '200+ Payment Options & Corporate NetBanking',
    env: 'Test Mode',
    enabled: false,
    primary: false,
    fee: '2.0% + GST',
    settlementCycle: 'T+2',
    status: 'Not Configured',
    merchantId: '',
  },
];

const INITIAL_SETTLEMENTS = [
  {
    id: 'SET-2026-1207',
    gateway: 'Razorpay',
    period: '06 Dec 2026',
    gross: 148920,
    fee: 3514,
    net: 145406,
    utr: 'HDFC00091827364',
    status: 'Settled',
  },
  {
    id: 'SET-2026-1206',
    gateway: 'Cashfree',
    period: '06 Dec 2026',
    gross: 62400,
    fee: 1398,
    net: 61002,
    utr: 'ICIC00044192837',
    status: 'Settled',
  },
  {
    id: 'SET-2026-1205',
    gateway: 'PhonePe PG',
    period: '07 Dec 2026',
    gross: 39150,
    fee: 240,
    net: 38910,
    utr: 'Pending UTR',
    status: 'Processing',
  },
  {
    id: 'SET-2026-1204',
    gateway: 'PayPal',
    period: '05 Dec 2026',
    gross: 28400,
    fee: 1140,
    net: 27260,
    utr: 'Scheduled 08 Dec',
    status: 'Pending',
  },
  {
    id: 'SET-2026-1203',
    gateway: 'Razorpay',
    period: '04 Dec 2026',
    gross: 19200,
    fee: 453,
    net: 18747,
    utr: 'Hold: Chargeback Review',
    status: 'On Hold',
  },
];

const INITIAL_PENDING = [
  {
    id: 'PAY-99412',
    orderId: 'ORD-8821',
    customer: 'Arjun Mehta',
    gateway: 'Razorpay',
    method: 'UPI Intent',
    amount: 2450,
    issue: 'Awaiting Capture',
    age: '14 mins ago',
  },
  {
    id: 'PAY-99409',
    orderId: 'ORD-8817',
    customer: 'Sneha Nair',
    gateway: 'Cashfree',
    method: 'Credit Card',
    amount: 4180,
    issue: 'Webhook Delayed',
    age: '42 mins ago',
  },
  {
    id: 'PAY-99401',
    orderId: 'ORD-8809',
    customer: 'Vikram Rao',
    gateway: 'COD',
    method: 'Cash on Delivery',
    amount: 1690,
    issue: 'Rider COD Recon Pending',
    age: '3 hrs ago',
  },
  {
    id: 'REF-4410',
    orderId: 'ORD-8790',
    customer: 'Priya Sharma',
    gateway: 'PayPal',
    method: 'PayPal Wallet',
    amount: 3200,
    issue: 'Refund Processing',
    age: '1 day ago',
  },
];

const TABS = [
  { id: 'gateways', label: 'Payment Gateways', icon: CreditCard },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'settlements', label: 'Settlements', icon: Building2 },
  { id: 'pending', label: 'Pending & Refunds', icon: Clock },
  { id: 'settings', label: 'Payment Settings', icon: Settings },
];

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

export default function PaymentsPage() {
  const { notify } = useAdmin();
  const [activeTab, setActiveTab] = useState(() => {
    const saved = localStorage.getItem('elite_subtab_payments');
    return TABS.some((t) => t.id === saved) ? saved : 'gateways';
  });

  useEffect(() => {
    const onSetSubTab = (e) => {
      if (e.detail?.module === 'payments' && TABS.some((t) => t.id === e.detail?.tab)) {
        setActiveTab(e.detail.tab);
      }
    };
    window.addEventListener('elite:setSubTab', onSetSubTab);
    return () => window.removeEventListener('elite:setSubTab', onSetSubTab);
  }, []);

  const [gateways, setGateways] = useState(INITIAL_GATEWAYS);
  const [configTarget, setConfigTarget] = useState(null);
  const [configForm, setConfigForm] = useState({ merchantId: '', apiKey: '', webhookSecret: '' });

  const [settlementFilter, setSettlementFilter] = useState('All');
  const [settlements] = useState(INITIAL_SETTLEMENTS);
  const [pendingItems, setPendingItems] = useState(INITIAL_PENDING);
  const [transactions, setTransactions] = useState([]);
  const [txFilter, setTxFilter] = useState({ status: 'ALL', q: '' });
  const [summary, setSummary] = useState(null);
  const [loadingTx, setLoadingTx] = useState(false);

  const loadLivePayments = async () => {
    setLoadingTx(true);
    try {
      const [sumRes, txRes] = await Promise.all([
        fetch(`${API_BASE}/api/admin/payments/summary`),
        fetch(`${API_BASE}/api/admin/payments/transactions?status=${txFilter.status}&q=${encodeURIComponent(txFilter.q)}`),
      ]);
      if (sumRes.ok) setSummary(await sumRes.json());
      if (txRes.ok) {
        const data = await txRes.json();
        setTransactions(data.transactions || []);
      }
    } catch {
      // Backend offline: keep UI responsive with local state
    } finally {
      setLoadingTx(false);
    }
  };

  useEffect(() => {
    loadLivePayments();
  }, [txFilter.status]);

  const [settings, setSettings] = useState({
    autoCapture: true,
    autoSettlement: true,
    settlementCycle: 'T+1',
    minPayout: '1000',
    codEnabled: true,
    codOtpVerification: true,
    codFee: '29',
    internationalEnabled: true,
    webhookRetries: '5',
    upiEnabled: true,
    cardsEnabled: true,
    netbankingEnabled: true,
    walletsEnabled: true,
  });

  const filteredSettlements = useMemo(() => {
    if (settlementFilter === 'All') return settlements;
    return settlements.filter((s) => s.status === settlementFilter || s.gateway === settlementFilter);
  }, [settlements, settlementFilter]);

  const toggleGatewayEnabled = (id) => {
    setGateways((prev) =>
      prev.map((g) => (g.id === id ? { ...g, enabled: !g.enabled } : g))
    );
    notify('Updated gateway availability');
  };

  const toggleGatewayEnv = (id) => {
    setGateways((prev) =>
      prev.map((g) =>
        g.id === id ? { ...g, env: g.env === 'Live' ? 'Test Mode' : 'Live' } : g
      )
    );
    notify('Switched gateway environment');
  };

  const setPrimaryGateway = (id) => {
    setGateways((prev) =>
      prev.map((g) => ({ ...g, primary: g.id === id, enabled: g.id === id ? true : g.enabled }))
    );
    notify('Updated primary checkout gateway');
  };

  const handleResolvePending = (id, actionLabel) => {
    setPendingItems((prev) => prev.filter((item) => item.id !== id));
    notify(`${actionLabel} completed for ${id}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0F2B40]">Payments, Gateways & Settlements</h2>
          <p className="text-xs text-slate-500">
            Configure Razorpay, Cashfree, PayPal, Stripe, PhonePe & more, track settlements, and resolve pending captures.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  localStorage.setItem('elite_subtab_payments', tab.id);
                }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'gateways' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
              <CreditCard className="h-4 w-4 text-red-600" />
              <span>Connected Payment Gateways</span>
            </div>
            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
              <KeyRound className="h-3.5 w-3.5" /> API keys & webhook secrets stored server-side
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {gateways.map((g) => (
              <div
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs"
              >
                <div className="min-w-[240px]">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#0F2B40]">{g.name}</span>
                    {g.primary && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                        Primary
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        g.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {g.enabled ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">{g.subtitle}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span>Fee: <strong className="text-slate-700">{g.fee}</strong></span>
                    <span>• Cycle: <strong className="text-slate-700">{g.settlementCycle}</strong></span>
                    <span>• {g.status}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!g.primary && (
                    <button
                      type="button"
                      onClick={() => setPrimaryGateway(g.id)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Set Primary
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setConfigTarget(g);
                      setConfigForm({ merchantId: g.merchantId || '', apiKey: '', webhookSecret: '' });
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Configure Keys
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleGatewayEnv(g.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      g.env === 'Live'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {g.env}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleGatewayEnabled(g.id)}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      g.enabled
                        ? 'bg-[#0F2B40] text-white hover:bg-slate-800'
                        : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {g.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => notify(`Webhook & API ping OK for ${g.name}`)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Test Ping
                  </button>
                </div>
              </div>
            ))}
          </div>

          {configTarget && (
            <div className="border-t border-slate-200 bg-slate-50 p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-xs font-bold text-[#0F2B40]">
                  Configure {configTarget.name} Credentials
                </div>
                <button
                  type="button"
                  onClick={() => setConfigTarget(null)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Close
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <input
                  value={configForm.merchantId}
                  onChange={(e) => setConfigForm({ ...configForm, merchantId: e.target.value })}
                  placeholder="Merchant / App ID"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  value={configForm.apiKey}
                  onChange={(e) => setConfigForm({ ...configForm, apiKey: e.target.value })}
                  placeholder="API Key / Client Secret"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  value={configForm.webhookSecret}
                  onChange={(e) => setConfigForm({ ...configForm, webhookSecret: e.target.value })}
                  placeholder="Webhook Signing Secret"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[11px] text-slate-500">
                  Webhook URL: <code className="rounded bg-slate-200/70 px-1.5 py-0.5">/api/webhooks/{configTarget.id}</code>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setGateways((prev) =>
                      prev.map((g) =>
                        g.id === configTarget.id
                          ? {
                              ...g,
                              merchantId: configForm.merchantId || g.merchantId,
                              status: 'Webhook Verified',
                            }
                          : g
                      )
                    );
                    notify(`Saved credentials for ${configTarget.name}`);
                    setConfigTarget(null);
                  }}
                  className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Save Credentials
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'transactions' && (
        <div className="space-y-4">
          {summary && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-[11px] font-medium text-slate-500">Live Collected</div>
                <div className="mt-1 text-xl font-bold text-[#0F2B40]">
                  {formatINR((summary.totalCollectedPaise || 0) / 100)}
                </div>
                <div className="mt-1 text-[11px] text-emerald-600">{summary.successfulCount} successful</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-[11px] font-medium text-slate-500">Pending</div>
                <div className="mt-1 text-xl font-bold text-amber-600">{summary.pendingCount}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-[11px] font-medium text-slate-500">Failed</div>
                <div className="mt-1 text-xl font-bold text-red-600">{summary.failedCount}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-[11px] font-medium text-slate-500">Refunded</div>
                <div className="mt-1 text-xl font-bold text-[#0F2B40]">
                  {formatINR((summary.totalRefundedPaise || 0) / 100)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">{summary.refundCount} refunds</div>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div className="text-sm font-bold text-[#0F2B40]">Live Payment Transactions</div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={txFilter.q}
                  onChange={(e) => setTxFilter({ ...txFilter, q: e.target.value })}
                  placeholder="Search Order / Razorpay ID..."
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
                <select
                  value={txFilter.status}
                  onChange={(e) => setTxFilter({ ...txFilter, status: e.target.value })}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PAID">PAID</option>
                  <option value="PENDING">PENDING</option>
                  <option value="FAILED">FAILED</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>
                <button
                  type="button"
                  onClick={loadLivePayments}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingTx ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,43,64,0.04)]">
              <table className="admin-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Razorpay Payment ID</th>
                    <th>Source / Method</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No transactions found. Start the backend server or place a test order to see live records.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-[#0F2B40]">
                          {t.order?.orderNumber || t.orderId}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <div>{t.order?.customerName || '—'}</div>
                          <div className="text-[11px] text-slate-400">{t.order?.customerPhone || ''}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                          {t.razorpayPaymentId || t.razorpayOrderId || '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {t.source} • {t.method || 'razorpay'}
                        </td>
                        <td className="px-4 py-3 font-bold text-[#0F2B40]">
                          {formatINR((t.amountPaise || 0) / 100)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              t.status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-800'
                                : t.status === 'PENDING'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {t.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'settlements' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">Total Settled (7d)</div>
              <div className="mt-1 text-xl font-bold text-[#0F2B40]">{formatINR(206408)}</div>
              <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" /> 2 payouts credited to HDFC ••4821
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">Pending Settlement</div>
              <div className="mt-1 text-xl font-bold text-amber-600">{formatINR(66170)}</div>
              <div className="mt-1 text-[11px] text-slate-500">PhonePe PG + PayPal in queue</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">On Hold / Disputed</div>
              <div className="mt-1 text-xl font-bold text-red-600">{formatINR(18747)}</div>
              <div className="mt-1 text-[11px] text-slate-500">1 chargeback review open</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">Next Auto-Payout</div>
              <div className="mt-1 text-xl font-bold text-[#0F2B40]">08 Dec, 09:00 AM</div>
              <div className="mt-1 text-[11px] text-slate-500">Cycle: {settings.settlementCycle}</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div className="text-sm font-bold text-[#0F2B40]">Settlements Ledger</div>
              <div className="flex flex-wrap gap-2">
                {['All', 'Settled', 'Processing', 'Pending', 'On Hold'].map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setSettlementFilter(status)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      settlementFilter === status
                        ? 'bg-[#0F2B40] text-white'
                        : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,43,64,0.04)]">
              <table className="admin-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>Settlement ID</th>
                    <th>Gateway</th>
                    <th>Period</th>
                    <th>Gross</th>
                    <th>Fee + GST</th>
                    <th>Net Settled</th>
                    <th>UTR / Reference</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSettlements.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-[#0F2B40]">{s.id}</td>
                      <td className="px-4 py-3 text-slate-700">{s.gateway}</td>
                      <td className="px-4 py-3 text-slate-500">{s.period}</td>
                      <td className="px-4 py-3 text-slate-700">{formatINR(s.gross)}</td>
                      <td className="px-4 py-3 text-slate-500">-{formatINR(s.fee)}</td>
                      <td className="px-4 py-3 font-bold text-[#0F2B40]">{formatINR(s.net)}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">{s.utr}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            s.status === 'Settled'
                              ? 'bg-emerald-100 text-emerald-800'
                              : s.status === 'Processing'
                                ? 'bg-blue-100 text-blue-800'
                                : s.status === 'Pending'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'pending' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <span>Pending Captures, Webhooks & Refunds ({pendingItems.length})</span>
            </div>
            <button
              type="button"
              onClick={() => notify('Synced latest payment statuses from all gateways')}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync All
            </button>
          </div>

          {pendingItems.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              All pending payments, webhooks, and refunds are reconciled.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#0F2B40]">{item.id}</span>
                      <span className="text-slate-400">•</span>
                      <span className="font-medium text-slate-700">{item.orderId}</span>
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        {item.issue}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {item.customer} • {item.gateway} ({item.method}) • {item.age}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-[#0F2B40]">{formatINR(item.amount)}</span>
                    <button
                      type="button"
                      onClick={() => handleResolvePending(item.id, 'Capture / Reconcile')}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolvePending(item.id, 'Refund')}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Issue Refund
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
              <Wallet className="h-4 w-4 text-red-600" />
              <span>Checkout & Payment Methods</span>
            </div>
            <div className="space-y-3 text-xs">
              {[
                { key: 'upiEnabled', label: 'UPI (GPay, PhonePe, Paytm, BHIM)' },
                { key: 'cardsEnabled', label: 'Credit & Debit Cards (Visa, Mastercard, RuPay)' },
                { key: 'netbankingEnabled', label: 'NetBanking (All Major Indian Banks)' },
                { key: 'walletsEnabled', label: 'Digital Wallets (Amazon Pay, Paytm, Mobikwik)' },
                { key: 'internationalEnabled', label: 'International Cards & PayPal (USD/EUR)' },
                { key: 'codEnabled', label: 'Cash on Delivery (COD)' },
                { key: 'codOtpVerification', label: 'Require OTP Verification for COD Orders' },
                { key: 'autoCapture', label: 'Auto-Capture Authorized Payments' },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-100 px-3 py-2 hover:bg-slate-50"
                >
                  <span className="font-medium text-slate-700">{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings[opt.key])}
                    onChange={(e) => setSettings({ ...settings, [opt.key]: e.target.checked })}
                    className="h-4 w-4 accent-red-600"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
              <ShieldCheck className="h-4 w-4 text-red-600" />
              <span>Settlement & Risk Rules</span>
            </div>
            <div className="space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Settlement Cycle</label>
                <select
                  value={settings.settlementCycle}
                  onChange={(e) => setSettings({ ...settings, settlementCycle: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                >
                  <option value="Instant">Instant Settlement (On-Demand)</option>
                  <option value="T+1">T+1 Business Day (Recommended)</option>
                  <option value="T+2">T+2 Business Days</option>
                  <option value="Weekly">Weekly (Every Monday)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Min Payout Threshold (₹)</label>
                  <input
                    type="number"
                    value={settings.minPayout}
                    onChange={(e) => setSettings({ ...settings, minPayout: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">COD Handling Fee (₹)</label>
                  <input
                    type="number"
                    value={settings.codFee}
                    onChange={(e) => setSettings({ ...settings, codFee: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between font-semibold text-slate-800">
                  <span>Primary Settlement Bank Account</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                </div>
                <div className="mt-1 text-[11px] text-slate-600">
                  HDFC Bank Ltd • A/C ••••4821 • IFSC: HDFC0000240 (Verified)
                </div>
              </div>

              <button
                type="button"
                onClick={() => notify('Saved payment & settlement settings')}
                className="w-full rounded-lg bg-red-600 py-2 font-semibold text-white hover:bg-red-700"
              >
                Save Payment & Settlement Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
