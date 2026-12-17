'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { isGroceryCategory } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';
import SmartSearchBar from './SmartSearchBar';
import SiteLink from './SiteLink';

const FALLBACK_NAV_CATEGORIES = [
  { _id: 'cat-chicken', name: 'Chicken', slug: 'chicken', description: 'Antibiotic-free curry, biryani & boneless cuts' },
  { _id: 'cat-mutton', name: 'Mutton', slug: 'mutton', description: 'Tender goat shoulder, biryani & keema cuts' },
  { _id: 'cat-fish', name: 'Freshwater Fish', slug: 'fish', description: 'Korameenu, Rohu & daily coastal cuts' },
  { _id: 'cat-seafood', name: 'Seafood', slug: 'seafood', description: 'Vanjaram, Pomfret, squid & coastal catch' },
  { _id: 'cat-prawns', name: 'Prawns', slug: 'prawns', description: 'Cleaned & deveined white and tiger prawns' },
  { _id: 'cat-crabs', name: 'Crabs', slug: 'crabs', description: 'Live mud crabs & blue sea crabs' },
  { _id: 'cat-starters', name: 'Ready to Cook', slug: 'starters', description: 'Chef-marinated tikkas, kebabs & tandoori' },
  { _id: 'cat-pickles', name: 'Pickles', slug: 'pickles', description: 'Authentic Andhra chicken, mutton & prawn pickles' },
  { _id: 'cat-grocery', name: 'Grocery', slug: 'grocery', description: 'Hyderabadi spices, masalas, oils & pantry essentials' },
];

export function getCategoryRouteSlug(slug = '') {
  const s = String(slug).toLowerCase().trim();
  if (s === 'freshwater-fish' || s === 'freshwater') return 'fish';
  if (s === 'seawater-fish') return 'seafood';
  if (s === 'crab') return 'crabs';
  if (s === 'ready-to-cook' || s === 'ready-to-fry' || s === 'cooked-food') return 'starters';
  return s || 'all';
}

function getCategoryIcon(slug = '', name = '') {
  const txt = `${slug} ${name}`.toLowerCase();
  if (txt.includes('chicken') || txt.includes('poultry')) return 'fa-drumstick-bite';
  if (txt.includes('mutton') || txt.includes('goat') || txt.includes('lamb')) return 'fa-utensils';
  if (txt.includes('prawn') || txt.includes('shrimp')) return 'fa-shrimp';
  if (txt.includes('crab')) return 'fa-water';
  if (txt.includes('seafood') || txt.includes('seawater')) return 'fa-fish-fins';
  if (txt.includes('fish')) return 'fa-fish';
  if (txt.includes('pickle')) return 'fa-jar';
  if (txt.includes('ready') || txt.includes('starter') || txt.includes('fry') || txt.includes('cooked')) return 'fa-fire-burner';
  if (txt.includes('egg')) return 'fa-egg';
  if (txt.includes('combo')) return 'fa-boxes-stacked';
  if (txt.includes('grocery') || txt.includes('pantry') || txt.includes('spice') || txt.includes('masala')) return 'fa-basket-shopping';
  return 'fa-tag';
}

function getCategoryShortName(name = '') {
  if (/mutton\s*&\s*goat/i.test(name)) return 'Mutton';
  if (/freshwater\s*fish/i.test(name)) return 'Freshwater Fish';
  if (/seawater\s*fish/i.test(name)) return 'Seawater Fish';
  return name;
}

