'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Command,
  Cpu,
  CreditCard,
  Download,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  PauseCircle,
  Plug,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Store,
  Truck,
  Users,
  Volume2,
  VolumeX,
  X,
  AlertCircle,
} from 'lucide-react';
import { MODULE_LIST, ROLES } from '../data/adminMockData';
import { useAdmin } from '../context/AdminContext';
import { isForDepartment, isOpenOrder } from '../data/orderSteps';
import OrderInspectorDrawer from './OrderInspectorDrawer';
import { ANALYTICS_TABS, CMS_TABS, CRM_TABS, DELIVERY_TABS, GROCERY_TABS, ORDER_TABS, SEO_TABS } from '../data/moduleTabs';

const ICON_MAP = {
  dashboard: LayoutDashboard,
  orders: ClipboardList,
  grocery: ShoppingBasket,
  delivery: Truck,
  holds: PauseCircle,
  crm: Users,
  cms: Store,
  tickets: MessageSquare,
  analytics: BarChart3,
  seo: Search,
  whatsapp: MessageSquare,
  mcp: Cpu,
  integrations: Plug,
  payments: CreditCard,
  rbac: ShieldCheck,
};

const MODULE_DESCRIPTIONS = {
  dashboard: 'Real-time store KPIs, executive tables & dedicated Grocery hub',
  orders: 'Every order in four steps: new, preparing, ready, on the way',
  grocery: 'Orders with grocery items, and their price and stock',
  delivery: 'Where you deliver and for how much, riders and their cash',
  holds: 'Emergency stock holds, slot freezes & outage controls',
  crm: 'Follow-ups for today, leads, customers & reviews',
  cms: 'Everything on the website: products, categories, pages, menus, photos, blog & business details',
  tickets: 'Customer support desk, order complaints & live ticket replies',
  analytics: 'Sales by day, week, month or your own dates, and website visitors',
  seo: 'Google and AI search: score, page texts, answers, article ideas',
  whatsapp: 'Shared team inbox, automated flows & WhatsApp Cloud API',
  mcp: 'Model Context Protocol connectors & external AI tool permissions',
  integrations: 'Razorpay, Cloudinary, Firebase, WhatsApp & webhook health',
  payments: 'Gateways, transactions, settlements, COD & refund ledger',
  rbac: 'Staff roles, granular permissions, approval queue & immutable audit log',
};

const SUB_MENUS = {
  orders: ORDER_TABS,
  grocery: GROCERY_TABS,
  cms: CMS_TABS,
  payments: [
    { id: 'gateways', label: 'Payment Gateways' },
    { id: 'transactions', label: 'Transactions' },
    { id: 'settlements', label: 'Settlements' },
    { id: 'pending', label: 'Pending & Refunds' },
    { id: 'settings', label: 'Payment Settings' },
  ],
  delivery: DELIVERY_TABS,
  crm: CRM_TABS,
  analytics: ANALYTICS_TABS,
  seo: SEO_TABS,
  whatsapp: [
    { id: 'inbox', label: 'Team Inbox' },
    { id: 'flows', label: 'Flow Builder' },
    { id: 'campaigns', label: 'Campaigns & QR' },
    { id: 'ai_agent', label: 'AI Agent' },
    { id: 'api', label: 'WhatsApp API' },
  ],
  rbac: [
    { id: 'staff', label: 'Staff & Users' },
    { id: 'roles', label: 'Roles & Permissions' },
    { id: 'approvals', label: 'Approval Workflows' },
    { id: 'audit', label: 'Immutable Audit Log' },
  ],
  integrations: [
    { id: 'vault', label: 'Credentials Vault' },
    { id: 'env', label: '.env Manager (All Keys)' },
    { id: 'maps', label: 'Google Maps & Hub' },
    { id: 'settings', label: 'System Settings & Env' },
  ],
};

