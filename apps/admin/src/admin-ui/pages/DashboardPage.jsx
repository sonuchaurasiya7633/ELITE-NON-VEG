'use client';
import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bike,
  CheckCircle2,
  ClipboardList,
  IndianRupee,
  LayoutGrid,
  List,
  MessageSquare,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingBasket,
  Store,
  Truck,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { isOpenOrder } from '../data/orderSteps';
import OrderGridCard, { getTwoColorStatusStyle } from '../components/OrderGridCard';

export default function DashboardPage() {
  const {
    authUser,
    orders,
    meatOrders,
    groceryOrders,
    products,
    groceryProducts,
    riders,
    tickets,
    liveConnected,
    syncing,
    refreshLiveData,
    updateOrderStatus,
    advanceOrderStage,
    assignRiderToOrder,
    openOrderInspector,
    quickAdjustProductStock,
    toggleProductStatus,
    reconcileRiderCod,
    setActiveModule,
    openModule,
    can,
  } = useAdmin();

  const [meatFilter, setMeatFilter] = useState('all');
  const [meatSearch, setMeatSearch] = useState('');
  const [meatView, setMeatView] = useState('grid');
  const canEdit = can('orders', 'edit');

  const metrics = useMemo(() => {
    const safeOrders = orders || [];
    const safeMeat = meatOrders || [];
    const safeGroceryOrders = groceryOrders || [];
    const safeProducts = products || [];
    const safeGroceryProducts = groceryProducts || [];
    const safeRiders = riders || [];
    const safeTickets = tickets || [];

    const sold = (list) => list.filter((o) => !['Awaiting Payment', 'Cancelled', 'Delivery Failed', 'Refund Pending', 'Refunded'].includes(o.status));
    const istDay = (date) => new Date(date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const soldToday = sold(safeOrders).filter((o) => o.createdAt && istDay(o.createdAt) === istDay(Date.now()));
    const totalRevenue = soldToday.reduce((acc, o) => acc + (Number(o.amount) || 0), 0);
    const groceryRevenue = sold(safeGroceryOrders).reduce((acc, o) => acc + (Number(o.amount) || 0), 0);
    const avgOrderValue = soldToday.length > 0 ? Math.round(totalRevenue / soldToday.length) : 0;
    const newOrders = safeOrders.filter((o) => o.status === 'New Order' || o.status === 'New').length;
    const onlineRiders = safeRiders.filter((r) => r.isAvailable !== false && r.isActive !== false).length;
    const totalPendingCod = safeRiders.reduce(
      (sum, r) => sum + Math.round((Number(r.stats?.pendingCodPaise ?? r.pendingCodPaise) || 0) / 100),
      0
    );
    const lowStockCount = safeProducts.filter((p) => Number(p.stock) <= Number(p.threshold || 10)).length;
    const openTickets = safeTickets.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length;

    return {
      ordersToday: soldToday.length,
      openOrders: safeOrders.filter(isOpenOrder).length,
      meatOrderCount: safeMeat.length,
      groceryOrderCount: safeGroceryOrders.length,
      groceryProductCount: safeGroceryProducts.length,
      groceryRevenue,
      totalRevenue,
      avgOrderValue,
      newOrders,
      onlineRiders,
      totalRiders: safeRiders.length,
      totalPendingCod,
      lowStockCount,
      totalProducts: safeProducts.length,
      openTickets,
    };
  }, [orders, meatOrders, groceryOrders, products, groceryProducts, riders, tickets]);

  const filteredMeatOrders = useMemo(() => {
    const list = meatOrders || [];
    const q = meatSearch.trim().toLowerCase();
    return list.filter((o) => {
      if (meatFilter === 'new' && !(o.status === 'New Order' || o.status === 'New')) return false;
      if (meatFilter === 'active' && ['Delivered', 'Cancelled', 'Refunded'].includes(o.status)) return false;
      if (meatFilter === 'delivered' && o.status !== 'Delivered') return false;
      if (!q) return true;
      return (
        String(o.id || '').toLowerCase().includes(q) ||
        String(o.customer || '').toLowerCase().includes(q) ||
        String(o.item || '').toLowerCase().includes(q)
      );
    });
  }, [meatOrders, meatFilter, meatSearch]);

  const istDateLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date());
    } catch {
      return 'Hyderabad Operations';
    }
  }, []);

  // Strict 2-Color KPI System: Brand Red (#D32323) & Executive Charcoal (#0F2B40)
  const kpiCards = [
    {
      label: 'Open Orders',
      value: metrics.openOrders,
      meta: `${metrics.newOrders} new, not accepted yet`,
      icon: ShoppingBag,
      tone: 'red',
      target: 'orders',
    },
    {
      label: 'Sales Today',
      value: `₹${metrics.totalRevenue.toLocaleString('en-IN')}`,
      meta: `${metrics.ordersToday} orders · ₹${metrics.avgOrderValue.toLocaleString('en-IN')} each`,
      icon: IndianRupee,
      tone: 'dark',
      target: 'analytics',
      tab: 'business',
    },
    {
      label: 'Grocery & Pantry',
      value: `${metrics.groceryOrderCount} / ${metrics.groceryProductCount}`,
      meta: `₹${metrics.groceryRevenue.toLocaleString('en-IN')} · orders / SKUs`,
      icon: ShoppingBasket,
      tone: 'dark',
      target: 'grocery',
    },
    {
      label: 'Online Riders',
      value: `${metrics.onlineRiders}/${metrics.totalRiders}`,
      meta: `₹${metrics.totalPendingCod.toLocaleString('en-IN')} COD held`,
      icon: Bike,
      tone: 'red',
      target: 'delivery',
    },
    {
      label: 'Low-Stock SKUs',
      value: metrics.lowStockCount,
      meta: `${metrics.totalProducts} total SKUs`,
      icon: Package,
      tone: 'dark',
      target: 'cms',
      tab: 'products',
    },
    {
      label: 'Support Tickets',
      value: metrics.openTickets,
      meta: metrics.openTickets > 0 ? 'Needs admin reply' : 'All resolved',
      icon: MessageSquare,
      tone: metrics.openTickets > 0 ? 'red' : 'dark',
      target: 'tickets',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive 2-Color Command Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0F2B40] px-5 py-5 text-white shadow-sm sm:px-6">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#D32323]/25 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D32323] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                {liveConnected ? 'LIVE SYNC' : 'CONNECTED'}
              </span>
              <span className="text-[11px] font-medium text-slate-400">{istDateLabel} · Hyderabad Hub</span>
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
              Control Dashboard — {authUser?.name || 'Elite Owner'}
            </h2>
            <p className="text-xs text-slate-300">
              <strong className="text-white">{metrics.meatOrderCount}</strong> Fresh Meat orders ·{' '}
              <strong className="text-white">{metrics.groceryOrderCount}</strong> Grocery orders ·{' '}
              <strong className="text-white">{metrics.onlineRiders}</strong> riders online ·{' '}
              <strong className="text-white">{metrics.openTickets}</strong> open support tickets
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveModule('orders')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D32323] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#A91818] transition"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              All Orders
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('grocery')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#0F2B40] hover:bg-slate-100 transition"
            >
              <ShoppingBasket className="h-3.5 w-3.5 text-[#D32323]" />
              Grocery Hub ({metrics.groceryOrderCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('delivery')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 transition"
            >
              <Truck className="h-3.5 w-3.5" />
              Riders
            </button>
            <button
              type="button"
              onClick={() => openModule('cms', 'pages')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 transition"
            >
              <Store className="h-3.5 w-3.5" />
              CMS
            </button>
          </div>
        </div>
      </section>

      {/* 6 Strict 2-Color KPI Cards */}
      <section className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          const isRed = k.tone === 'red';
          return (
            <button
              key={k.label}
              type="button"
              onClick={() => openModule(k.target, k.tab)}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-[0_1px_2px_rgba(20,21,24,0.04)] transition hover:-translate-y-0.5 hover:border-[#D32323]/40 hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{k.label}</span>
                <span
                  className={`rounded-xl p-2 ${
                    isRed ? 'bg-[#FFF1F1] text-[#D32323]' : 'bg-[#0F2B40] text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-xl font-extrabold tracking-tight text-[#0F2B40] sm:text-2xl">{k.value}</span>
                <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-[#D32323]" />
              </div>
              <span className="mt-1 truncate text-[11px] font-medium text-slate-500">{k.meta}</span>
            </button>
          );
        })}
      </section>

      {/* ===================================================================== */}
      {/* SECTION 1: FRESH MEAT & SEAFOOD ORDERS — 2-COLOR GRID CARD LAYOUT     */}
      {/* ===================================================================== */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#D32323] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                Fresh Meat &amp; Seafood
              </span>
              <h3 className="text-sm font-extrabold tracking-tight text-[#0F2B40] sm:text-base">
                Active Orders Grid ({filteredMeatOrders.length})
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Clean card view for fast kitchen accept, cutting instructions, OTP check, and 1-click rider dispatch
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={meatSearch}
                onChange={(e) => setMeatSearch(e.target.value)}
                placeholder="Search ID, customer..."
                className="w-40 sm:w-48 rounded-xl border border-slate-200 bg-[#F6F7F9] py-1.5 pl-8 pr-3 text-xs focus:border-[#D32323] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex rounded-xl border border-slate-200 bg-[#F6F7F9] p-0.5 text-[11px] font-bold">
              {[
                { id: 'all', label: `All (${meatOrders.length})` },
                { id: 'new', label: 'New' },
                { id: 'active', label: 'Active' },
                { id: 'delivered', label: 'Done' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMeatFilter(tab.id)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    meatFilter === tab.id ? 'bg-[#D32323] text-white' : 'text-slate-600 hover:text-[#0F2B40]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex rounded-xl border border-slate-200 bg-[#F6F7F9] p-0.5">
              <button
                type="button"
                onClick={() => setMeatView('grid')}
                className={`rounded-lg p-1.5 transition ${
                  meatView === 'grid' ? 'bg-[#0F2B40] text-white' : 'text-slate-500'
                }`}
                title="Grid Cards View"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMeatView('table')}
                className={`rounded-lg p-1.5 transition ${
                  meatView === 'table' ? 'bg-[#0F2B40] text-white' : 'text-slate-500'
                }`}
                title="Table View"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={refreshLiveData}
              className="rounded-xl border border-slate-200 bg-white p-1.5 text-[#0F2B40] hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {filteredMeatOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-10 text-center text-xs text-slate-500">
            <CheckCircle2 className="mx-auto mb-1.5 h-7 w-7 text-[#0F2B40]" />
            No fresh meat orders in this filter right now.
          </div>
        ) : meatView === 'grid' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredMeatOrders.slice(0, 6).map((o) => (
              <OrderGridCard
                key={o.id}
                order={o}
                riders={riders}
                canEdit={canEdit}
                onAccept={(id) => updateOrderStatus(id, 'Confirmed')}
                onNextStage={(id) => advanceOrderStage(id)}
                onAssignRider={(id, rId) => assignRiderToOrder(id, rId)}
                onInspect={(id) => openOrderInspector(id)}
              />
            ))}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="admin-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Items &amp; Cut</th>
                    <th>Bill</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMeatOrders.slice(0, 8).map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-extrabold text-[#0F2B40]">
                        <button type="button" onClick={() => openOrderInspector(o.id)} className="hover:text-[#D32323] hover:underline">
                          {o.id}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#0F2B40]">{o.customer}</td>
                      <td className="px-4 py-3 text-slate-700">
                        {o.item} ({o.cut})
                      </td>
                      <td className="px-4 py-3 font-extrabold text-[#0F2B40]">₹{o.amount}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${getTwoColorStatusStyle(o.status)}`}>
                          {o.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openOrderInspector(o.id)}
                          className="rounded-lg bg-[#0F2B40] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* SECTION 2: DEDICATED GROCERY & PANTRY ORDERS + PRODUCTS GRID          */}
      {/* ===================================================================== */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0F2B40] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                <ShoppingBasket className="h-3 w-3 text-[#D32323]" /> Dedicated Grocery Category
              </span>
              <h3 className="text-sm font-extrabold tracking-tight text-[#0F2B40] sm:text-base">
                Grocery &amp; Pantry Orders ({groceryOrders.length}) &amp; Products ({groceryProducts.length})
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              All grocery orders &amp; pantry products shown cleanly in a separate 2-color grid section
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('grocery')}
            className="rounded-xl bg-[#0F2B40] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition"
          >
            Open Full Grocery Hub →
          </button>
        </div>

        {/* 2A. Grocery Orders Card Grid */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0F2B40]">
              Grocery Customer Orders ({groceryOrders.length})
            </h4>
            <span className="text-xs font-extrabold text-[#D32323]">
              Revenue: ₹{metrics.groceryRevenue.toLocaleString('en-IN')}
            </span>
          </div>

          {(groceryOrders || []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-[#F6F7F9] py-6 text-center text-xs text-slate-500">
              No grocery orders yet. Any customer grocery order automatically appears here.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {groceryOrders.slice(0, 6).map((o) => (
                <OrderGridCard
                  key={o.id}
                  order={o}
                  riders={riders}
                  canEdit={canEdit}
                  onAccept={(id) => updateOrderStatus(id, 'Confirmed')}
                  onNextStage={(id) => advanceOrderStage(id)}
                  onAssignRider={(id, rId) => assignRiderToOrder(id, rId)}
                  onInspect={(id) => openOrderInspector(id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* 2B. Live Grocery Products Direct Card Grid */}
        <div className="space-y-2.5 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0F2B40]">
              Live Grocery Products ({groceryProducts.length})
            </h4>
            <button
              type="button"
              onClick={() => setActiveModule('grocery')}
              className="text-xs font-bold text-[#D32323] hover:underline"
            >
              + Add Grocery Product →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(groceryProducts || []).slice(0, 6).map((p) => {
              const isLow = Number(p.stock || 0) <= Number(p.threshold || 10);
              return (
                <div
                  key={p.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F9FAFB] p-3.5 transition hover:border-slate-300"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#0F2B40]">{p.name}</div>
                      <div className="mt-0.5 font-mono text-[10.5px] text-slate-500">
                        {p.sku} · {p.weight}
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-extrabold text-[#D32323]">₹{p.price}</span>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => quickAdjustProductStock(p, -5)}
                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#0F2B40] hover:bg-slate-100"
                      >
                        -5
                      </button>
                      <span
                        className={`min-w-[34px] text-center rounded-md px-1.5 py-0.5 text-[11px] font-extrabold ${
                          isLow ? 'bg-[#D32323] text-white' : 'bg-[#0F2B40] text-white'
                        }`}
                      >
                        {p.stock}
                      </span>
                      <button
                        type="button"
                        onClick={() => quickAdjustProductStock(p, 10)}
                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#0F2B40] hover:bg-slate-100"
                      >
                        +10
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleProductStatus(p)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        p.status === 'Active'
                          ? 'bg-[#0F2B40] text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {p.status === 'Active' ? '● Live' : '○ Hidden'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SECTION 3: 2-COLOR RIDER FLEET & SUPPORT TICKETS SUMMARY              */}
      {/* ===================================================================== */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Rider Fleet & COD Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F2B40] px-5 py-3.5 text-white">
            <div>
              <h3 className="text-sm font-extrabold">Live Rider Fleet &amp; COD Settlement</h3>
              <p className="text-[11px] text-slate-400">Synced live with Rider Partner PWA (:3002)</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('delivery')}
              className="rounded-lg bg-[#D32323] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#A91818]"
            >
              Manage →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="admin-table w-full text-left text-xs">
              <thead>
                <tr>
                  <th>Rider &amp; Vehicle</th>
                  <th>Status</th>
                  <th>Deliveries</th>
                  <th>COD Held</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(riders || []).map((r) => {
                  const online = r.isAvailable !== false && r.isActive !== false;
                  const codAmt = Math.round((Number(r.stats?.pendingCodPaise ?? r.pendingCodPaise) || 0) / 100);
                  return (
                    <tr key={r._id}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#0F2B40]">{r.fullName}</div>
                        <div className="text-[11px] text-slate-500">{r.vehicleNumber || 'EV Bike'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                            online ? 'bg-[#0F2B40] text-white' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {online ? '● Online' : '○ Offline'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#0F2B40]">
                        {r.stats?.totalDeliveries ?? r.totalDeliveries ?? 0}
                      </td>
                      <td className="px-4 py-3 font-extrabold text-[#0F2B40]">
                        ₹{codAmt.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {codAmt > 0 ? (
                          <button
                            type="button"
                            onClick={() => reconcileRiderCod(r._id)}
                            className="rounded-lg bg-[#D32323] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#A91818]"
                          >
                            Settle COD
                          </button>
                        ) : (
                          <span className="text-[11px] font-bold text-slate-500">Settled</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Support Tickets Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F2B40] px-5 py-3.5 text-white">
            <div>
              <h3 className="text-sm font-extrabold">Customer Support Tickets</h3>
              <p className="text-[11px] text-slate-400">Live complaints &amp; queries from Storefront (/support)</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('tickets')}
              className="rounded-lg bg-[#D32323] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#A91818]"
            >
              Open Desk →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="admin-table w-full text-left text-xs">
              <thead>
                <tr>
                  <th>Ticket ID</th>
                  <th>Customer</th>
                  <th>Subject</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(tickets || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-slate-500">
                      No open support tickets right now.
                    </td>
                  </tr>
                ) : (
                  tickets.slice(0, 5).map((t) => (
                    <tr
                      key={t._id || t.ticketNumber}
                      onClick={() => setActiveModule('tickets')}
                      className="cursor-pointer"
                    >
                      <td className="px-4 py-3 font-extrabold text-[#D32323]">{t.ticketNumber || 'TKT'}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#0F2B40]">{t.customerName || 'Customer'}</div>
                        <div className="text-[11px] text-slate-500">{t.customerPhone || '—'}</div>
                      </td>
                      <td className="px-4 py-3 max-w-[190px] truncate font-semibold text-[#0F2B40]">{t.subject}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                            t.status === 'OPEN'
                              ? 'bg-[#D32323] text-white'
                              : t.status === 'IN_PROGRESS'
                              ? 'bg-[#FFF1F1] text-[#D32323] ring-1 ring-[#D32323]/25'
                              : 'bg-[#0F2B40] text-white'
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
      </section>
    </div>
  );
}