export function SiteHeader() {
  const {
    currentPath,
    navigate,
    catalog,
    cart,
    wallet,
    user,
    canOrder,
    activeZone,
    locationStatus,
    enteredPincode,
    setActiveModal,
    setCartDrawerOpen,
    notifications = [],
    unreadNotifCount = 0,
    customerPushEnabled = false,
    realtimeLive = false,
    enableCustomerPush,
    markNotifRead,
    markAllNotifsRead,
    cms,
    site,
  } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileLoyaltyOpen, setMobileLoyaltyOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [loyaltyOpen, setLoyaltyOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [openSub, setOpenSub] = useState([]);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [liveCategories, setLiveCategories] = useState([]);
  const [activeMegaCatId, setActiveMegaCatId] = useState('ALL');
  const [megaSearch, setMegaSearch] = useState('');
  const [deptScroll, setDeptScroll] = useState({ canUp: false, canDown: false, progress: 0 });
  const megaMenuRef = useRef(null);
  const deptListRef = useRef(null);
  const centerStageRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Fetch live MongoDB categories so new categories added in Admin auto-appear in Desktop Menu
  useEffect(() => {
    let active = true;
    fetch('/api/v1/categories')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload?.data || !Array.isArray(payload.data)) return;
        setLiveCategories(payload.data.filter((c) => c.isVisible !== false));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Close desktop mega-menu on Escape or outside click
  useEffect(() => {
    if (!shopOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setShopOpen(false);
    };
    const onClickOutside = (e) => {
      if (megaMenuRef.current && !megaMenuRef.current.contains(e.target)) {
        setShopOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [shopOpen]);

  const { parentCategories, subcategoriesByParent } = useMemo(() => {
    const raw = liveCategories.length > 0 ? liveCategories : FALLBACK_NAV_CATEGORIES;
    const parents = raw
      .filter((c) => !c.parentId)
      .sort((a, b) => (Number(a.displayOrder) || 99) - (Number(b.displayOrder) || 99));
    const subMap = new Map();
    raw
      .filter((c) => c.parentId)
      .forEach((sub) => {
        const pid = String(sub.parentId);
        if (!subMap.has(pid)) subMap.set(pid, []);
        subMap.get(pid).push(sub);
      });
    return { parentCategories: parents, subcategoriesByParent: subMap };
  }, [liveCategories]);

  const filteredMegaCategories = useMemo(() => {
    const q = megaSearch.trim().toLowerCase();
    if (!q) return parentCategories;
    return parentCategories.filter((cat) => {
      const subs = subcategoriesByParent.get(String(cat._id)) || [];
      return (
        cat.name.toLowerCase().includes(q) ||
        (cat.description || '').toLowerCase().includes(q) ||
        subs.some((s) => s.name.toLowerCase().includes(q))
      );
    });
  }, [parentCategories, subcategoriesByParent, megaSearch]);

  const activeMegaParent = useMemo(() => {
    if (activeMegaCatId === 'ALL') return null;
    return parentCategories.find((c) => String(c._id) === String(activeMegaCatId)) || null;
  }, [parentCategories, activeMegaCatId]);

  const activeMegaProducts = useMemo(() => {
    if (!activeMegaParent || !Array.isArray(catalog)) return [];
    const routeSlug = getCategoryRouteSlug(activeMegaParent.slug);
    const rawSlug = String(activeMegaParent.slug || '').toLowerCase();
    return catalog
      .filter((p) => {
        const pCat = String(p.category || '').toLowerCase();
        if (routeSlug === 'seafood') return /fish|seafood|prawn|crab|squid|lobster|pomfret|seer|vanjaram/i.test(`${pCat} ${p.name}`);
        if (routeSlug === 'grocery') return isGroceryCategory(p);
        return pCat === routeSlug || pCat === rawSlug || pCat.includes(routeSlug);
      })
      .slice(0, 6);
  }, [activeMegaParent, catalog]);

  const updateDeptScrollState = () => {
    const el = deptListRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const canUp = el.scrollTop > 6;
    const canDown = maxScroll - el.scrollTop > 6;
    const progress = maxScroll > 0 ? Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)) : 100;
    setDeptScroll({ canUp, canDown, progress });
  };

  useEffect(() => {
    if (!shopOpen) return;
    const t = window.setTimeout(updateDeptScrollState, 40);
    window.addEventListener('resize', updateDeptScrollState);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', updateDeptScrollState);
    };
  }, [shopOpen, parentCategories.length]);

  // Keyboard ↑ / ↓ / Enter smart navigation inside open Mega-Menu
  useEffect(() => {
    if (!shopOpen) return;
    const orderedIds = ['ALL', ...parentCategories.map((c) => String(c._id))];
    const onArrowKey = (e) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const curIdx = orderedIds.indexOf(String(activeMegaCatId));
        const nextIdx =
          e.key === 'ArrowDown'
            ? (curIdx + 1) % orderedIds.length
            : (curIdx - 1 + orderedIds.length) % orderedIds.length;
        const nextId = orderedIds[nextIdx];
        setActiveMegaCatId(nextId);
        const btn = deptListRef.current?.querySelector(`[data-mega-id="${nextId}"]`);
        btn?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } else if (e.key === 'Enter' && activeMegaParent) {
        setShopOpen(false);
        navigate(`/shop/${getCategoryRouteSlug(activeMegaParent.slug)}`);
      }
    };
    window.addEventListener('keydown', onArrowKey);
    return () => window.removeEventListener('keydown', onArrowKey);
  }, [shopOpen, activeMegaCatId, parentCategories, activeMegaParent, navigate]);

  const scrollDeptList = (dir) => {
    const el = deptListRef.current;
    if (!el) return;
    el.scrollBy({ top: dir * 190, behavior: 'smooth' });
  };

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
      const onKey = (e) => {
        if (e.key === 'Escape') setMobileMenuOpen(false);
      };
      window.addEventListener('keydown', onKey);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', onKey);
      };
    }
    document.body.style.overflow = '';
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(display-mode: standalone)').matches) setIsInstalled(true);
    if (window.__eliteInstallPrompt) setInstallPrompt(window.__eliteInstallPrompt);
    const onPrompt = (e) => {
      e.preventDefault();
      window.__eliteInstallPrompt = e;
      setInstallPrompt(e);
    };
    const onReady = () => {
      if (window.__eliteInstallPrompt) setInstallPrompt(window.__eliteInstallPrompt);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      window.__eliteInstallPrompt = null;
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('elite-pwa-ready', onReady);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('elite-pwa-ready', onReady);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    const p = installPrompt || (typeof window !== 'undefined' ? window.__eliteInstallPrompt : null);
    if (p) {
      await p.prompt();
      const choice = await p.userChoice;
      if (choice.outcome === 'accepted') setInstallPrompt(null);
      return;
    }
    if (typeof window !== 'undefined') {
      window.alert('To install Elite Nonveg: tap your browser menu (⋮) → "Install app" or "Add to Home screen".');
    }
  };

  const totalQty = cart.reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + (Number(i.price) || 0) * (Number(i.qty) || 1), 0);

  const areaName = activeZone?.activeLocality || activeZone?.name || 'Hyderabad';
  const pin = enteredPincode || activeZone?.activePincode || '';
  const locationPrimaryText = canOrder
    ? `${areaName}${pin ? ` (${pin})` : ''}`
    : locationStatus === 'out_of_area'
    ? `Out of Area${enteredPincode ? ` (${enteredPincode})` : ''}`
    : 'Set Location';
  const locationSubText = canOrder
    ? 'Delivering to'
    : locationStatus === 'out_of_area' || locationStatus === 'browse_only'
    ? 'Browse Only'
    : 'Hyderabad PIN';

  const goToHomeSection = (id) => {
    navigate('/');
    let tries = 0;
    const tick = () => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else if (tries++ < 20) setTimeout(tick, 150);
    };
    setTimeout(tick, 150);
  };

  // Two admin categories can share one shop page, so every page is listed once.
  const mobileShopLeaves = [
    ...new Map(
      parentCategories.map((c) => [getCategoryRouteSlug(c.slug), { label: c.name, id: getCategoryRouteSlug(c.slug), icon: getCategoryIcon(c.slug, c.name) }])
    ).values(),
  ];

  const goCat = (id) => {
    setShopOpen(false);
    setOpenSub([]);
    setMobileMenuOpen(false);
    navigate(`/shop/${id}`);
  };

  return (
    <>
    <header
      className={`sticky top-0 z-[1000] border-t-[3px] border-t-[#D32323] bg-white/95 backdrop-blur-md text-[#0d263a] transition-shadow duration-200 ${
        scrolled ? 'shadow-[0_8px_28px_rgba(20,21,24,0.1)] border-b border-stone-200' : 'border-b border-stone-200/80'
      }`}
    >
      {site.announcementOn && site.announcementText && (
        <div className="bg-[#0d263a] px-4 py-1.5 text-center text-[11px] font-bold text-white sm:text-xs">
          {site.announcementUrl ? (
            <SiteLink to={site.announcementUrl} className="underline-offset-2 hover:underline">
              {site.announcementText}
            </SiteLink>
          ) : (
            site.announcementText
          )}
        </div>
      )}
      {/* MOBILE APP-STYLE HEADER (< 768px): Ultra-Clean 2-Row Layout + Quick Chips (No Top Cart) */}
      <div className="md:hidden">
        {/* Mobile Row 1: Menu + Brand Logo | Compact Location + Install + Profile */}
        <div className="px-3.5 pt-2.5 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="w-9 h-9 rounded-xl bg-[#F6F7F9] hover:bg-[#FFF1F1] border border-stone-200/80 text-[#0d263a] hover:text-[#D32323] inline-flex items-center justify-center shrink-0 transition-colors active:scale-95"
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              <i className={`fa-solid ${mobileMenuOpen ? 'fa-xmark text-base' : 'fa-bars text-sm'}`} />
            </button>

            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center shrink-0 focus:outline-none"
              aria-label="Elite Nonveg Home"
            >
              <img
                src="/assets/images/elite-logo.png"
                alt="Elite Nonveg"
                className="h-9 w-auto object-contain"
              />
            </button>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setActiveModal('location')}
              className="group h-9 px-2.5 rounded-xl bg-[#F6F7F9] hover:bg-[#FFF1F1] border border-stone-200/90 text-[#0d263a] inline-flex items-center gap-1.5 min-w-0 max-w-[148px] transition-all active:scale-95"
              title="Set Delivery Location"
            >
              <i
                className={`fa-solid fa-location-dot text-xs shrink-0 ${
                  canOrder ? 'text-[#D32323]' : 'text-stone-500'
                }`}
              />
              <span className="flex flex-col text-left leading-none min-w-0">
                <span className="text-[8.5px] font-bold uppercase tracking-wider text-stone-500 truncate">
                  {canOrder ? 'Deliver to' : 'Location'}
                </span>
                <span className="text-[11px] font-extrabold text-[#0d263a] truncate mt-0.5">
                  {locationPrimaryText}
                </span>
              </span>
              <i className="fa-solid fa-chevron-down text-[8px] text-stone-400 shrink-0" />
            </button>

            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="h-9 px-2.5 rounded-xl bg-[#D32323] hover:bg-[#A91818] text-white font-extrabold text-[11px] inline-flex items-center gap-1 shadow-xs shrink-0 transition active:scale-95"
                title="Install App"
              >
                <i className="fa-solid fa-download text-[10px]" />
                <span>App</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative w-9 h-9 rounded-xl bg-[#F6F7F9] hover:bg-[#FFF1F1] border border-stone-200 text-[#0d263a] inline-flex items-center justify-center shrink-0 transition"
              aria-label="Notifications"
              title="Order Alerts & Updates"
            >
              <i className="fa-regular fa-bell text-xs" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#D32323] text-white text-[9px] font-black inline-flex items-center justify-center">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/account')}
              className="w-9 h-9 rounded-xl bg-[#0d263a] text-white inline-flex items-center justify-center shrink-0 transition active:scale-95"
              aria-label="My Account"
              title="My Account"
            >
              <i className="fa-regular fa-user text-xs" />
            </button>
          </div>
        </div>

        {/* Mobile Row 2: Full-Width Smart Search Bar (Text + Voice + Camera/Upload) */}
        <div className="px-3.5 pb-2">
          <SmartSearchBar compact />
        </div>

        {/* Mobile Row 3: Elite Loyalty Trigger + 1-Tap Quick Category Pills */}
        <div className="px-3.5 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setMobileLoyaltyOpen(true)}
            className={`inline-flex shrink-0 items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border transition ${
              currentPath === '/wallet' || currentPath === '/membership' || currentPath === '/offers'
                ? 'bg-[#D32323] text-white border-[#D32323]'
                : 'bg-[#0f2a3f] text-white border-[#0f2a3f]'
            }`}
          >
            <i className="fa-solid fa-crown text-[10px] text-amber-400" />
            <span>Elite Loyalty</span>
            <span className="px-1.5 py-0.2 rounded-full bg-[#D32323] text-white text-[9px] font-black leading-tight">
              ₹{wallet.balance}
            </span>
          </button>
          {[
            { label: 'Chicken', path: '/shop/chicken', icon: 'fa-drumstick-bite' },
            { label: 'Mutton', path: '/shop/mutton', icon: 'fa-utensils' },
            { label: 'Fish', path: '/shop/fish', icon: 'fa-fish' },
            { label: 'Prawns', path: '/shop/prawns', icon: 'fa-shrimp' },
            { label: 'Pickles', path: '/shop/pickles', icon: 'fa-jar' },
            { label: 'Offers', path: '/offers', icon: 'fa-tags' },
          ].map((pill) => {
            const isAct = currentPath === pill.path;
            return (
              <button
                key={pill.path}
                type="button"
                onClick={() => navigate(pill.path)}
                className={`inline-flex shrink-0 items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition ${
                  isAct
                    ? 'bg-[#D32323] text-white border-[#D32323]'
                    : 'bg-white text-[#0d263a] border-stone-200 hover:border-[#D32323] hover:text-[#D32323]'
                }`}
              >
                <i className={`fa-solid ${pill.icon} text-[10px] ${isAct ? 'text-white' : 'text-[#D32323]'}`} />
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* DESKTOP & TABLET SINGLE-ROW UNIFIED HEADER (md+): Mandatory Core Links + Decluttered Right Actions */}
      <div ref={megaMenuRef} className="hidden md:block relative">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 h-16 lg:h-[70px] flex items-center justify-between gap-2 lg:gap-3">
          {/* Left: Hamburger (tablet) + Logo + Compact Location */}
          <div className="flex items-center gap-2 lg:gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden w-9 h-9 rounded-full bg-stone-100 hover:bg-rose-50 text-[#0f2a3f] hover:text-[#D32323] inline-flex items-center justify-center shrink-0 transition-colors"
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              <i className={`fa-solid ${mobileMenuOpen ? 'fa-xmark text-base' : 'fa-bars text-sm'}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setShopOpen(false);
                navigate('/');
              }}
              className="flex items-center shrink-0 focus:outline-none"
              aria-label="Elite Nonveg Home"
            >
              <img
                src="/assets/images/elite-logo.png"
                alt="Elite Nonveg"
                className="h-10 lg:h-11 w-auto object-contain"
              />
            </button>

            <span className="h-6 w-px bg-stone-200 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setActiveModal('location')}
              className="group h-10 px-2.5 xl:px-3 rounded-full bg-stone-50 hover:bg-[#FFF1F1] border border-stone-200/90 hover:border-[#D32323]/30 text-[#0d263a] inline-flex items-center gap-1.5 transition-all min-w-0 max-w-[148px] xl:max-w-[178px]"
              title="Check Delivery PIN Code"
            >
              <span
                className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 ${
                  canOrder ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-[#D32323]'
                }`}
              >
                <i className="fa-solid fa-location-dot text-[11px]" />
              </span>
              <span className="flex flex-col text-left leading-tight min-w-0">
                <span className="text-[8.5px] font-bold uppercase tracking-wider text-stone-500 truncate">
                  {locationSubText}
                </span>
                <span className="text-[11px] font-extrabold text-[#0f2a3f] group-hover:text-[#D32323] truncate transition-colors">
                  {locationPrimaryText}
                </span>
              </span>
              <i className="fa-solid fa-chevron-down text-[8.5px] text-stone-400 shrink-0" />
            </button>
          </div>

          {/* Mandatory Primary Desktop Navigation: Home, Categories, Offers, Contact Us, More */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 xl:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShopOpen(false);
                navigate('/');
              }}
              className={`h-9 px-2.5 xl:px-3 rounded-full text-[12.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
                currentPath === '/'
                  ? 'bg-[#FFF1F1] text-[#D32323]'
                  : 'text-[#0f2a3f] hover:text-[#D32323] hover:bg-stone-100/80'
              }`}
            >
              <span>Home</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShopOpen((v) => !v);
                setLoyaltyOpen(false);
                setContactOpen(false);
              }}
              aria-expanded={shopOpen}
              className={`h-9 px-3 xl:px-3.5 rounded-full font-extrabold text-[12px] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                shopOpen
                  ? 'bg-[#D32323] text-white shadow-[0_6px_18px_rgba(211,35,35,0.28)]'
                  : 'bg-[#0f2a3f] hover:bg-[#D32323] text-white shadow-xs'
              }`}
            >
              <i className={`fa-solid ${shopOpen ? 'fa-xmark' : 'fa-grip'} text-[10.5px]`} />
              <span>Categories</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-black leading-none ${
                  shopOpen ? 'bg-white text-[#D32323]' : 'bg-[#D32323] text-white'
                }`}
              >
                {parentCategories.length}
              </span>
              <i className={`fa-solid fa-chevron-down text-[8.5px] opacity-85 transition-transform ${shopOpen ? 'rotate-180' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setShopOpen(false);
                navigate('/contact');
              }}
              className={`h-9 px-2.5 xl:px-3 rounded-full text-[12.5px] font-bold inline-flex items-center whitespace-nowrap transition ${
                currentPath === '/contact'
                  ? 'bg-[#FFF1F1] text-[#D32323]'
                  : 'text-[#0f2a3f] hover:text-[#D32323] hover:bg-stone-100/80'
              }`}
            >
              <span>Contact Us</span>
            </button>

            <div
              className="relative"
              onMouseEnter={() => setContactOpen(true)}
              onMouseLeave={() => setContactOpen(false)}
            >
              <button
                type="button"
                onClick={() => {
                  setContactOpen((v) => !v);
                  setShopOpen(false);
                }}
                aria-expanded={contactOpen}
                className={`h-9 px-2.5 xl:px-3 rounded-full text-[12.5px] font-bold inline-flex items-center gap-1 whitespace-nowrap transition ${
                  contactOpen
                    ? 'bg-[#0f2a3f] text-white'
                    : 'text-[#0f2a3f] hover:text-[#D32323] hover:bg-stone-100/80'
                }`}
              >
                <span>More</span>
                <i className={`fa-solid fa-chevron-down text-[8.5px] transition-transform ${contactOpen ? 'rotate-180' : ''}`} />
              </button>
              {contactOpen && (
                <div className="absolute left-0 top-full pt-2 z-[1100]">
                  <div className="w-64 rounded-2xl bg-white text-stone-800 shadow-[0_18px_46px_rgba(15,42,63,0.18)] border border-stone-200/80 overflow-hidden">
                    {/* Relocated Quick Utilities: Wallet Balance + Install App */}
                    <div className="p-2.5 bg-[#F8F9FB] border-b border-stone-200/75 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setContactOpen(false);
                          navigate('/wallet');
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/80 hover:border-[#D32323] flex items-center justify-between transition"
                      >
                        <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#0f2a3f]">
                          <i className="fa-solid fa-wallet text-[#D32323]" />
                          <span>Wallet &amp; Rewards</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#FFF1F1] text-[#D32323] text-[11px] font-black">
                          ₹{wallet.balance}
                        </span>
                      </button>
                      {!isInstalled && (
                        <button
                          type="button"
                          onClick={() => {
                            setContactOpen(false);
                            handleInstallPwa();
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-[#0f2a3f] hover:bg-[#D32323] text-white text-xs font-extrabold flex items-center justify-center gap-2 transition"
                        >
                          <i className="fa-solid fa-download text-[11px]" />
                          <span>Install Elite App</span>
                        </button>
                      )}
                    </div>

                    <div className="py-1.5">
                      {[
                        { label: 'Track Order', path: '/orders', icon: 'fa-truck-fast' },
                        { label: 'All Products', path: '/shop', icon: 'fa-border-all' },
                        { label: 'Support & Tickets', path: '/support', icon: 'fa-ticket' },
                        { label: 'Membership (Prime)', path: '/membership', icon: 'fa-crown' },
                        { label: 'Bulk / B2B Orders', path: '/bulk-orders', icon: 'fa-boxes-stacked' },
                        { label: 'Kitchen Blog & Guides', path: '/guides', icon: 'fa-book-open' },
                        { label: 'About Us', path: '/about', icon: 'fa-circle-info' },
                        { label: 'FAQ & Help', path: '/faq', icon: 'fa-circle-question' },
                        { label: 'Rider Careers', path: '/careers', icon: 'fa-motorcycle' },
                      ].map((link) => (
                        <button
                          key={link.path}
                          type="button"
                          onClick={() => {
                            setContactOpen(false);
                            navigate(link.path);
                          }}
                          className="w-full text-left px-4 py-2 text-[12.5px] font-semibold text-stone-700 hover:bg-[#FFF1F1] hover:text-[#D32323] flex items-center gap-2.5 transition-colors"
                        >
                          <i className={`fa-solid ${link.icon} text-xs w-4 text-center text-[#D32323]/80`} />
                          <span>{link.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Center: Clean Predictive Smart Search Bar */}
          <div className="flex-1 min-w-[165px] max-w-[330px] xl:max-w-[400px]">
            <SmartSearchBar />
          </div>

          {/* Right Cluster: Elite Loyalty (Right after Search) → Account + Cart (Far Right End) */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Elite Loyalty Dropdown: Wallet & Rewards, Add Money, Offers (20% OFF), Prime Membership & Referrals */}
            <div
              className="relative"
              onMouseEnter={() => setLoyaltyOpen(true)}
              onMouseLeave={() => setLoyaltyOpen(false)}
            >
              <button
                type="button"
                onClick={() => {
                  setLoyaltyOpen((v) => !v);
                  setShopOpen(false);
                  setContactOpen(false);
                }}
                aria-expanded={loyaltyOpen}
                className={`h-10 px-3 xl:px-3.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap border transition cursor-pointer ${
                  loyaltyOpen || currentPath === '/wallet' || currentPath === '/membership' || currentPath === '/offers'
                    ? 'bg-[#0f2a3f] text-white border-[#0f2a3f] shadow-sm'
                    : 'bg-[#F8F9FB] text-[#0f2a3f] border-stone-200 hover:bg-[#0f2a3f] hover:text-white hover:border-[#0f2a3f]'
                }`}
                title="Elite Loyalty · Wallet, Offers & Rewards"
              >
                <i className={`fa-solid fa-crown text-[11px] ${loyaltyOpen || currentPath === '/wallet' || currentPath === '/membership' || currentPath === '/offers' ? 'text-amber-400' : 'text-[#D32323]'}`} />
                <span>Elite Loyalty</span>
                <i className={`fa-solid fa-chevron-down text-[8.5px] opacity-80 transition-transform ${loyaltyOpen ? 'rotate-180' : ''}`} />
              </button>

              {loyaltyOpen && (
                <div className="absolute right-0 top-full pt-2 z-[1110]">
                  <div className="w-72 rounded-2xl bg-white text-stone-800 shadow-[0_18px_46px_rgba(15,42,63,0.18)] border border-stone-200/80 overflow-hidden">
                    {/* Navy Loyalty Balance Summary + Instant Add Button */}
                    <div className="p-3.5 bg-[#0f2a3f] text-white flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                          <i className="fa-solid fa-crown text-[9px]" />
                          <span>Elite Loyalty Wallet</span>
                        </div>
                        <div className="text-lg font-black leading-tight mt-0.5">₹{wallet.balance}</div>
                        <div className="text-[10px] text-slate-300">Redeemable on every fresh order</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setLoyaltyOpen(false);
                          setActiveModal('wallet');
                        }}
                        className="h-8 px-3 rounded-full bg-[#D32323] hover:bg-white hover:text-[#D32323] text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm transition cursor-pointer shrink-0"
                      >
                        <i className="fa-solid fa-plus text-[10px]" />
                        <span>Add</span>
                      </button>
                    </div>

                    {/* Loyalty & Offers Links */}
                    <div className="p-2 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setLoyaltyOpen(false);
                          navigate('/wallet');
                        }}
                        className="w-full px-3 py-2.5 rounded-xl hover:bg-[#FFF1F1] text-left flex items-center justify-between gap-2 transition group"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-[#FFF1F1] group-hover:bg-[#D32323] text-[#D32323] group-hover:text-white inline-flex items-center justify-center transition">
                            <i className="fa-solid fa-wallet text-xs" />
                          </span>
                          <span>
                            <span className="block text-xs font-extrabold text-[#0f2a3f] group-hover:text-[#D32323]">
                              Wallet &amp; Rewards
                            </span>
                            <span className="block text-[10.5px] text-stone-500">
                              Cashback balance &amp; reward ledger
                            </span>
                          </span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-stone-100 text-[#0f2a3f] text-[10.5px] font-black">
                          ₹{wallet.balance}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setLoyaltyOpen(false);
                          setActiveModal('wallet');
                        }}
                        className="w-full px-3 py-2.5 rounded-xl hover:bg-[#FFF1F1] text-left flex items-center justify-between gap-2 transition group"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-stone-100 group-hover:bg-[#0f2a3f] text-[#0f2a3f] group-hover:text-white inline-flex items-center justify-center transition">
                            <i className="fa-solid fa-circle-plus text-xs" />
                          </span>
                          <span>
                            <span className="block text-xs font-extrabold text-[#0f2a3f] group-hover:text-[#D32323]">
                              Add Money to Wallet
                            </span>
                            <span className="block text-[10.5px] text-stone-500">
                              Quick +₹250 / +₹500 instant top-up
                            </span>
                          </span>
                        </span>
                        <i className="fa-solid fa-chevron-right text-[9px] text-stone-400 group-hover:text-[#D32323]" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setLoyaltyOpen(false);
                          navigate('/offers');
                        }}
                        className="w-full px-3 py-2.5 rounded-xl hover:bg-[#FFF1F1] text-left flex items-center justify-between gap-2 transition group"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-[#FFF1F1] group-hover:bg-[#D32323] text-[#D32323] group-hover:text-white inline-flex items-center justify-center transition">
                            <i className="fa-solid fa-tags text-xs" />
                          </span>
                          <span>
                            <span className="block text-xs font-extrabold text-[#0f2a3f] group-hover:text-[#D32323]">
                              Offers &amp; Coupons
                            </span>
                            <span className="block text-[10.5px] text-stone-500">
                              Exclusive deals &amp; promo codes
                            </span>
                          </span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded-full bg-[#D32323] text-white text-[9.5px] font-black">
                          20% OFF
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setLoyaltyOpen(false);
                          navigate('/membership');
                        }}
                        className="w-full px-3 py-2.5 rounded-xl hover:bg-[#FFF1F1] text-left flex items-center justify-between gap-2 transition group"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-amber-50 group-hover:bg-[#D32323] text-amber-600 group-hover:text-white inline-flex items-center justify-center transition">
                            <i className="fa-solid fa-crown text-xs" />
                          </span>
                          <span>
                            <span className="block text-xs font-extrabold text-[#0f2a3f] group-hover:text-[#D32323]">
                              Elite Prime Membership
                            </span>
                            <span className="block text-[10.5px] text-stone-500">
                              Free express delivery &amp; VIP perks
                            </span>
                          </span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded-full bg-[#FFF1F1] text-[#D32323] text-[9.5px] font-black">
                          VIP
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setLoyaltyOpen(false);
                          setActiveModal('wallet');
                        }}
                        className="w-full px-3 py-2.5 rounded-xl hover:bg-[#FFF1F1] text-left flex items-center justify-between gap-2 transition group"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-emerald-50 group-hover:bg-[#0f2a3f] text-emerald-700 group-hover:text-white inline-flex items-center justify-center transition">
                            <i className="fa-solid fa-gift text-xs" />
                          </span>
                          <span>
                            <span className="block text-xs font-extrabold text-[#0f2a3f] group-hover:text-[#D32323]">
                              Refer &amp; Earn ₹100
                            </span>
                            <span className="block text-[10.5px] text-stone-500">
                              Share code {user.referralCode || 'ELITE-HYD50'}
                            </span>
                          </span>
                        </span>
                        <i className="fa-solid fa-chevron-right text-[9px] text-stone-400 group-hover:text-[#D32323]" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Notification Bell Drawer */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative w-10 h-10 p-0 rounded-full shrink-0 inline-flex items-center justify-center bg-[#F6F7F9] hover:bg-[#FFF1F1] border border-stone-200 text-[#0d263a] transition cursor-pointer"
                aria-label="Customer Notifications"
                title="Live Order & Fresh Catch Alerts"
              >
                <i className="fa-regular fa-bell text-sm" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D32323] text-white text-[10px] font-black inline-flex items-center justify-center shadow">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-[1140]" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2.5 z-[1150] w-80 sm:w-96 rounded-2xl bg-white border border-stone-200 shadow-[0_20px_50px_rgba(13,38,58,0.2)] overflow-hidden text-left">
                    <div className="px-4 py-3 bg-[#F8FAFC] border-b border-stone-200/80 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-[#0d263a] flex items-center gap-1.5">
                          <span>Live Order &amp; Offer Alerts</span>
                          {realtimeLive && (
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-extrabold">
                              LIVE
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] text-stone-500">{unreadNotifCount} unread updates</div>
                      </div>
                      <div className="flex items-center gap-2">
                        {!customerPushEnabled && (
                          <button
                            type="button"
                            onClick={() => enableCustomerPush?.()}
                            className="px-2.5 py-1 rounded-lg bg-[#D32323] text-white text-[10px] font-extrabold hover:bg-[#A91818] cursor-pointer"
                          >
                            Enable Push
                          </button>
                        )}
                        {unreadNotifCount > 0 && (
                          <button
                            type="button"
                            onClick={() => markAllNotifsRead?.()}
                            className="text-[10.5px] font-bold text-[#D32323] hover:underline cursor-pointer"
                          >
                            Mark Read
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-stone-500">
                          No alerts yet. Place an order or enable push for live delivery updates!
                        </div>
                      ) : (
                        notifications.slice(0, 15).map((n) => (
                          <button
                            key={n._id}
                            type="button"
                            onClick={() => {
                              if (!n.readAt) markNotifRead?.(n._id);
                              setNotifOpen(false);
                              navigate(n.url || (n.orderNumber ? '/orders' : '/shop'));
                            }}
                            className={`w-full px-4 py-3 text-left flex items-start gap-2.5 hover:bg-stone-50 transition cursor-pointer ${
                              !n.readAt ? 'bg-rose-50/40' : ''
                            }`}
                          >
                            <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${!n.readAt ? 'bg-[#D32323]' : 'bg-stone-300'}`} />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-extrabold text-[#0d263a] truncate">{n.title}</div>
                              <div className="text-[11px] text-stone-600 line-clamp-2 mt-0.5">{n.body}</div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Far Right End: Perfect Circle Account Avatar (Red default -> Deep Navy #0f2a3f hover) + Cart */}
            <button
              type="button"
              onClick={() => navigate('/account')}
              className={`relative w-10 h-10 p-0 rounded-full shrink-0 inline-flex items-center justify-center text-white border transition-all duration-200 active:scale-95 cursor-pointer ${
                currentPath === '/account'
                  ? 'bg-[#0f2a3f] border-[#0f2a3f] shadow-[0_6px_18px_rgba(15,42,63,0.32)]'
                  : 'bg-[#D32323] border-[#D32323] shadow-[0_6px_16px_rgba(211,35,35,0.28)] hover:bg-[#0f2a3f] hover:border-[#0f2a3f] hover:shadow-[0_6px_18px_rgba(15,42,63,0.32)]'
              }`}
              aria-label="My Account"
              title={user.isLoggedIn ? `${user.name} · My Account` : 'My Account / Sign In'}
            >
              {user.isLoggedIn && user.name ? (
                <span className="text-[12px] font-black uppercase leading-none tracking-tight">
                  {user.name
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join('')}
                </span>
              ) : (
                <i className="fa-regular fa-user text-[14px] leading-none" />
              )}
              {user.isLoggedIn && (
                <span
                  className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
                  aria-hidden="true"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="inline-flex relative h-10 px-3.5 lg:px-4 rounded-full bg-[#D32323] hover:bg-[#0f2a3f] text-white font-extrabold text-xs items-center gap-2 shadow-[0_6px_18px_rgba(211,35,35,0.28)] transition-all active:scale-95 cursor-pointer"
              title="View Cart"
            >
              <i className="fa-solid fa-bag-shopping text-xs shrink-0" />
              <span>{totalQty > 0 ? `₹${cartSubtotal}` : 'Cart'}</span>
              <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-white text-[#D32323] text-[11px] font-black leading-none tabular-nums inline-flex items-center justify-center shrink-0 shadow-xs">
                {totalQty > 99 ? '99+' : totalQty}
              </span>
            </button>
          </div>
        </div>

        {/* FULL-WIDTH SCALABLE CATEGORY MEGA-MENU PANEL (Viewport-Clamped + Smart Scroll) */}
        {shopOpen && (
          <div className="absolute left-0 right-0 top-full z-[1120] px-4 lg:px-6 pt-2">
            <div className="max-w-[1320px] w-full mx-auto rounded-2xl bg-white border border-stone-200 shadow-[0_24px_60px_rgba(20,21,24,0.2)] overflow-hidden flex flex-col max-h-[calc(100vh-92px)]">
              {/* Mega-Menu Top Bar: Live Filter Search + Browse All */}
              <div className="px-4 lg:px-5 py-2.5 bg-[#F8F9FB] border-b border-stone-200/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[#0d263a] text-white inline-flex items-center justify-center text-xs shrink-0">
                    <i className="fa-solid fa-layer-group text-[#D32323]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#0d263a] tracking-tight truncate">
                      Explore All Storefront Departments
                    </div>
                    <div className="text-[11px] font-semibold text-stone-500 truncate">
                      {parentCategories.length} live categories · Use scroll or ↑↓ keys to browse
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="relative w-48 lg:w-56 xl:w-64">
                    <i className="fa-solid fa-magnifying-glass text-stone-400 text-xs absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={megaSearch}
                      onChange={(e) => {
                        setMegaSearch(e.target.value);
                        setActiveMegaCatId('ALL');
                      }}
                      placeholder="Filter categories or cuts..."
                      className="w-full h-9 pl-8 pr-7 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-[#0d263a] placeholder:text-stone-400 focus:outline-none focus:border-[#D32323]"
                    />
                    {megaSearch && (
                      <button
                        type="button"
                        onClick={() => setMegaSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#D32323] text-xs"
                      >
                        <i className="fa-solid fa-xmark" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShopOpen(false);
                      navigate('/shop');
                    }}
                    className="h-9 px-3.5 rounded-xl bg-[#D32323] hover:bg-[#A91818] text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition"
                  >
                    <span>All Products</span>
                    <i className="fa-solid fa-arrow-right text-[10px]" />
                  </button>
                </div>
              </div>

              {/* Mega-Menu 3-Column Body (Independent Smart-Scroll Panes Locked Inside Viewport) */}
              <div className="grid grid-cols-12 flex-1 min-h-0 overflow-hidden">
                {/* Column 1 (3 cols): Smart-Scrollable Parent Department List with Fade Masks & Scroll Pills */}
                <div className="col-span-4 xl:col-span-3 relative border-r border-stone-200/80 bg-[#FAFAFB] flex flex-col min-h-0">
                  {/* Top Smart Scroll Progress Track */}
                  <div className="h-[2px] w-full bg-stone-200/70 shrink-0 overflow-hidden">
                    <div
                      className="h-full bg-[#D32323] transition-all duration-150"
                      style={{ width: `${Math.max(12, deptScroll.progress)}%` }}
                    />
                  </div>

                  {/* Top Fade + Smart Up Nudge Pill */}
                  {deptScroll.canUp && (
                    <div className="absolute top-[2px] left-0 right-1 z-20 pt-1.5 pb-4 bg-gradient-to-b from-[#FAFAFB] via-[#FAFAFB]/95 to-transparent flex justify-center pointer-events-none">
                      <button
                        type="button"
                        onClick={() => scrollDeptList(-1)}
                        className="pointer-events-auto h-6 px-2.5 rounded-full bg-white border border-stone-200 shadow-sm text-[10px] font-extrabold text-[#0d263a] hover:border-[#D32323] hover:text-[#D32323] inline-flex items-center gap-1 transition"
                      >
                        <i className="fa-solid fa-chevron-up text-[8px] text-[#D32323]" />
                        <span>Scroll up</span>
                      </button>
                    </div>
                  )}

                  <div
                    ref={deptListRef}
                    onScroll={updateDeptScrollState}
                    className="flex-1 min-h-0 overflow-y-auto elite-smart-scroll p-2.5 space-y-1"
                  >
                    <button
                      type="button"
                      data-mega-id="ALL"
                      onMouseEnter={() => setActiveMegaCatId('ALL')}
                      onClick={() => setActiveMegaCatId('ALL')}
                      className={`w-full px-3 py-2.5 rounded-xl text-left text-xs font-extrabold flex items-center justify-between transition ${
                        activeMegaCatId === 'ALL'
                          ? 'bg-[#0d263a] text-white shadow-xs'
                          : 'text-[#0d263a] hover:bg-white hover:text-[#D32323]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <i className={`fa-solid fa-border-all text-xs ${activeMegaCatId === 'ALL' ? 'text-[#D32323]' : 'text-stone-400'}`} />
                        <span>All Departments</span>
                      </span>
                      <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${activeMegaCatId === 'ALL' ? 'bg-white/15 text-white' : 'bg-stone-200/70 text-stone-600'}`}>
                        {parentCategories.length}
                      </span>
                    </button>

                    {parentCategories.map((cat) => {
                      const isSelected = String(activeMegaCatId) === String(cat._id);
                      const subCount = (subcategoriesByParent.get(String(cat._id)) || []).length;
                      const icon = getCategoryIcon(cat.slug, cat.name);
                      return (
                        <button
                          key={cat._id || cat.slug}
                          type="button"
                          data-mega-id={String(cat._id)}
                          onMouseEnter={() => setActiveMegaCatId(cat._id)}
                          onClick={() => {
                            setShopOpen(false);
                            navigate(`/shop/${getCategoryRouteSlug(cat.slug)}`);
                          }}
                          className={`w-full px-3 py-2 rounded-xl text-left text-[12.5px] font-bold flex items-center justify-between gap-2 transition ${
                            isSelected
                              ? 'bg-[#FFF1F1] text-[#D32323] ring-1 ring-[#D32323]/25'
                              : 'text-stone-700 hover:bg-white hover:text-[#D32323]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2.5 min-w-0">
                            <i className={`fa-solid ${icon} text-xs w-4 text-center shrink-0 ${isSelected ? 'text-[#D32323]' : 'text-stone-400'}`} />
                            <span className="truncate">{cat.name}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            {subCount > 0 && (
                              <span className="text-[10px] font-bold text-stone-400">{subCount}</span>
                            )}
                            <i className={`fa-solid fa-chevron-right text-[9px] ${isSelected ? 'text-[#D32323]' : 'text-stone-300'}`} />
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Bottom Fade + Smart Down Nudge Pill */}
                  {deptScroll.canDown && (
                    <div className="absolute bottom-0 left-0 right-1 z-20 pt-5 pb-2 bg-gradient-to-t from-[#FAFAFB] via-[#FAFAFB]/95 to-transparent flex justify-center pointer-events-none">
                      <button
                        type="button"
                        onClick={() => scrollDeptList(1)}
                        className="pointer-events-auto h-6 px-3 rounded-full bg-[#0d263a] hover:bg-[#D32323] text-white shadow-md text-[10px] font-extrabold inline-flex items-center gap-1.5 transition"
                      >
                        <span>More categories</span>
                        <i className="fa-solid fa-chevron-down text-[8px]" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Column 2 (Full Remaining Width): Smart-Scrollable Dynamic Category Grid / Subcategories / Live Products */}
                <div
                  ref={centerStageRef}
                  className="col-span-8 xl:col-span-9 p-4 lg:p-5 overflow-y-auto elite-smart-scroll bg-white min-h-0"
                >
                  {activeMegaParent && !megaSearch ? (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-4 pb-3 border-b border-stone-100">
                        <div className="min-w-0">
                          <div className="inline-flex items-center gap-2">
                            <span className="w-8 h-8 rounded-xl bg-[#FFF1F1] text-[#D32323] inline-flex items-center justify-center shrink-0">
                              <i className={`fa-solid ${getCategoryIcon(activeMegaParent.slug, activeMegaParent.name)} text-sm`} />
                            </span>
                            <h3 className="text-base font-black text-[#0d263a] truncate">{activeMegaParent.name}</h3>
                          </div>
                          {activeMegaParent.description && (
                            <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
                              {activeMegaParent.description}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShopOpen(false);
                            navigate(`/shop/${getCategoryRouteSlug(activeMegaParent.slug)}`);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#0d263a] hover:bg-[#D32323] text-white text-xs font-extrabold whitespace-nowrap inline-flex items-center gap-1.5 transition shrink-0"
                        >
                          <span>Shop {getCategoryShortName(activeMegaParent.name)}</span>
                          <i className="fa-solid fa-arrow-right text-[10px]" />
                        </button>
                      </div>

                      {(subcategoriesByParent.get(String(activeMegaParent._id)) || []).length > 0 && (
                        <div>
                          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-stone-400 mb-2">
                            Popular Cuts &amp; Subcategories
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {(subcategoriesByParent.get(String(activeMegaParent._id)) || []).map((sub) => (
                              <button
                                key={sub._id || sub.slug}
                                type="button"
                                onClick={() => {
                                  setShopOpen(false);
                                  navigate(`/shop/${getCategoryRouteSlug(activeMegaParent.slug)}`);
                                }}
                                className="group p-2.5 rounded-xl border border-stone-200/80 hover:border-[#D32323] hover:bg-[#FFF1F1]/40 text-left flex items-center justify-between gap-2 transition"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-extrabold text-[#0d263a] group-hover:text-[#D32323] truncate">
                                    {sub.name}
                                  </div>
                                  <div className="text-[10.5px] text-stone-500 truncate mt-0.5">
                                    Fresh cut · Hygienic pack
                                  </div>
                                </div>
                                <i className="fa-solid fa-arrow-right text-[10px] text-stone-300 group-hover:text-[#D32323] transition" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeMegaProducts.length > 0 ? (
                        <div>
                          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-stone-400 mb-2">
                            Popular in {activeMegaParent.name}
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            {activeMegaProducts.map((item) => (
                              <button
                                key={item.id || item.name}
                                type="button"
                                onClick={() => {
                                  setShopOpen(false);
                                  navigate(item.slug ? `/product/${item.slug}` : `/shop/${getCategoryRouteSlug(activeMegaParent.slug)}`);
                                }}
                                className="group p-2 rounded-xl border border-stone-200/80 hover:border-[#D32323] hover:bg-[#FFF1F1]/30 text-left flex items-center gap-2.5 transition"
                              >
                                <img
                                  src={item.img || '/assets/images/explore-chicken.jpg'}
                                  alt={item.name}
                                  className="w-11 h-11 rounded-lg object-cover shrink-0 bg-stone-100"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-extrabold text-[#0d263a] group-hover:text-[#D32323] truncate">
                                    {item.name}
                                  </div>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-xs font-black text-[#D32323]">₹{item.price}</span>
                                    <span className="text-[10px] font-semibold text-stone-400 truncate">
                                      {item.weight || '500g'}
                                    </span>
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-[#F8F9FB] border border-stone-200/70 p-4 flex items-center justify-between gap-4">
                          <div>
                            <div className="text-xs font-extrabold text-[#0d263a]">
                              Browse all items in {activeMegaParent.name}
                            </div>
                            <div className="text-[11px] text-stone-500 mt-0.5">
                              Select custom weights, cutting styles &amp; express Hyderabad delivery slots.
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setShopOpen(false);
                              navigate(`/shop/${getCategoryRouteSlug(activeMegaParent.slug)}`);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-[#D32323] hover:bg-[#A91818] text-white text-xs font-extrabold whitespace-nowrap transition"
                          >
                            View Items
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-stone-400">
                          {megaSearch
                            ? `Matching Categories (${filteredMegaCategories.length})`
                            : `All Active Categories (${filteredMegaCategories.length})`}
                        </span>
                      </div>
                      {filteredMegaCategories.length === 0 ? (
                        <div className="py-10 text-center text-xs font-semibold text-stone-500">
                          No category matched &ldquo;{megaSearch}&rdquo;. Try searching directly in the main search bar.
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                          {filteredMegaCategories.map((cat) => {
                            const icon = getCategoryIcon(cat.slug, cat.name);
                            const subCount = (subcategoriesByParent.get(String(cat._id)) || []).length;
                            return (
                              <button
                                key={cat._id || cat.slug}
                                type="button"
                                onClick={() => {
                                  setShopOpen(false);
                                  navigate(`/shop/${getCategoryRouteSlug(cat.slug)}`);
                                }}
                                className="group p-3 rounded-xl border border-stone-200/80 hover:border-[#D32323] hover:bg-[#FFF1F1]/40 text-left flex items-start gap-2.5 transition"
                              >
                                <span className="w-8 h-8 rounded-lg bg-[#F6F7F9] group-hover:bg-[#D32323] text-[#D32323] group-hover:text-white inline-flex items-center justify-center shrink-0 transition">
                                  <i className={`fa-solid ${icon} text-xs`} />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-extrabold text-[#0d263a] group-hover:text-[#D32323] truncate">
                                    {cat.name}
                                  </div>
                                  <div className="text-[10.5px] text-stone-500 truncate mt-0.5">
                                    {subCount > 0 ? `${subCount} cut styles` : 'Freshly stocked'}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

    </header>

      {/* Modern Full-Height Slide-In Mobile Menu Drawer (rendered outside sticky header so fixed inset-0 spans full viewport) */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[1550] flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Drawer"
        >
          {/* Dark Backdrop */}
          <div
            className="fixed inset-0 bg-[#0d263a]/60 backdrop-blur-[2px] transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Left Slide-In Panel */}
          <aside className="relative z-10 w-[315px] max-w-[86vw] h-full bg-white shadow-2xl flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="px-4 py-3.5 border-b border-stone-200 flex items-center justify-between bg-white shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/');
                }}
                className="flex items-center"
              >
                <img
                  src="/assets/images/elite-logo.png"
                  alt="Elite Nonveg"
                  className="h-9 w-auto object-contain"
                />
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-9 h-9 rounded-full bg-stone-100 hover:bg-[#FFF1F1] text-stone-700 hover:text-[#D32323] inline-flex items-center justify-center transition-colors"
                aria-label="Close menu"
              >
                <i className="fa-solid fa-xmark text-base" />
              </button>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* User & Delivery Zone Card */}
              <div className="rounded-2xl bg-gradient-to-br from-[#0d263a] to-[#174260] text-white p-3.5 shadow-md space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate(user.isLoggedIn ? '/account' : '/login');
                  }}
                  className="w-full flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#D32323] text-white inline-flex items-center justify-center shrink-0">
                      <i className="fa-regular fa-user text-sm" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold truncate">
                        {user.isLoggedIn ? `Hi, ${user.name}` : 'Welcome to Elite Nonveg'}
                      </div>
                      <div className="text-[11px] text-stone-300 truncate">
                        {user.isLoggedIn ? user.phone || 'Manage profile & addresses' : 'Sign in with your fingerprint'}
                      </div>
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-right text-xs text-stone-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setActiveModal('location');
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-between gap-2 text-left transition-colors"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <i className={`fa-solid fa-location-dot text-xs shrink-0 ${canOrder ? 'text-emerald-400' : 'text-[#ff6b6b]'}`} />
                    <span className="text-xs font-bold text-white truncate">
                      {locationSubText}: {locationPrimaryText}
                    </span>
                  </span>
                  <span className="text-[10px] font-extrabold uppercase text-[#ffb703] shrink-0">Change</span>
                </button>
              </div>

              {/* Elite Loyalty Mobile Card inside Drawer */}
              <div className="rounded-2xl bg-[#0f2a3f] text-white p-3.5 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                      <i className="fa-solid fa-crown text-[9px]" />
                      <span>Elite Loyalty</span>
                    </div>
                    <div className="text-base font-black leading-tight mt-0.5">₹{wallet.balance} Balance</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setActiveModal('wallet');
                    }}
                    className="h-8 px-3 rounded-full bg-[#D32323] text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
                  >
                    <i className="fa-solid fa-plus text-[10px]" />
                    <span>Add</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/wallet');
                    }}
                    className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-left text-[11px] font-bold flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-wallet text-amber-300 text-xs" />
                    <span>Wallet &amp; Rewards</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/offers');
                    }}
                    className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-left text-[11px] font-bold flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-tags text-[#ff6b6b] text-xs" />
                    <span>Offers (20%)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/membership');
                    }}
                    className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-left text-[11px] font-bold flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-crown text-amber-300 text-xs" />
                    <span>Prime VIP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setActiveModal('wallet');
                    }}
                    className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-left text-[11px] font-bold flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-gift text-emerald-300 text-xs" />
                    <span>Refer ₹100</span>
                  </button>
                </div>
              </div>

              {/* 3-Card Quick Actions */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/wallet');
                  }}
                  className="flex flex-col items-center justify-center gap-1 p-2.5 rounded-2xl bg-[#FFF1F1]/70 border border-[#D32323]/15 text-[#0d263a] hover:border-[#D32323]/40 transition-colors"
                >
                  <i className="fa-solid fa-wallet text-[#D32323] text-sm" />
                  <span className="text-[11px] font-extrabold">₹{wallet.balance}</span>
                  <span className="text-[9.5px] font-semibold text-stone-500">Wallet</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/orders');
                  }}
                  className="flex flex-col items-center justify-center gap-1 p-2.5 rounded-2xl bg-stone-50 border border-stone-200/80 text-[#0d263a] hover:border-[#D32323]/40 transition-colors"
                >
                  <i className="fa-solid fa-truck-fast text-[#D32323] text-sm" />
                  <span className="text-[11px] font-extrabold">Orders</span>
                  <span className="text-[9.5px] font-semibold text-stone-500">Track Live</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/offers');
                  }}
                  className="flex flex-col items-center justify-center gap-1 p-2.5 rounded-2xl bg-stone-50 border border-stone-200/80 text-[#0d263a] hover:border-[#D32323]/40 transition-colors"
                >
                  <i className="fa-solid fa-tags text-[#D32323] text-sm" />
                  <span className="text-[11px] font-extrabold">Offers</span>
                  <span className="text-[9.5px] font-semibold text-stone-500">20% OFF</span>
                </button>
              </div>

              {/* Shop Fresh Categories */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
                    Shop by Category
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/shop');
                    }}
                    className="text-[11px] font-extrabold text-[#D32323]"
                  >
                    View All ›
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {mobileShopLeaves.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => goCat(c.id)}
                      className="px-3 py-2.5 rounded-xl bg-stone-50 hover:bg-[#FFF1F1] border border-stone-200/70 hover:border-[#D32323]/30 text-left text-xs font-bold text-[#0d263a] hover:text-[#D32323] inline-flex items-center gap-2 transition-colors"
                    >
                      <span className="w-7 h-7 rounded-lg bg-white border border-stone-200/80 text-[#D32323] inline-flex items-center justify-center shrink-0">
                        <i className={`fa-solid ${c.icon} text-xs`} />
                      </span>
                      <span className="truncate">{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Structured Menu & Support List */}
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400 mb-2">
                  Explore &amp; Support
                </div>
                <div className="rounded-2xl border border-stone-200/80 divide-y divide-stone-100 overflow-hidden bg-white">
                  {(cms.menus?.SITE_MOBILE?.links || []).map((lnk) => (
                    <button
                      key={lnk.url}
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigate(lnk.url);
                      }}
                      className="w-full px-3.5 py-2.5 hover:bg-rose-50/70 flex items-center justify-between gap-2 text-left transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5 text-xs font-bold text-[#0d263a]">
                        <i className={`fa-solid ${lnk.icon || 'fa-link'} text-xs w-4 text-center text-[#D32323]`} />
                        <span>{lnk.label}</span>
                        {lnk.badge && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black">
                            {lnk.badge}
                          </span>
                        )}
                      </span>
                      <i className="fa-solid fa-chevron-right text-[10px] text-stone-400" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sticky Drawer Footer: 1-Tap Install + Call/WhatsApp */}
            <div className="p-3.5 border-t border-stone-200 bg-stone-50 space-y-2 shrink-0">
              {!isInstalled && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleInstallPwa();
                  }}
                  className="w-full h-10 rounded-xl bg-[#D32323] hover:bg-[#A91818] text-white font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <i className="fa-solid fa-download" />
                  <span>Install Elite Nonveg App</span>
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`tel:${site.phone.replace(/\s+/g, '')}`}
                  className="h-9 rounded-xl bg-white border border-stone-200 text-[#0d263a] font-bold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <i className="fa-solid fa-phone text-[#D32323] text-[11px]" />
                  <span>Call Us</span>
                </a>
                <a
                  href={`https://wa.me/${site.whatsapp.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <i className="fa-brands fa-whatsapp text-sm" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Elite Loyalty Bottom Sheet (1-Tap Access from Mobile Header) */}
      {mobileLoyaltyOpen && (
        <div
          className="md:hidden fixed inset-0 z-[1560] flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Elite Loyalty"
        >
          <div
            className="fixed inset-0 bg-[#0f2a3f]/60 backdrop-blur-[2px]"
            onClick={() => setMobileLoyaltyOpen(false)}
          />
          <div className="relative z-10 w-full rounded-t-3xl bg-white shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom,12px)]">
            <div className="px-5 py-4 bg-[#0f2a3f] text-white flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <i className="fa-solid fa-crown text-[10px]" />
                  <span>Elite Loyalty Hub</span>
                </div>
                <div className="text-xl font-black leading-tight mt-0.5">₹{wallet.balance}</div>
                <div className="text-[11px] text-slate-300">Redeemable at checkout on fresh cuts</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileLoyaltyOpen(false);
                    setActiveModal('wallet');
                  }}
                  className="h-9 px-3.5 rounded-full bg-[#D32323] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <i className="fa-solid fa-plus text-[10px]" />
                  <span>Add</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileLoyaltyOpen(false)}
                  aria-label="Close Elite Loyalty"
                  className="w-9 h-9 rounded-full bg-white/15 text-white inline-flex items-center justify-center"
                >
                  <i className="fa-solid fa-xmark text-sm" />
                </button>
              </div>
            </div>

            <div className="p-3.5 space-y-2">
              {[
                {
                  title: 'Wallet & Rewards',
                  sub: 'Cashback balance & reward ledger',
                  icon: 'fa-wallet',
                  badge: `₹${wallet.balance}`,
                  onClick: () => navigate('/wallet'),
                },
                {
                  title: 'Add Money to Wallet',
                  sub: 'Quick +₹250 / +₹500 instant top-up',
                  icon: 'fa-circle-plus',
                  badge: '+ Add',
                  onClick: () => setActiveModal('wallet'),
                },
                {
                  title: 'Offers & Coupons',
                  sub: 'Exclusive deals & promo codes',
                  icon: 'fa-tags',
                  badge: '20% OFF',
                  onClick: () => navigate('/offers'),
                },
                {
                  title: 'Elite Prime Membership',
                  sub: 'Free express delivery & VIP perks',
                  icon: 'fa-crown',
                  badge: 'VIP',
                  onClick: () => navigate('/membership'),
                },
                {
                  title: 'Refer & Earn ₹100',
                  sub: `Share code ${user.referralCode || 'ELITE-HYD50'}`,
                  icon: 'fa-gift',
                  badge: '₹100',
                  onClick: () => setActiveModal('wallet'),
                },
              ].map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => {
                    setMobileLoyaltyOpen(false);
                    item.onClick();
                  }}
                  className="w-full px-3.5 py-3 rounded-2xl bg-[#F8F9FB] hover:bg-[#FFF1F1] border border-stone-200/80 flex items-center justify-between gap-3 text-left transition"
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-white border border-stone-200/80 text-[#D32323] inline-flex items-center justify-center shrink-0">
                      <i className={`fa-solid ${item.icon} text-sm`} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold text-[#0f2a3f] truncate">{item.title}</span>
                      <span className="block text-[11px] text-stone-500 truncate">{item.sub}</span>
                    </span>
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#0f2a3f] text-white text-[10px] font-black shrink-0">
                    {item.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function MobileBottomNav() {
  const { currentPath, navigate, cart, setCartDrawerOpen } = useStore();
  const totalQty = cart.reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + (Number(i.price) || 0) * (Number(i.qty) || 1), 0);

  const isHome = currentPath === '/';
  const isShop = currentPath.startsWith('/shop') || currentPath.includes('category=');
  const isCart = currentPath === '/cart' || currentPath === '/checkout';
  const isOrders = currentPath === '/orders' || currentPath === '/track';
  const isAccount = currentPath === '/account' || currentPath === '/wallet' || currentPath === '/login';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-[1350] bg-white/95 backdrop-blur-md border-t border-stone-200/90 shadow-[0_-6px_24px_rgba(20,21,24,0.09)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid grid-cols-5 items-center h-16 px-1">
        <button
          type="button"
          onClick={() => navigate('/')}
          className={`flex flex-col items-center justify-center gap-1 py-1 transition-colors ${
            isHome ? 'text-[#D32323]' : 'text-stone-500 hover:text-[#0d263a]'
          }`}
        >
          <i className="fa-solid fa-house text-[17px]" />
          <span className={`text-[10px] ${isHome ? 'font-extrabold' : 'font-semibold'}`}>Home</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/shop')}
          className={`flex flex-col items-center justify-center gap-1 py-1 transition-colors ${
            isShop ? 'text-[#D32323]' : 'text-stone-500 hover:text-[#0d263a]'
          }`}
        >
          <i className="fa-solid fa-layer-group text-[17px]" />
          <span className={`text-[10px] ${isShop ? 'font-extrabold' : 'font-semibold'}`}>Categories</span>
        </button>

        {/* Elevated Center Cart Button */}
        <div className="flex flex-col items-center justify-center -mt-5">
          <div className="relative inline-flex items-center justify-center overflow-visible">
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={`Open Cart (${totalQty} items)`}
              className={`w-13 h-13 rounded-full inline-flex items-center justify-center shadow-[0_8px_20px_rgba(211,35,35,0.38)] border-4 border-white transition-transform active:scale-95 ${
                isCart ? 'bg-[#0d263a] text-white' : 'bg-[#D32323] text-white'
              }`}
            >
              <i className="fa-solid fa-bag-shopping text-lg" />
            </button>
            <span className="pointer-events-none absolute -top-1.5 -right-1.5 z-20 min-w-[22px] h-[22px] px-1 rounded-full bg-[#ffb703] text-[#0d263a] text-[11px] font-black leading-none tabular-nums inline-flex items-center justify-center border-2 border-white shadow-sm">
              {totalQty > 99 ? '99+' : totalQty}
            </span>
          </div>
          <span className={`text-[10px] mt-0.5 ${isCart ? 'font-extrabold text-[#D32323]' : 'font-bold text-stone-700'}`}>
            Cart
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate('/orders')}
          className={`flex flex-col items-center justify-center gap-1 py-1 transition-colors ${
            isOrders ? 'text-[#D32323]' : 'text-stone-500 hover:text-[#0d263a]'
          }`}
        >
          <i className="fa-solid fa-truck-fast text-[17px]" />
          <span className={`text-[10px] ${isOrders ? 'font-extrabold' : 'font-semibold'}`}>Orders</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/account')}
          className={`flex flex-col items-center justify-center gap-1 py-1 transition-colors ${
            isAccount ? 'text-[#D32323]' : 'text-stone-500 hover:text-[#0d263a]'
          }`}
        >
          <i className="fa-regular fa-user text-[17px]" />
          <span className={`text-[10px] ${isAccount ? 'font-extrabold' : 'font-semibold'}`}>Account</span>
        </button>
      </div>
    </nav>
  );
}

export function PageBanner({ cmsKey, title, subtitle, crumbs = [], image, images = [], imageAlt }) {
  const { navigate, getCmsSection } = useStore();
  const cmsBanner = cmsKey ? getCmsSection(cmsKey, { title, subtitle, imageUrl: image }) : null;
  const resolvedTitle = (cmsBanner?.title || title || '').trim();
  const resolvedSub = cmsBanner?.subtitle || subtitle || '';
  const resolvedBadge = cmsBanner?.badge || '';
  const resolvedImg = cmsBanner?.imageUrl || image;
  const bannerImages = Array.isArray(images) && images.length > 0 ? images : resolvedImg ? [resolvedImg] : [];

  return (
    <div className="relative overflow-hidden bg-elite-navy-gradient text-white py-12 px-4 sm:px-8 border-b-4 border-elite-red">
      {bannerImages.length > 0 && (
        <>
          {bannerImages.length > 1 ? (
            <div
              className="absolute inset-0 w-full h-full grid grid-cols-4 sm:grid-cols-5 gap-0.5"
              aria-hidden="true"
            >
              {bannerImages.slice(0, 5).map((src, idx) => (
                <img
                  key={`${src}-${idx}`}
                  src={src}
                  alt=""
                  className="w-full h-full object-cover object-center"
                />
              ))}
            </div>
          ) : (
            <img
              src={bannerImages[0]}
              alt={imageAlt || resolvedTitle}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          )}
          <div className="absolute inset-0 bg-[#0d263a]/30" aria-hidden="true" />
        </>
      )}
      <div className="relative z-10 max-w-7xl mx-auto text-center flex flex-col items-center">
        {resolvedBadge && (
          <span className="inline-block px-3 py-1 mb-2 rounded-full bg-white/15 border border-white/25 text-[10px] font-extrabold uppercase tracking-widest text-[#ffb703]">
            {resolvedBadge}
          </span>
        )}
        <h1 className="text-3xl sm:text-4xl font-black italic tracking-tight drop-shadow">{resolvedTitle}</h1>
        {resolvedSub && <p className="text-xs sm:text-sm text-stone-200 max-w-2xl mt-2">{resolvedSub}</p>}
        <nav
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-lg bg-elite-red text-white text-xs font-bold mt-3 shadow"
          aria-label="Breadcrumb"
        >
          <button type="button" onClick={() => navigate('/')} className="hover:underline underline-offset-4">
            Home
          </button>
          {crumbs.map((c, idx) => (
            <React.Fragment key={c.label}>
              <span className="opacity-75">›</span>
              {c.path && idx < crumbs.length - 1 ? (
                <button type="button" onClick={() => navigate(c.path)} className="hover:underline underline-offset-4">
                  {c.label}
                </button>
              ) : (
                <span>{c.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      </div>
    </div>
  );
}

export function SiteFooter() {
  const { navigate, notifyToast, cms, site } = useStore();
  const [email, setEmail] = useState('');
  const menus = ['SITE_FOOTER_LINKS', 'SITE_FOOTER_SERVICES', 'SITE_FOOTER_HELP'].map((id) => cms.menus?.[id]).filter((menu) => menu?.links.length);
  const socials = [
    ['Facebook', site.facebook, 'fa-facebook-f'],
    ['Instagram', site.instagram, 'fa-instagram'],
    ['X', site.x, 'fa-x-twitter'],
    ['YouTube', site.youtube, 'fa-youtube'],
  ].filter(([, url]) => url);

  const handleSubscribe = (e) => {
    e.preventDefault();
    const address = email.trim();
    if (!address) return;
    fetch('/api/v1/cms/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: address }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Not saved');
        notifyToast(`Thank you! ${address} gets our offers now.`);
        setEmail('');
      })
      .catch(() => notifyToast('Could not subscribe you. Please try again.'));
  };

  return (
    <footer className="footer-wrapper mt-12" id="contact">
      <div className="footer-main">
        {/* Top Row: Brand & Newsletter (Matches Reference Footer Exactly) */}
        <div className="footer-top-row">
          <div className="footer-brand-col">
            <button type="button" onClick={() => navigate('/')} className="footer-logo text-left">
              <img src="/assets/images/elite-logo.png" alt="Elite Non-Veg" className="footer-logo-image" />
            </button>
            <p className="footer-brand-p">
              {site.footerAbout}
            </p>
          </div>

          <div className="footer-newsletter-col">
            <h4 className="newsletter-title">{site.newsletterHeading || 'Subscribe To Our Newsletter'}</h4>
            <form className="newsletter-form" onSubmit={handleSubscribe}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                aria-label="Email address"
                autoComplete="email"
                required
                className="newsletter-input"
              />
              <button type="submit" className="newsletter-btn uiverse-btn uiverse-btn-white px-5 shrink-0">SUBSCRIBE</button>
            </form>
          </div>
        </div>

        <div className="footer-separator" />

        {/* Bottom Columns: Links */}
        <div className="footer-links-row">
          <div className="footer-link-block" id="footer-contact">
            <h5 className="links-heading">Contact Info</h5>
            <address className="footer-contact">
              <ul className="links-list footer-contact-list">
                {site.address && (
                  <li>
                    <i className="fa-solid fa-location-dot" aria-hidden="true" />
                    <span>{site.address}</span>
                  </li>
                )}
                {(site.phone || site.whatsapp) && (
                  <li>
                    <i className="fa-solid fa-phone" aria-hidden="true" />
                    <div>
                      {[...new Set([site.phone, site.whatsapp])].filter(Boolean).map((number) => (
                        <a key={number} href={`tel:${number.replace(/\s+/g, '')}`} className="block">
                          {number}
                        </a>
                      ))}
                    </div>
                  </li>
                )}
                {(site.email || site.ordersEmail) && (
                  <li>
                    <i className="fa-solid fa-envelope" aria-hidden="true" />
                    <div>
                      {[...new Set([site.email, site.ordersEmail])].filter(Boolean).map((address) => (
                        <a key={address} href={`mailto:${address}`} className="block">
                          {address}
                        </a>
                      ))}
                    </div>
                  </li>
                )}
              </ul>
            </address>
          </div>

          {menus.map((menu) => (
            <div key={menu.title} className="footer-link-block">
              <h5 className="links-heading">{menu.title}</h5>
              <ul className="links-list">
                {menu.links.map((link) => (
                  <li key={link.label}>
                    <SiteLink to={link.url}>
                      <i className={`fa-solid ${link.icon || 'fa-link'}`} aria-hidden="true" />
                      {link.label}
                    </SiteLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Copyright Bar */}
        <div className="footer-bottom-bar">
          <span>{site.copyright || `© ${new Date().getFullYear()} ${site.name}`}</span>
          <div className="footer-socials">
            {socials.map(([name, url, icon]) => (
              <a key={name} href={url} target="_blank" rel="noopener noreferrer" title={name} aria-label={name}>
                <i className={`fa-brands ${icon}`} aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
