'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Bot,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileText,
  Globe,
  Image,
  LayoutDashboard,
  Layers,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Printer,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { Badge, Button, Card } from '@elite/ui';
import { adminApi } from '../services/api';

export interface AdminUserSession {
  id: string;
  name: string;
  email?: string;
  role: string;
}

const NAV_GROUPS = [
  {
    group: 'Overview',
    items: [
      { label: 'Dashboard', to: '/', icon: LayoutDashboard },
      { label: 'AI Assistant', to: '/ai-assistant', icon: Bot },
    ],
  },
  {
    group: 'Orders & POS',
    items: [
      { label: 'Order Board (Kanban)', to: '/order-board', icon: ShoppingBag },
      { label: 'POS & Label Print', to: '/pos', icon: Printer },
      { label: 'Fish Pre-Bookings', to: '/fish-prebookings', icon: Activity },
    ],
  },
  {
    group: 'Products & Inventory',
    items: [
      { label: 'Products & Studio', to: '/products', icon: Package },
      { label: 'Categories & Cutting', to: '/categories', icon: Layers },
      { label: 'Inventory & Batches', to: '/inventory', icon: Warehouse },
      { label: 'Reviews Moderation', to: '/reviews', icon: Sparkles },
    ],
  },
  {
    group: 'Customers & CRM',
    items: [
      { label: 'All Customers', to: '/customers', icon: Users },
      { label: 'Support Tickets', to: '/tickets', icon: FileText },
      { label: 'CRM & Drop-off Leads', to: '/crm', icon: BarChart3 },
    ],
  },
  {
    group: 'Delivery & Vendors',
    items: [
      { label: 'Zones, Slots & Riders', to: '/delivery', icon: Truck },
      { label: 'Vendors & POs', to: '/vendors', icon: Store },
    ],
  },
  {
    group: 'Marketing & Growth',
    items: [
      { label: 'Coupons & Automations', to: '/marketing', icon: Megaphone },
      { label: 'Social Auto-Studio', to: '/social', icon: Sparkles },
    ],
  },
  {
    group: 'Finance, SEO & CMS',
    items: [
      { label: 'Payments, COD & Refunds', to: '/payments', icon: CreditCard },
      { label: 'SEO Audit & Redirects', to: '/seo', icon: Globe },
      { label: 'Blog CMS', to: '/blogs', icon: FileText },
      { label: 'Storefront CMS & Media', to: '/cms', icon: Image },
    ],
  },
  {
    group: 'Administration',
    items: [
      { label: 'Integrations & MCP', to: '/integrations', icon: Activity },
      { label: 'Team, Roles & Approvals', to: '/team', icon: ShieldCheck },
      { label: 'Audit Logs & Settings', to: '/settings', icon: Settings },
    ],
  },
];

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<AdminUserSession | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.sessionStorage.getItem('elite_admin_token')) {
      adminApi
        .get<{ user: AdminUserSession }>('/auth/me')
        .then((r) => r.data?.user && setUser(r.data.user))
        .catch(() => window.sessionStorage.removeItem('elite_admin_token'));
    }
  }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await adminApi.post<{ accessToken: string; user: AdminUserSession }>('/auth/admin/login', { email, password });
      if (res.data?.accessToken) {
        window.sessionStorage.setItem('elite_admin_token', res.data.accessToken);
        setUser(res.data.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    window.sessionStorage.removeItem('elite_admin_token');
    setUser(null);
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0F2B40] p-4">
        <Card className="w-full max-w-md p-8 space-y-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D32323] text-sm font-black text-white">EN</span>
            <div>
              <h1 className="text-lg font-extrabold text-[#0F2B40]">Elite Nonveg Super Admin</h1>
              <p className="text-xs text-[#64748B]">Next.js App Router · Backend-Enforced RBAC</p>
            </div>
          </div>
          <form onSubmit={login} className="space-y-3">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Staff Email" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
            {error && <p className="text-xs font-medium text-[#B91C1C]">{error}</p>}
            <Button type="submit" loading={loading} className="w-full">Sign In to Control Center</Button>
          </form>
        </Card>
      </div>
    );
  }

  const sidebarContent = (
    <>
      <div className="flex items-center justify-between gap-2.5 px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D32323] text-sm font-black text-white">EN</span>
          <div className="leading-tight">
            <div className="text-sm font-extrabold text-white">ELITE NONVEG</div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Super Admin OS</div>
          </div>
        </div>
        <button onClick={() => setMobileOpen(false)} aria-label="Close sidebar" className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden cursor-pointer">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {NAV_GROUPS.map((grp) => {
          const isClosed = collapsed[grp.group];
          return (
            <div key={grp.group}>
              <button
                onClick={() => setCollapsed((c) => ({ ...c, [grp.group]: !c[grp.group] }))}
                className="flex w-full items-center justify-between px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-white cursor-pointer"
              >
                <span>{grp.group}</span>
                {isClosed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
              {!isClosed && (
                <div className="mt-1 space-y-0.5">
                  {grp.items.map((item) => {
                    const active = pathname === item.to;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.to}
                        href={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                          active ? 'bg-[#D32323] text-white font-semibold' : 'text-slate-300 hover:bg-[#173A54] hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-bold text-white">{user.name}</div>
          <div className="text-[10px] text-slate-400">{user.role}</div>
        </div>
        <button onClick={logout} title="Sign Out" className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] text-[#0F2B40]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex w-64 shrink-0 bg-[#0F2B40] text-slate-300 flex-col border-r border-white/10">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Slide-Out Sidebar Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden bg-[#0F2B40]/50 backdrop-blur-xs">
          <aside className="w-72 max-w-[85vw] bg-[#0F2B40] text-slate-300 flex flex-col shadow-2xl">
            {sidebarContent}
          </aside>
          <div className="flex-1" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#E2E6EC] bg-white px-4 sm:px-6 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E6EC] text-[#0F2B40] hover:bg-[#F6F7F9] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-bold text-[#0F2B40]">Control Center</span>
            <Badge tone="red">{user.role}</Badge>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#64748B] shrink-0">
            <span className="hidden md:inline">Timezone: Asia/Kolkata</span>
            <a href="http://localhost:3002" target="_blank" rel="noreferrer" className="font-semibold text-[#0F2B40] hover:text-[#D32323] hover:underline">
              Rider App ↗
            </a>
            <a href="http://localhost:3000" target="_blank" rel="noreferrer" className="font-semibold text-[#D32323] hover:underline">
              Storefront ↗
            </a>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
};
