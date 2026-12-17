'use client';
import React, { useState } from 'react';
import { AdminProvider, useAdmin } from './context/AdminContext';
import Layout from './components/Layout';
import IncomingOrderPopup from './components/IncomingOrderPopup';
import DashboardPage from './pages/DashboardPage';
import OrdersPage from './pages/OrdersPage';
import GroceryPage from './pages/GroceryPage';
import DeliveryPage from './pages/DeliveryPage';
import CrmPage from './pages/CrmPage';
import AnalyticsPage from './pages/AnalyticsPage';
import SeoPage from './pages/SeoPage';
import WhatsAppSuitePage from './pages/WhatsAppSuitePage';
import CmsPage from './pages/CmsPage';
import McpPage from './pages/McpPage';
import IntegrationsPage from './pages/IntegrationsPage';
import PaymentsPage from './pages/PaymentsPage';
import RbacPage from './pages/RbacPage';
import { AdminSupportTicketsPage } from '../views/CmsAndTicketsPages';

const PAGES = {
  dashboard: DashboardPage,
  orders: OrdersPage,
  grocery: GroceryPage,
  delivery: DeliveryPage,
  cms: CmsPage,
  crm: CrmPage,
  tickets: AdminSupportTicketsPage,
  analytics: AnalyticsPage,
  seo: SeoPage,
  whatsapp: WhatsAppSuitePage,
  mcp: McpPage,
  integrations: IntegrationsPage,
  payments: PaymentsPage,
  rbac: RbacPage,
};

function AdminLoginGate() {
  const { loginAdmin } = useAdmin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginAdmin(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed. Ensure API server (:5000) is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#0F2B40] p-4">
      <div className="pointer-events-none absolute -top-28 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#D32323]/20 blur-3xl" />
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-7 shadow-2xl space-y-5">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#E52B2B] to-[#A91818] text-sm font-black text-white shadow-md shadow-red-900/30">
            EN
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-[#0F2B40]">Elite Nonveg Admin</h1>
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                LIVE
              </span>
            </div>
            <p className="text-xs text-slate-500">Super Admin Control OS · MongoDB, Storefront &amp; Rider Sync</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Staff Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@elitenonveg.com"
              autoComplete="username"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-[#0F2B40] outline-none focus:border-[#D32323] focus:bg-white transition"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="current-password"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-[#0F2B40] outline-none focus:border-[#D32323] focus:bg-white transition"
            />
          </div>
          {error && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#D32323] hover:bg-[#A91818] disabled:opacity-60 py-2.5 text-sm font-bold text-white shadow-sm shadow-red-600/25 transition cursor-pointer"
          >
            {loading ? 'Signing In...' : 'Sign In to Control Center'}
          </button>
        </form>
      </div>
    </div>
  );
}

function AdminShell() {
  const { activeModule, authUser, authChecked } = useAdmin();
  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0F2B40] text-white text-xs font-bold">
        Loading Elite Nonveg Admin Control Center...
      </div>
    );
  }
  if (!authUser) {
    return <AdminLoginGate />;
  }
  const ActivePage = PAGES[activeModule] || DashboardPage;
  return (
    <Layout>
      <ActivePage />
      <IncomingOrderPopup />
    </Layout>
  );
}

export default function App({ initialModule = 'dashboard', initialSubTab }) {
  if (typeof window !== 'undefined' && initialSubTab) {
    try {
      window.localStorage.setItem(`elite_subtab_${initialModule}`, initialSubTab);
    } catch {
      // ignore storage failure
    }
  }
  return (
    <AdminProvider initialModule={initialModule}>
      <AdminShell />
    </AdminProvider>
  );
}