export default function Layout({ children }) {
  const {
    activeRole,
    setActiveRole,
    roleObj,
    activeModule,
    setActiveModule,
    can,
    allowed,
    openModule,
    orders,
    riders,
    approvals,
    tickets,
    exportJsonBackup,
    toast,
    authUser,
    logoutAdmin,
    liveConnected,
    syncing,
    refreshLiveData,
    liveAlerts,
    realtimeNotifications,
    unreadNotifCount,
    adminPushEnabled,
    enableAdminPush,
    markNotificationRead,
    markAllNotificationsRead,
    sendPushBroadcast,
    soundEnabled,
    setSoundEnabled,
    openOrderInspector,
  } = useAdmin();

  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [bcRole, setBcRole] = useState('CUSTOMER');
  const [bcTitle, setBcTitle] = useState('');
  const [bcBody, setBcBody] = useState('');
  const [bcUrl, setBcUrl] = useState('/');

  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarSlim, setSidebarSlim] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [openMenus, setOpenMenus] = useState({ orders: true });
  const [activeSubTabs, setActiveSubTabs] = useState(() => {
    const initial = {};
    if (typeof window !== 'undefined') {
      Object.keys(SUB_MENUS).forEach((mod) => {
        const saved = window.localStorage.getItem(`elite_subtab_${mod}`);
        if (saved) initial[mod] = saved;
      });
    }
    return initial;
  });

  useEffect(() => {
    const onSubTab = (e) => {
      if (e.detail?.module && e.detail?.tab) {
        setActiveSubTabs((prev) => ({ ...prev, [e.detail.module]: e.detail.tab }));
      }
    };
    window.addEventListener('elite:setSubTab', onSubTab);
    return () => window.removeEventListener('elite:setSubTab', onSubTab);
  }, []);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [alertsOpen, setAlertsOpen] = useState(false);
  const mobileNavScrollRef = useRef(0);

  // Live operational badge counts
  const activeOrdersCount = useMemo(
    () => orders.filter(isOpenOrder).length,
    [orders]
  );
  const activeGroceryCount = useMemo(
    () => orders.filter((o) => isOpenOrder(o) && isForDepartment(o, 'GROCERY')).length,
    [orders]
  );
  const onlineRidersCount = useMemo(
    () => (riders || []).filter((r) => r.isAvailable !== false && r.isActive !== false).length,
    [riders]
  );
  const openTicketCount = useMemo(
    () => (tickets || []).filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length,
    [tickets]
  );
  const pendingApprovals = useMemo(
    () => (approvals || []).filter((a) => String(a.status || '').includes('Pending')).length,
    [approvals]
  );

  // Ctrl+K / Cmd+K global quick jump shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const groups = ['Core', 'Operations', 'Website', 'Customers', 'Finance & Payments', 'Governance'];

  const currentModuleObj = useMemo(
    () => MODULE_LIST.find((m) => m.id === activeModule) || { id: 'dashboard', label: 'Dashboard', group: 'Core' },
    [activeModule]
  );
  const CurrentIcon = ICON_MAP[currentModuleObj.id] || LayoutDashboard;

  // Only the tabs this login may use
  const subMenu = (moduleId) => SUB_MENUS[moduleId]?.filter((tab) => !tab.needs || allowed(...tab.needs));

  const navigateToModule = (moduleId, subTabId = null) => {
    openModule(moduleId, subTabId);
    setMobileOpen(false);
    setCmdOpen(false);
    setCmdQuery('');
  };

  // Build searchable command palette entries (modules + sub-tabs)
  const commandItems = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const list = [];
    MODULE_LIST.forEach((m) => {
      if (!can(m.id, 'read')) return;
      list.push({
        type: 'module',
        moduleId: m.id,
        label: m.label,
        group: m.group,
        subId: null,
        desc: MODULE_DESCRIPTIONS[m.id] || m.group,
      });
      const subs = subMenu(m.id) || [];
      subs.forEach((s) => {
        list.push({
          type: 'subtab',
          moduleId: m.id,
          label: `${m.label} › ${s.label}`,
          group: m.group,
          subId: s.id,
          desc: `Open ${s.label} inside ${m.label}`,
        });
      });
    });
    if (!q) return list.slice(0, 14);
    return list
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q) ||
          item.desc.toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [cmdQuery, can, allowed]);

  const userInitials = useMemo(() => {
    const name = authUser?.name || 'Owner Admin';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase())
      .join('');
  }, [authUser]);

  const toggleGroup = (group) => {
    setCollapsedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  const toggleMenu = (id) => {
    setOpenMenus((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderBadge = (id, isActive) => {
    if (id === 'orders' && activeOrdersCount > 0) {
      return (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
            isActive ? 'bg-white/20 text-white' : 'bg-[#D32323]/90 text-white'
          }`}
        >
          {activeOrdersCount}
        </span>
      );
    }
    if (id === 'grocery' && activeGroceryCount > 0) {
      return (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
            isActive ? 'bg-white/20 text-white' : 'bg-emerald-500/25 text-emerald-300'
          }`}
        >
          {activeGroceryCount}
        </span>
      );
    }
    if (id === 'delivery' && onlineRidersCount > 0) {
      return (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
            isActive ? 'bg-white/20 text-white' : 'bg-emerald-500/20 text-emerald-300'
          }`}
        >
          {onlineRidersCount} live
        </span>
      );
    }
    if (id === 'tickets' && openTicketCount > 0) {
      return (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
            isActive ? 'bg-white text-[#D32323]' : 'bg-rose-500 text-white'
          }`}
        >
          {openTicketCount}
        </span>
      );
    }
    if (id === 'rbac' && pendingApprovals > 0) {
      return (
        <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#0F2B40]">
          {pendingApprovals}
        </span>
      );
    }
    return null;
  };

  const renderSidebar = (isMobile = false) => {
    const slim = !isMobile && sidebarSlim;
    const query = sidebarSearch.trim().toLowerCase();

    return (
      <div className="flex h-full flex-col bg-[#0F2B40] text-slate-200 select-none border-r border-white/[0.06]">
        {/* Brand Top */}
        <div
          className={`flex items-center ${
            slim ? 'justify-center px-2' : 'justify-between px-4'
          } h-16 border-b border-white/[0.07] shrink-0`}
        >
          <button
            type="button"
            onClick={() => navigateToModule('dashboard')}
            className="flex items-center gap-2.5 text-left group"
            title="Elite Nonveg Super Admin"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#E52B2B] to-[#A91818] text-sm font-black tracking-tight text-white shadow-md shadow-red-950/50 ring-1 ring-white/15">
              EN
            </div>
            {!slim && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-extrabold tracking-tight text-white">ELITE NONVEG</span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                    PRO
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate">Super Admin Control OS</div>
              </div>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          ) : !slim ? (
            <button
              type="button"
              onClick={() => setSidebarSlim(true)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Sidebar Search or Expand Button */}
        {slim ? (
          <div className="flex flex-col items-center gap-2 border-b border-white/[0.06] py-3">
            <button
              type="button"
              onClick={() => setSidebarSlim(false)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white transition"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white transition"
              title="Quick Jump (Ctrl+K)"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="px-3 pt-3 pb-2 shrink-0">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
                placeholder="Filter menu..."
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] py-1.5 pl-8 pr-12 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#D32323] focus:bg-white/[0.07] focus:outline-none transition"
              />
              {sidebarSearch ? (
                <button
                  type="button"
                  onClick={() => setSidebarSearch('')}
                  className="absolute right-2 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  className="absolute right-1.5 rounded border border-white/10 bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 hover:text-white"
                  title="Open Command Palette"
                >
                  ⌘K
                </button>
              )}
            </div>
          </div>
        )}

        {/* Navigation Groups */}
        <nav
          ref={(el) => {
            if (isMobile && el && mobileNavScrollRef.current > 0 && el.scrollTop === 0) {
              el.scrollTop = mobileNavScrollRef.current;
            }
          }}
          onScroll={(e) => {
            if (isMobile) mobileNavScrollRef.current = e.currentTarget.scrollTop;
          }}
          className="admin-dark-scroll flex-1 overflow-y-auto px-2.5 py-2 space-y-4"
        >
          {groups.map((group) => {
            const items = MODULE_LIST.filter((m) => {
              if (m.group !== group || !can(m.id, 'read')) return false;
              if (!query) return true;
              const subs = subMenu(m.id) || [];
              return (
                m.label.toLowerCase().includes(query) ||
                group.toLowerCase().includes(query) ||
                subs.some((s) => s.label.toLowerCase().includes(query))
              );
            });
            if (items.length === 0) return null;
            const isCollapsed = !query && Boolean(collapsedGroups[group]);

            return (
              <div key={group}>
                {!slim && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group)}
                    className="mb-1 flex w-full items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.09em] text-slate-500 hover:text-slate-300 transition"
                  >
                    <span>{group}</span>
                    {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </button>
                )}

                {!isCollapsed && (
                  <div className="space-y-0.5">
                    {items.map((item) => {
                      const Icon = ICON_MAP[item.id] || BarChart3;
                      const active = activeModule === item.id;
                      const subs = subMenu(item.id);
                      const isMenuOpen = !slim && (Boolean(openMenus[item.id]) || (Boolean(query) && Boolean(subs)));
                      const badge = renderBadge(item.id, active);

                      return (
                        <div key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule(item.id);
                              if (subs && !slim) {
                                // The first click opens the module with its tabs, the next one folds them.
                                if (active || !openMenus[item.id]) toggleMenu(item.id);
                              } else {
                                setMobileOpen(false);
                              }
                            }}
                            title={slim ? item.label : undefined}
                            className={`group relative flex w-full items-center ${
                              slim ? 'justify-center px-2 py-2.5' : 'justify-between px-2.5 py-2'
                            } rounded-lg text-left text-[12.5px] font-medium transition-all ${
                              active
                                ? 'bg-[#D32323] text-white shadow-sm shadow-red-950/40'
                                : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                            }`}
                          >
                            <span className={`flex items-center ${slim ? '' : 'gap-2.5 min-w-0'}`}>
                              <Icon
                                className={`h-4 w-4 shrink-0 ${
                                  active ? 'text-white' : 'text-slate-400 group-hover:text-white'
                                }`}
                              />
                              {!slim && <span className="truncate">{item.label}</span>}
                            </span>

                            {!slim && (
                              <span className="flex items-center gap-1.5 shrink-0 ml-1">
                                {badge}
                                {subs &&
                                  (isMenuOpen ? (
                                    <ChevronDown className="h-3.5 w-3.5 opacity-75" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                                  ))}
                              </span>
                            )}
                          </button>

                          {subs && isMenuOpen && (
                            <div className="ml-4 mt-1 mb-1.5 space-y-0.5 border-l border-white/10 pl-2.5">
                              {subs.map((sub) => {
                                const subActive = active && activeSubTabs[item.id] === sub.id;
                                return (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => navigateToModule(item.id, sub.id)}
                                    className={`block w-full rounded-md px-2.5 py-1.5 text-left text-[11.5px] font-medium transition ${
                                      subActive
                                        ? 'bg-white/10 text-white font-semibold'
                                        : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                                    }`}
                                  >
                                    {sub.label}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Admin Profile Footer */}
        <div className="border-t border-white/[0.07] p-2.5 shrink-0">
          {slim ? (
            <div className="flex flex-col items-center gap-2">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-xs font-bold text-white"
                title={`${authUser?.name || 'Admin'} (${authUser?.role || 'OWNER'})`}
              >
                {userInitials}
              </div>
              <button
                type="button"
                onClick={logoutAdmin}
                className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                title="Sign Out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] border border-white/[0.06] px-2.5 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-slate-700 to-slate-800 text-xs font-bold text-white ring-1 ring-white/10">
                  {userInitials}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0F2B40] ${
                      liveConnected ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-white">
                    {authUser?.name || 'Elite Owner'}
                  </div>
                  <div className="truncate text-[10.5px] text-slate-400">
                    {liveConnected ? 'MongoDB Live' : 'Local Mode'} · {authUser?.role || 'OWNER'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={logoutAdmin}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition"
                title="Sign Out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#F5F7FA] text-[#0F2B40]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          sidebarSlim ? 'w-[72px]' : 'w-[268px]'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F2B40]/65 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[276px] max-w-[85vw] shadow-2xl">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Sticky Executive Top Command Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-6">
          {/* Left: Menu trigger + Module identity */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#D32323] ring-1 ring-red-100">
              <CurrentIcon className="h-4 w-4" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="hidden md:inline text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {currentModuleObj.group}
                </span>
                <span className="hidden md:inline text-slate-300">/</span>
                <h1 className="truncate text-sm font-bold tracking-tight text-[#0F2B40] sm:text-[15px]">
                  {currentModuleObj.label}
                </h1>
              </div>
              <p className="hidden sm:block truncate text-[11.5px] text-slate-500">
                {MODULE_DESCRIPTIONS[currentModuleObj.id] || 'Synced live with Storefront & Rider PWA'}
              </p>
            </div>
          </div>

          {/* Right: Command Bar Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Command Jump Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden xl:inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-500 hover:border-slate-300 hover:bg-white hover:text-slate-800 transition"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span>Quick jump...</span>
              <kbd className="ml-2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                Ctrl K
              </kbd>
            </button>

            {/* + New Order CTA */}
            <button
              type="button"
              onClick={() => navigateToModule('orders', 'kanban')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D32323] px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-red-600/20 hover:bg-[#A91818] transition"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Order Board</span>
              <span className="sm:hidden">Orders</span>
            </button>

            {/* Live MongoDB + SSE Realtime Sync Button */}
            <button
              type="button"
              onClick={refreshLiveData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/90 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition"
              title={liveConnected ? 'Realtime SSE Stream Connected' : 'Refresh live data from MongoDB Atlas'}
            >
              <span className={`h-2 w-2 rounded-full ${liveConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`} />
              <RefreshCw className={`h-3.5 w-3.5 text-emerald-600 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">{syncing ? 'Syncing' : liveConnected ? 'LIVE' : 'Live Sync'}</span>
            </button>

            {/* Sound Alert Toggle for Incoming Storefront Orders */}
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className={`hidden sm:inline-flex items-center justify-center rounded-lg border p-1.5 transition ${
                soundEnabled
                  ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  : 'border-slate-200 bg-slate-100 text-slate-400'
              }`}
              title={soundEnabled ? 'Order alarm ON (click to mute)' : 'Order alarm MUTED (click to enable)'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            {/* Universal Operational & Realtime Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setAlertsOpen((prev) => !prev)}
                className="relative inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 transition"
                title="Live Operational & Push Notifications"
              >
                <Bell className="h-4 w-4" />
                {(unreadNotifCount + (liveAlerts || []).length) > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D32323] px-1 text-[9.5px] font-bold text-white shadow">
                    {unreadNotifCount > 0 ? unreadNotifCount : liveAlerts.length}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setAlertsOpen(false)} />
                  <div className="absolute right-0 mt-2 z-50 w-80 sm:w-[420px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
                      <div>
                        <div className="text-xs font-bold text-[#0F2B40] flex items-center gap-1.5">
                          <span>Live Operations &amp; Push Inbox</span>
                          {liveConnected && (
                            <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700">
                              SSE LIVE
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          Orders, Riders &amp; Tickets synced in real time
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!adminPushEnabled && (
                          <button
                            type="button"
                            onClick={enableAdminPush}
                            className="rounded-lg bg-[#0D263A] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#173d5b] cursor-pointer"
                          >
                            Enable Push
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setBroadcastOpen((v) => !v)}
                          className="rounded-lg bg-[#D32323] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#A91818] cursor-pointer"
                        >
                          + Push Alert
                        </button>
                        {unreadNotifCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="text-[10px] font-bold text-slate-600 hover:text-[#D32323] cursor-pointer"
                          >
                            Mark Read
                          </button>
                        )}
                      </div>
                    </div>

                    {broadcastOpen && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!bcTitle.trim() || !bcBody.trim()) return;
                          await sendPushBroadcast({ title: bcTitle, body: bcBody, targetRole: bcRole, url: bcUrl || '/' });
                          setBcTitle('');
                          setBcBody('');
                          setBroadcastOpen(false);
                        }}
                        className="border-b border-slate-200 bg-rose-50/50 p-3.5 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between font-bold text-[#0F2B40]">
                          <span>Send Instant FCM Push + Realtime Alert</span>
                          <select
                            value={bcRole}
                            onChange={(e) => setBcRole(e.target.value)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold"
                          >
                            <option value="CUSTOMER">Customers (User App)</option>
                            <option value="RIDER">Riders (Rider App)</option>
                            <option value="ALL">Everyone (All Apps)</option>
                          </select>
                        </div>
                        <input
                          required
                          value={bcTitle}
                          onChange={(e) => setBcTitle(e.target.value)}
                          placeholder="Alert Title (e.g. Fresh Vanjaram Just Landed!)"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          required
                          value={bcBody}
                          onChange={(e) => setBcBody(e.target.value)}
                          placeholder="Message body..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            value={bcUrl}
                            onChange={(e) => setBcUrl(e.target.value)}
                            placeholder="Target URL (e.g. /shop/seafood)"
                            className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-mono"
                          />
                          <button type="submit" className="rounded-lg bg-[#D32323] px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer">
                            Send Live
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {(realtimeNotifications || []).slice(0, 12).map((rn) => (
                        <button
                          key={rn._id}
                          type="button"
                          onClick={() => {
                            if (!rn.readAt) markNotificationRead(rn._id);
                            setAlertsOpen(false);
                            if (rn.orderNumber) openOrderInspector(rn.orderNumber);
                            else if (rn.url?.includes('ticket')) navigateToModule('tickets');
                            else if (rn.url?.includes('delivery')) navigateToModule('delivery');
                          }}
                          className={`flex w-full items-start gap-2.5 px-4 py-2.5 text-left hover:bg-slate-50 transition ${!rn.readAt ? 'bg-rose-50/40' : ''}`}
                        >
                          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${!rn.readAt ? 'bg-[#D32323]' : 'bg-slate-300'}`} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-[#0F2B40]">{rn.title}</div>
                            <div className="truncate text-[11px] text-slate-500">{rn.body}</div>
                          </div>
                          <span className="shrink-0 text-[9.5px] font-semibold text-slate-400">
                            {rn.createdAt ? new Date(rn.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'Live'}
                          </span>
                        </button>
                      ))}

                      {(liveAlerts || []).length === 0 && (realtimeNotifications || []).length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-500">
                          All clear! No urgent operational alerts right now.
                        </div>
                      ) : (
                        liveAlerts.map((al) => (
                          <button
                            key={al.id}
                            type="button"
                            onClick={() => {
                              setAlertsOpen(false);
                              if (al.orderId) {
                                openOrderInspector(al.orderId);
                              } else {
                                navigateToModule(al.module, al.tab);
                              }
                            }}
                            className="flex w-full items-start gap-2.5 px-4 py-2.5 text-left hover:bg-slate-50 transition"
                          >
                            <span
                              className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                                al.severity === 'high'
                                  ? 'bg-[#D32323]'
                                  : al.severity === 'medium'
                                  ? 'bg-amber-500'
                                  : 'bg-blue-500'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-bold text-[#0F2B40]">{al.title}</div>
                              <div className="truncate text-[11px] text-slate-500">{al.subtitle}</div>
                            </div>
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-slate-600">
                              {al.orderId ? 'Inspect' : 'Open'}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Connected Apps Pill */}
            <div className="hidden lg:flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
              <a
                href={process.env.NEXT_PUBLIC_STOREFRONT_URL || 'http://localhost:3000'}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-semibold text-slate-700 hover:bg-red-50 hover:text-[#D32323] transition"
                title="Open Live Storefront (:3000)"
              >
                <span>Store</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
              <span className="h-3.5 w-px bg-slate-200" />
              <a
                href={process.env.NEXT_PUBLIC_RIDER_URL || 'http://localhost:3002'}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-100 hover:text-[#0F2B40] transition"
                title="Open Rider Partner PWA (:3002)"
              >
                <span>Rider</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            </div>

            {/* Backup Export Icon */}
            <button
              type="button"
              onClick={exportJsonBackup}
              className="hidden xl:inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-[#0F2B40] transition"
              title="Export Full Admin JSON Backup"
            >
              <Download className="h-4 w-4" />
            </button>

            {/* Compact Role Switcher */}
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
              <select
                value={activeRole}
                onChange={(e) => {
                  setActiveRole(e.target.value);
                  setActiveModule('dashboard');
                }}
                aria-label="Active Admin View Role"
                className="max-w-[110px] sm:max-w-none bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
              >
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <span
                className={`hidden md:inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold ${roleObj.color}`}
              >
                {roleObj.badge}
              </span>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 overflow-y-auto px-4 py-5 pb-20 sm:px-6 lg:pb-6">
          <div className="mx-auto w-full max-w-[1480px]">{children}</div>
        </main>

        {/* Mobile Quick Operations Bottom Bar */}
        <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-md lg:hidden">
          {[
            { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
            { id: 'orders', label: 'Orders', icon: ClipboardList, count: activeOrdersCount },
            { id: 'delivery', label: 'Delivery', icon: Truck, count: onlineRidersCount },
            { id: 'tickets', label: 'Tickets', icon: MessageSquare, count: openTicketCount },
          ].map((nav) => {
            const Icon = nav.icon;
            const isAct = activeModule === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => navigateToModule(nav.id)}
                className={`relative flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10.5px] font-semibold transition ${
                  isAct ? 'text-[#D32323]' : 'text-slate-500'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{nav.label}</span>
                {nav.count > 0 && (
                  <span className="absolute right-1.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D32323] px-1 text-[9px] font-bold text-white">
                    {nav.count}
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10.5px] font-semibold text-slate-500"
          >
            <Menu className="h-4 w-4" />
            <span>All</span>
          </button>
        </nav>
      </div>

      {/* Command Palette Modal (Ctrl+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#0F2B40]/55 px-4 pt-[12vh] backdrop-blur-[2px]"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
              <Command className="h-4 w-4 text-[#D32323]" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && commandItems[0]) {
                    navigateToModule(commandItems[0].moduleId, commandItems[0].subId);
                  }
                }}
                placeholder="Jump to any module or tab (e.g. Orders, Riders, Tickets, CMS, Razorpay, SEO)..."
                className="flex-1 bg-transparent text-sm text-[#0F2B40] placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
              >
                ESC
              </button>
            </div>
            <div className="max-h-[360px] overflow-y-auto p-2">
              {commandItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No matching admin module found for &ldquo;{cmdQuery}&rdquo;
                </div>
              ) : (
                commandItems.map((item, idx) => {
                  const Icon = ICON_MAP[item.moduleId] || LayoutDashboard;
                  return (
                    <button
                      key={`${item.moduleId}-${item.subId || 'root'}-${idx}`}
                      type="button"
                      onClick={() => navigateToModule(item.moduleId, item.subId)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 transition group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-red-50 group-hover:text-[#D32323]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[#0F2B40]">{item.label}</div>
                          <div className="truncate text-[11px] text-slate-500">{item.desc}</div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        {item.group}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Universal Order & Customer 360 Inspector Drawer */}
      <OrderInspectorDrawer />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-16 right-4 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl lg:bottom-5 ${
            toast.type === 'error'
              ? 'border-rose-500/30 bg-[#0F2B40] text-rose-200'
              : 'border-emerald-500/30 bg-[#0F2B40] text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
