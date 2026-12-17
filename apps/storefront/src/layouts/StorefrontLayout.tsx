'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import {
  Bell,
  ChevronDown,
  Download,
  Heart,
  Home,
  MapPin,
  Menu,
  Mic,
  Search,
  ShoppingBag,
  Smartphone,
  Truck,
  User,
  X,
} from 'lucide-react';
import { formatINR } from '@elite/constants';
import { Button, Modal } from '@elite/ui';
import { api } from '../services/api';
import { registerPushSubscription } from '../lib/firebase';
import { setCart, setCms, setDeliveryZone, setUser, showToast, type HydratedCartState, type RootState } from '../store';
import { AiAssistantWidget } from '../components/AiAssistantWidget';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const StorefrontLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const dispatch = useDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const { cart, pincode, zoneLabel, user, toast, cms } = useSelector((s: RootState) => s.app);
  const [searchText, setSearchText] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pincodeModalOpen, setPincodeModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState(pincode);
  const [pinMsg, setPinMsg] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpHint, setOtpHint] = useState('');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [pwaModalOpen, setPwaModalOpen] = useState(false);

  useEffect(() => {
    api.get<Record<string, unknown>>('/cms/bootstrap').then((r) => r.data && dispatch(setCms(r.data))).catch(() => {});
    api.get<HydratedCartState>('/cart').then((r) => r.data && dispatch(setCart(r.data))).catch(() => {});
    if (typeof window !== 'undefined' && window.sessionStorage.getItem('elite_customer_token')) {
      api
        .get<{ user: RootState['app']['user'] }>('/auth/me')
        .then((r) => r.data?.user && dispatch(setUser(r.data.user)))
        .catch(() => {});
    }

    if (typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const win = window as unknown as { __eliteInstallPrompt?: BeforeInstallPromptEvent | null };
    if (win.__eliteInstallPrompt) {
      setInstallPrompt(win.__eliteInstallPrompt);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      win.__eliteInstallPrompt = e as BeforeInstallPromptEvent;
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onEarlyReady = () => {
      if (win.__eliteInstallPrompt) setInstallPrompt(win.__eliteInstallPrompt);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      win.__eliteInstallPrompt = null;
      setInstallPrompt(null);
      setPwaModalOpen(false);
      dispatch(showToast('Elite Nonveg App installed successfully!'));
      setTimeout(() => dispatch(showToast(null)), 3000);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('elite-pwa-ready', onEarlyReady);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('elite-pwa-ready', onEarlyReady);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [dispatch]);

  const announcement = (cms?.settings as Record<string, { visible?: boolean; text?: string }> | undefined)?.announcement_bar;
  const headerMenus =
    (
      cms?.menus as
        | Array<{ location: string; items: Array<{ label: string; url: string; badge?: string; isVisible?: boolean }> }>
        | undefined
    )?.find((m) => m.location === 'HEADER')?.items || [
      { label: 'All Products', url: '/products' },
      { label: 'Chicken', url: '/category/chicken' },
      { label: 'Mutton', url: '/category/mutton' },
      { label: 'Fresh Catch', url: '/todays-fresh-catch', badge: 'LIVE' },
      { label: 'Fish Pre-Book', url: '/fish-pre-booking', badge: '10 PM' },
      { label: 'Ready-to-Cook', url: '/ready-to-cook' },
      { label: 'Cooked Food', url: '/cooked-food' },
      { label: 'Pickles', url: '/pickles' },
      { label: 'Offers', url: '/special-offers' },
    ];

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (searchText.trim()) router.push(`/search?q=${encodeURIComponent(searchText.trim())}`);
  }

  function startVoiceSearch() {
    const win = window as unknown as {
      SpeechRecognition?: new () => { start: () => void; onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void };
      webkitSpeechRecognition?: new () => { start: () => void; onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      dispatch(showToast('Voice search is not supported in this browser; please type your query.'));
      setTimeout(() => dispatch(showToast(null)), 2500);
      return;
    }
    const rec = new SR();
    rec.onresult = (ev) => {
      const text = ev.results[0][0].transcript;
      setSearchText(text);
      router.push(`/search?q=${encodeURIComponent(text)}`);
    };
    rec.start();
  }

  async function enablePushNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const res = await registerPushSubscription(true);
    dispatch(
      showToast(
        res.granted
          ? res.token
            ? 'Order & fresh-catch push alerts activated!'
            : 'Order push alerts enabled!'
          : res.reason || 'Push notification permission not granted'
      )
    );
    setTimeout(() => dispatch(showToast(null)), 2800);
  }

  async function triggerPwaInstall() {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
      return;
    }
    setPwaModalOpen(true);
  }

  async function checkPincode(e: React.FormEvent) {
    e.preventDefault();
    setPinMsg('');
    try {
      const res = await api.get<{ serviceable: boolean; zone?: { name: string; city: string }; message?: string }>(
        `/delivery/check-pincode/${pinInput.trim()}`
      );
      if (res.data?.serviceable && res.data.zone) {
        dispatch(setDeliveryZone({ pincode: pinInput.trim(), zoneLabel: `${res.data.zone.name} (${pinInput.trim()})` }));
        setPinMsg(`Serviceable! Delivering to ${res.data.zone.name}, ${res.data.zone.city}.`);
        setTimeout(() => setPincodeModalOpen(false), 900);
      } else {
        setPinMsg(res.data?.message || 'Not serviceable yet. Try 500081, 500034, 500032, or 500072.');
      }
    } catch {
      setPinMsg('Could not verify pincode. Ensure backend API is running.');
    }
  }

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    try {
      const isEmail = otpIdentifier.includes('@');
      const res = await api.post<{ devOtpHint?: string }>(
        '/auth/otp/request',
        isEmail ? { email: otpIdentifier, channel: 'EMAIL' } : { phone: otpIdentifier, channel: 'SMS' }
      );
      setOtpSent(true);
      setOtpHint(res.data?.devOtpHint ? `Dev OTP: ${res.data.devOtpHint}` : 'OTP sent!');
    } catch (err) {
      setOtpHint(err instanceof Error ? err.message : 'Failed to send OTP');
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api.post<{ accessToken: string; user: RootState['app']['user'] }>('/auth/otp/verify', {
        identifier: otpIdentifier,
        code: otpCode,
      });
      if (res.data?.accessToken) {
        window.sessionStorage.setItem('elite_customer_token', res.data.accessToken);
        dispatch(setUser(res.data.user));
        setAuthModalOpen(false);
        setOtpSent(false);
        dispatch(showToast(`Welcome, ${res.data.user?.name}!`));
        setTimeout(() => dispatch(showToast(null)), 2500);
      }
    } catch (err) {
      setOtpHint(err instanceof Error ? err.message : 'Invalid OTP');
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#0d263a] pb-16 md:pb-0">
      {/* Main Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E6EC] bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3">
          {/* Left: Hamburger + Brand + Location Selector */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E6EC] text-[#0d263a] hover:bg-[#F6F7F9] md:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link href="/" className="flex items-center gap-2 shrink-0">
              <span className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-[#D32323] text-xs sm:text-sm font-black tracking-tight text-white shadow-sm">
                EN
              </span>
              <div className="leading-none">
                <div className="text-sm sm:text-base font-black tracking-tight text-[#0d263a]">ELITE NONVEG</div>
                <div className="mt-0.5 sm:mt-1 text-[9px] sm:text-[10px] font-semibold uppercase tracking-widest text-[#D32323]">Fresh-Cut · 0–4°C</div>
              </div>
            </Link>

            <button
              onClick={() => setPincodeModalOpen(true)}
              className="hidden lg:flex items-center gap-2 rounded-xl border border-[#E2E6EC] bg-[#F6F7F9] px-3 py-1.5 text-left hover:border-[#D32323] transition cursor-pointer"
            >
              <MapPin className="h-4 w-4 shrink-0 text-[#D32323]" />
              <div className="leading-tight">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">Deliver to</div>
                <div className="flex items-center gap-1 text-xs font-bold text-[#0d263a]">
                  <span className="max-w-[140px] xl:max-w-[170px] truncate">{zoneLabel}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                </div>
              </div>
            </button>
          </div>

          {/* Center: Desktop & Tablet Smart Search */}
          <form
            onSubmit={handleSearch}
            className="hidden md:flex flex-1 max-w-md lg:max-w-lg items-center rounded-xl border border-[#E2E6EC] bg-[#F6F7F9] px-3 py-1.5 focus-within:border-[#D32323] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#D32323]/15 transition"
          >
            <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search chicken, mutton, vanjaram, prawns, pickles..."
              className="w-full bg-transparent px-2.5 text-sm text-[#0d263a] placeholder:text-[#64748B] focus:outline-none"
            />
            <button
              type="button"
              onClick={startVoiceSearch}
              title="Voice Search"
              className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#FFF1F1] hover:text-[#D32323] transition cursor-pointer"
            >
              <Mic className="h-4 w-4" />
            </button>
          </form>

          {/* Right: Action Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isInstalled && (
              <button
                onClick={triggerPwaInstall}
                title="Install App"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FFF1F1] px-2.5 sm:px-3 text-xs font-bold text-[#D32323] hover:bg-[#D32323] hover:text-white transition cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Install</span>
              </button>
            )}
            <button
              onClick={() => setPincodeModalOpen(true)}
              title="Change Pincode"
              className="hidden md:inline-flex lg:hidden items-center gap-1 rounded-xl border border-[#E2E6EC] bg-[#F6F7F9] px-2.5 py-2 text-xs font-bold text-[#0d263a] cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 text-[#D32323]" /> {pincode}
            </button>
            <button
              onClick={enablePushNotifications}
              title="Enable Push Alerts"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E6EC] text-[#64748B] hover:border-[#D32323] hover:text-[#D32323] transition cursor-pointer"
            >
              <Bell className="h-4 w-4" />
            </button>
            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E6EC] text-[#0d263a] hover:border-[#D32323] hover:text-[#D32323] transition"
            >
              <Heart className="h-4 w-4" />
            </Link>

            {user ? (
              <Link
                href="/account"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E6EC] bg-white px-2.5 sm:px-3 text-xs font-bold text-[#0d263a] hover:border-[#0d263a] transition"
              >
                <User className="h-4 w-4 text-[#D32323]" />
                <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
              </Link>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setAuthModalOpen(true)} className="h-9 rounded-xl px-2.5 sm:px-3">
                <User className="h-4 w-4" />
                <span className="hidden xs:inline sm:inline">Login</span>
              </Button>
            )}

            <Link
              href="/cart"
              className="inline-flex h-9 items-center gap-1.5 sm:gap-2 rounded-xl bg-[#D32323] px-2.5 sm:px-3.5 text-xs font-bold text-white shadow-xs hover:bg-[#A91818] transition"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{cart.itemCount > 0 ? formatINR(cart.totalPaise) : 'Cart'}</span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[10px] font-black text-[#D32323]">
                {cart.itemCount}
              </span>
            </Link>
          </div>
        </div>

        {/* Mobile Search + Pincode Bar */}
        <div className="flex items-center gap-2 border-t border-[#E2E6EC] bg-[#F6F7F9] px-3 py-2 md:hidden">
          <form onSubmit={handleSearch} className="flex flex-1 items-center rounded-xl border border-[#E2E6EC] bg-white px-3 py-1.5">
            <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search chicken, fish, mutton..."
              className="w-full bg-transparent px-2 text-xs focus:outline-none"
            />
            <button type="button" onClick={startVoiceSearch} aria-label="Voice Search" className="text-[#64748B] hover:text-[#D32323]">
              <Mic className="h-3.5 w-3.5" />
            </button>
          </form>
          <button
            onClick={() => setPincodeModalOpen(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E2E6EC] bg-white px-2.5 py-2 text-[11px] font-bold text-[#0d263a]"
          >
            <MapPin className="h-3.5 w-3.5 text-[#D32323]" />
            <span>{pincode}</span>
            <ChevronDown className="h-3 w-3 text-[#64748B]" />
          </button>
        </div>

        {/* Responsive Category Navigation Strip (Scrollable Pills on Mobile + Balanced Bar on Desktop) */}
        <nav className="border-t border-[#E2E6EC] bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 sm:px-4">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1.5 md:py-0">
              {headerMenus
                .filter((m) => m.isVisible !== false)
                .map((item) => {
                  const isActive = pathname === item.url;
                  return (
                    <Link
                      key={item.url}
                      href={item.url}
                      className={`flex shrink-0 items-center gap-1.5 rounded-full md:rounded-none md:border-b-2 px-3 py-1.5 md:py-2.5 text-xs font-semibold transition ${
                        isActive
                          ? 'bg-[#FFF1F1] text-[#D32323] md:bg-transparent md:border-[#D32323]'
                          : 'bg-[#F6F7F9] text-[#0d263a] md:bg-transparent md:border-transparent hover:text-[#D32323]'
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.badge && (
                        <span className="rounded-full bg-[#FFF1F1] px-1.5 py-0.5 text-[9px] font-extrabold text-[#D32323] border border-[#FECACA]">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
            </div>

            <div className="hidden lg:flex shrink-0 items-center gap-4 text-xs font-semibold text-[#64748B]">
              <Link href="/track-order" className="inline-flex items-center gap-1 hover:text-[#D32323]">
                <Truck className="h-3.5 w-3.5 text-[#D32323]" /> Track Order
              </Link>
              <Link href="/membership" className="hover:text-[#D32323]">
                Fresh Club
              </Link>
            </div>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="mt-16 border-t border-[#E2E6EC] bg-[#0d263a] text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D32323] text-xs font-black">EN</span>
              <span className="text-base font-black tracking-tight">ELITE NONVEG</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Farm-fresh chicken, tender goat mutton, coastal seafood, ready-to-cook marinades, cooked biryani, and artisanal pickles — cut fresh on order and delivered chilled (0–4°C).
            </p>
            {!isInstalled && (
              <button
                onClick={triggerPwaInstall}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-[#D32323] hover:border-[#D32323] transition cursor-pointer"
              >
                <Smartphone className="h-4 w-4" /> Install
              </button>
            )}
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Shop Fresh</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/products" className="hover:text-white">All Products</Link></li>
              <li><Link href="/todays-fresh-catch" className="hover:text-white">Today&apos;s Fresh Catch</Link></li>
              <li><Link href="/fish-pre-booking" className="hover:text-white">Fish Pre-Booking</Link></li>
              <li><Link href="/best-sellers" className="hover:text-white">Best Sellers</Link></li>
              <li><Link href="/special-offers" className="hover:text-white">Special Offers</Link></li>
              <li><Link href="/membership" className="hover:text-white">Elite Fresh Membership</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Company & Partners</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/about" className="hover:text-white">About Us</Link></li>
              <li><Link href="/blog" className="hover:text-white">Blog & Recipes</Link></li>
              <li><Link href="/rider-join-us" className="hover:text-white">Rider Join Us</Link></li>
              <li><Link href="/bulk-order" className="hover:text-white">Bulk / Restaurant Orders</Link></li>
              <li><Link href="/referrals" className="hover:text-white">Referral & Rewards</Link></li>
              <li><Link href="/support" className="hover:text-white">Customer Support</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Policies</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/page/hygiene-quality-policy" className="hover:text-white">Hygiene & Quality Policy</Link></li>
              <li><Link href="/page/shipping-delivery-policy" className="hover:text-white">Shipping & Delivery Policy</Link></li>
              <li><Link href="/page/cancellation-refund-policy" className="hover:text-white">Cancellation & Refund Policy</Link></li>
              <li><Link href="/page/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link href="/page/terms-and-conditions" className="hover:text-white">Terms & Conditions</Link></li>
              <li><Link href="/faq" className="hover:text-white">FAQs</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Elite Nonveg Commerce Platform · Fresh-Cut Meat & Coastal Seafood Delivery.
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[#E2E6EC] bg-white py-2 text-[10px] font-semibold shadow-lg md:hidden">
        {[
          { href: '/', label: 'Home', icon: Home },
          { href: '/categories', label: 'Shop', icon: Search },
          { href: '/fish-pre-booking', label: 'Pre-Book', icon: Truck },
          { href: '/cart', label: `Cart (${cart.itemCount})`, icon: ShoppingBag },
          { href: '/account', label: 'Account', icon: User },
        ].map((tab) => {
          const active = pathname === tab.href;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center gap-0.5 ${active ? 'text-[#D32323]' : 'text-[#64748B]'}`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex bg-[#0d263a]/50 backdrop-blur-xs">
          <div className="w-72 bg-white p-5 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E6EC]">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D32323] text-xs font-black text-white">EN</span>
                <span className="font-black text-sm">ELITE NONVEG</span>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} className="rounded-lg p-1 hover:bg-[#F6F7F9]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 flex flex-1 flex-col gap-2.5 text-sm font-semibold overflow-y-auto">
              {headerMenus.map((m) => (
                <Link key={m.url} href={m.url} onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-2 py-1.5 hover:bg-[#FFF1F1] hover:text-[#D32323]">
                  {m.label}
                </Link>
              ))}
              <hr className="my-1 border-[#E2E6EC]" />
              <Link href="/rider-join-us" onClick={() => setMobileMenuOpen(false)} className="px-2 py-1 text-xs text-[#64748B]">Rider Join Us</Link>
              <Link href="/bulk-order" onClick={() => setMobileMenuOpen(false)} className="px-2 py-1 text-xs text-[#64748B]">Bulk Order Enquiry</Link>
              <Link href="/track-order" onClick={() => setMobileMenuOpen(false)} className="px-2 py-1 text-xs text-[#64748B]">Track Order</Link>
            </div>
            {!isInstalled && (
              <Button onClick={() => { setMobileMenuOpen(false); triggerPwaInstall(); }} className="mt-4 w-full">
                <Download className="h-4 w-4" /> Install
              </Button>
            )}
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* PWA App Install Modal */}
      <Modal open={pwaModalOpen} onClose={() => setPwaModalOpen(false)} title="Install Elite Nonveg App (PWA)" size="md">
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-3 rounded-xl bg-[#FFF1F1] p-4 border border-[#FECACA]">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#D32323] text-base font-black text-white">EN</span>
            <div>
              <div className="font-extrabold text-[#0d263a]">Elite Nonveg — Fresh Meat & Seafood</div>
              <div className="text-xs text-[#64748B]">Fast app-like experience · Offline support · Live order push alerts</div>
            </div>
          </div>

          {installPrompt ? (
            <Button onClick={triggerPwaInstall} className="w-full" size="lg">
              <Download className="h-4 w-4" /> Install Now (1-Click)
            </Button>
          ) : (
            <div className="space-y-3 rounded-xl border border-[#E2E6EC] bg-[#F6F7F9] p-4 text-xs text-[#0d263a]">
              <p className="font-bold text-[#0d263a]">How to install on your device:</p>
              <ul className="list-disc pl-4 space-y-1.5">
                <li><strong>Chrome / Edge (Desktop & Android):</strong> Click the <strong>Install icon</strong> in the browser address bar or open browser menu (⋮) → <strong>Install Elite Nonveg</strong> / <strong>Add to Home screen</strong>.</li>
                <li><strong>Safari (iPhone / iPad):</strong> Tap the <strong>Share</strong> button → scroll down and tap <strong>Add to Home Screen</strong>.</li>
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[#E2E6EC]">
            <span className="text-xs text-[#64748B]">Want live delivery alerts?</span>
            <Button size="sm" variant="outline" onClick={enablePushNotifications}>
              <Bell className="h-3.5 w-3.5" /> Enable Push Alerts
            </Button>
          </div>
        </div>
      </Modal>

      {/* Pincode Modal */}
      <Modal open={pincodeModalOpen} onClose={() => setPincodeModalOpen(false)} title="Check Delivery Availability" size="md">
        <form onSubmit={checkPincode} className="space-y-4">
          <p className="text-sm text-[#64748B]">Enter your 6-digit pincode to view live delivery slots and fees (Sample Hyderabad pincodes: 500081, 500034, 500032, 500072).</p>
          <input value={pinInput} onChange={(e) => setPinInput(e.target.value)} maxLength={6} placeholder="e.g. 500081" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
          {pinMsg && <p className="text-xs font-medium text-[#0d263a]">{pinMsg}</p>}
          <Button type="submit" className="w-full">Check Availability</Button>
        </form>
      </Modal>

      {/* OTP Login Modal */}
      <Modal open={authModalOpen} onClose={() => setAuthModalOpen(false)} title="Login / Sign Up (Mobile & Email OTP)" size="md">
        {!otpSent ? (
          <form onSubmit={requestOtp} className="space-y-4">
            <p className="text-sm text-[#64748B]">Enter your 10-digit mobile number or email address for passwordless OTP login.</p>
            <input value={otpIdentifier} onChange={(e) => setOtpIdentifier(e.target.value)} placeholder="9848011223 or you@example.com" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" required />
            {otpHint && <p className="text-xs text-[#D32323]">{otpHint}</p>}
            <Button type="submit" className="w-full">Send OTP</Button>
          </form>
        ) : (
          <form onSubmit={verifyOtp} className="space-y-4">
            <p className="text-sm text-[#64748B]">Enter the 6-digit OTP sent to <strong>{otpIdentifier}</strong>.</p>
            {otpHint && <p className="rounded-lg bg-[#FFF1F1] px-3 py-2 text-xs font-medium text-[#A91818]">{otpHint}</p>}
            <input value={otpCode} onChange={(e) => setOtpCode(e.target.value)} maxLength={6} placeholder="Enter 6-digit OTP" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm tracking-widest" required />
            <Button type="submit" className="w-full">Verify & Login</Button>
          </form>
        )}
      </Modal>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#0d263a] px-4 py-2.5 text-sm font-medium text-white shadow-xl md:bottom-6">
          {toast}
        </div>
      )}

      <AiAssistantWidget />
    </div>
  );
};
