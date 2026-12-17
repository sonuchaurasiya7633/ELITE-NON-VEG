'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { initFirebaseClient, registerPushSubscription, trackFirebaseEvent } from '../../lib/firebase';
import {
  customerFetch,
  endSession,
  restoreSession,
  signInWithFingerprint,
  signUpWithFingerprint,
} from '../utils/customerAuth';

const CUSTOMER_STATUS_MAP = {
  NEW: 'New',
  ACCEPTED: 'Confirmed',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Cutting/Preparing',
  PACKING: 'Packed',
  READY_FOR_DISPATCH: 'Packed',
  RIDER_ASSIGNED: 'Rider Assigned',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  ON_HOLD: 'On Hold',
  DELIVERY_FAILED: 'Delivery Attempted',
  CANCELLED: 'Cancelled',
};

function playCustomerAlertChime() {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // ignore autoplay restriction
  }
}
import {
  DEFAULT_SERVICE_HOLDS,
  MEMBERSHIP_PLANS,
  PRODUCT_ENRICHMENTS,
  computeDiscount as computeCouponDiscount,
  refreshCartLine,
} from '../data/storefrontData.js';
import { lookupHyderabadPincode, matchHyderabadByCoords } from '../data/hyderabadPincodes.js';

const STORAGE_KEYS = {
  cart: 'elite_cart',
  coupon: 'elite_coupon',
  user: 'elite_user_profile',
  addresses: 'elite_saved_addresses',
  orders: 'elite_customer_orders',
  wishlist: 'elite_wishlist',
  recent: 'elite_recently_viewed',
  consents: 'elite_consent_preferences',
  zone: 'elite_active_zone',
  locationStatus: 'elite_location_status',
  enteredPincode: 'elite_entered_pincode',
  holds: 'elite_service_holds',
  notify: 'elite_notify_requests',
  reviews: 'elite_product_reviews',
  events: 'elite_analytics_events',
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in restricted mode
  }
}

/** Shown until the delivery zones have loaded. */
const EMPTY_ZONE = { id: '', name: 'Hyderabad', pincodes: [], deliveryFee: 0, freeAbove: 0, minOrder: 0 };

/** Adds the delivery time and area texts of the PIN directory to a delivery zone from the admin panel. */
function describeZone(zone) {
  const info = zone.pincodes.map(lookupHyderabadPincode).find(Boolean);
  const tier = info?.tier || 'Extended Zone';
  return {
    ...zone,
    tier,
    eta: info?.eta || '45-60 mins',
    cutoffSameDay: info?.cutoffSameDay || '08:00 PM',
    cutoffPrebook: info?.cutoffPrebook || '10:00 PM',
    capacity: tier === 'Primary Zone' ? 'Open • High Availability' : 'Scheduled Slots Recommended',
  };
}

const zoneForPincode = (zone, pincode) => ({
  ...zone,
  activeLocality: lookupHyderabadPincode(pincode)?.locality || zone.name,
  activePincode: pincode,
});

const DEFAULT_CONSENTS = {
  decided: false,
  essential: true,
  analytics: true,
  retargeting: false,
  whatsapp: true,
  sms: true,
  email: true,
  push: false,
  updatedAt: null,
};

const DEFAULT_USER = {
  id: null,
  isLoggedIn: false,
  name: 'Guest Customer',
  phone: '',
  email: '',
  birthday: '',
  membershipId: null,
  referralCode: 'ELITE-HYD50',
  referredCount: 2,
};

// Wallet credit must come from the server, and guests have no server account yet, so the
// balance is always zero here. A balance stored in the browser could be edited by anyone.
const GUEST_WALLET = { balance: 0, transactions: [] };

// Older versions of the website put a made-up customer's addresses and order into every browser.
const isDemoAddress = (address) => address.phone === '9849012345' && address.name === 'Aarav Reddy';
const isDemoOrder = (order) => order.id === 'ELT-94821';

/** An order from the customer's account, in the form the website keeps its orders in. */
function toLocalOrder(order, ownerId) {
  const isCod = order.paymentMethod === 'COD';
  const rupees = (paise) => (paise || 0) / 100;
  return {
    id: order.orderNumber,
    ownerId,
    accessToken: order.orderToken,
    createdAt: order.createdAt,
    source: 'Website',
    status: CUSTOMER_STATUS_MAP[order.status] || order.status,
    holdReason: order.status === 'ON_HOLD' ? order.internalNotes || null : null,
    paymentStatus: isCod ? 'Cash on Delivery' : order.paymentStatus === 'PAID' ? 'Paid Online (Razorpay)' : order.paymentStatus,
    paymentMethod: isCod ? 'cod' : 'online',
    slotLabel: order.isFishPrebook ? null : order.deliverySlotLabel,
    seafoodSlotLabel: order.isFishPrebook ? order.deliverySlotLabel : null,
    address: order.address?.line1 || '',
    customerNote: order.customerNotes || '',
    deliveryOtp: order.deliveryOtp,
    rider: null,
    coldChainTemp: '0–4°C Chilled',
    items: order.items.map((item) => ({
      id: item.productId,
      name: item.productName,
      weight: item.weightLabel,
      cut: item.cuttingStyleName,
      qty: item.quantity,
      price: rupees(item.unitPricePaise),
    })),
    subtotal: rupees(order.subtotalPaise),
    discount: rupees(order.discountPaise),
    coupon: order.couponCode || null,
    walletUsed: 0,
    deliveryFee: rupees(order.deliveryFeePaise),
    tax: 0,
    total: rupees(order.totalPaise),
  };
}

/** Business details until the website has loaded the ones from the admin panel. */
const SITE_FALLBACK = {
  name: 'Elite Nonveg',
  phone: '+91 947 004 0004',
  whatsapp: '+91 88865 22260',
  email: 'support@elitenonveg.com',
  ordersEmail: '',
  address: 'Plot No 12, Road No 36, Jubilee Hills, Hyderabad, Telangana 500033',
  hours: '',
  footerAbout: '',
  newsletterHeading: 'Subscribe To Our Newsletter',
  copyright: '',
};

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [catalog, setCatalog] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [zones, setZones] = useState([]);
  const [catalogStatus, setCatalogStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [cart, setCart] = useState(() => readStorage(STORAGE_KEYS.cart, []));
  const [appliedCoupon, setAppliedCoupon] = useState(() => readStorage(STORAGE_KEYS.coupon, null));
  // Who is signed in comes from the server, never from this browser's storage.
  const [user, setUser] = useState(DEFAULT_USER);
  const [authStatus, setAuthStatus] = useState('checking'); // 'checking' | 'guest' | 'member'
  const [addresses, setAddresses] = useState(() => readStorage(STORAGE_KEYS.addresses, []).filter((a) => !isDemoAddress(a)));
  const [orders, setOrders] = useState(() => readStorage(STORAGE_KEYS.orders, []).filter((o) => !isDemoOrder(o)));
  const [wishlist, setWishlist] = useState(() => readStorage(STORAGE_KEYS.wishlist, ['p1', 'p3']));
  const [recentlyViewed, setRecentlyViewed] = useState(() => readStorage(STORAGE_KEYS.recent, ['p1', 'p2', 'p4']));
  const wallet = GUEST_WALLET;
  const [consents, setConsents] = useState(() => readStorage(STORAGE_KEYS.consents, DEFAULT_CONSENTS));
  const [activeZone, setActiveZone] = useState(() => readStorage(STORAGE_KEYS.zone, EMPTY_ZONE));
  const [locationStatus, setLocationStatus] = useState(() => readStorage(STORAGE_KEYS.locationStatus, 'unset')); // 'unset' | 'serviceable' | 'out_of_area' | 'browse_only'
  const [enteredPincode, setEnteredPincode] = useState(() => readStorage(STORAGE_KEYS.enteredPincode, ''));
  const [serviceHolds, setServiceHolds] = useState(() => readStorage(STORAGE_KEYS.holds, DEFAULT_SERVICE_HOLDS));
  const [notifyRequests, setNotifyRequests] = useState(() => readStorage(STORAGE_KEYS.notify, []));
  const [cms, setCms] = useState({
    loaded: false,
    sections: [],
    allSections: [],
    pages: [],
    pagesBySlug: {},
    sectionsByPage: {},
    sectionsByKey: {},
    banners: [],
    menus: {},
    faqs: [],
    testimonials: [],
    settings: {},
    categories: [],
    site: SITE_FALLBACK,
  });

  const loadCmsBootstrap = useCallback(() => {
    fetch('/api/v1/cms/bootstrap', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json?.success || !json.data) return;
        setCms({ ...json.data, loaded: true });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadCmsBootstrap();
    const onMsg = (e) => {
      if (e?.data?.type === 'ELITE_CMS_REFRESH') loadCmsBootstrap();
    };
    const onStorage = (e) => {
      if (e.key === 'elite_cms_updated_at') loadCmsBootstrap();
    };
    window.addEventListener('message', onMsg);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('message', onMsg);
      window.removeEventListener('storage', onStorage);
    };
  }, [loadCmsBootstrap]);

  const getCmsSection = useCallback(
    (key, fallback = {}) => {
      const sec = cms.sectionsByKey?.[key];
      if (!sec) return { ...fallback, isVisible: true, config: fallback.config || {}, fields: fallback.fields || {}, items: fallback.items || [] };
      const cfg = sec.config || {};
      return {
        ...fallback,
        ...sec,
        isVisible: sec.isVisible !== false,
        title: sec.title || fallback.title || '',
        subtitle: sec.subtitle !== undefined && sec.subtitle !== '' ? sec.subtitle : fallback.subtitle || '',
        ctaLabel: sec.ctaLabel || fallback.ctaLabel || '',
        ctaUrl: sec.ctaUrl || fallback.ctaUrl || '/shop',
        badge: cfg.badge || fallback.badge || '',
        description: cfg.description || fallback.description || '',
        secondaryCtaLabel: cfg.secondaryCtaLabel || fallback.secondaryCtaLabel || '',
        secondaryCtaUrl: cfg.secondaryCtaUrl || fallback.secondaryCtaUrl || '',
        imageUrl: cfg.imageUrl || fallback.imageUrl || '',
        mobileImageUrl: cfg.mobileImageUrl || fallback.mobileImageUrl || '',
        textColor: cfg.textColor || fallback.textColor || '',
        items: Array.isArray(cfg.items) && cfg.items.length > 0 ? cfg.items : fallback.items || [],
        fields: { ...(fallback.fields || {}), ...(cfg.fields || {}) },
        config: cfg,
      };
    },
    [cms.sectionsByKey]
  );

  const getCmsPage = useCallback(
    (slug) => cms.pagesBySlug?.[String(slug || 'home').toLowerCase()] || null,
    [cms.pagesBySlug]
  );

  const getCustomSections = useCallback(
    (pageSlug) => {
      const list = cms.sectionsByPage?.[String(pageSlug || 'home').toLowerCase()] || [];
      return list.filter((s) => s.isVisible !== false && s.isCustom);
    },
    [cms.sectionsByPage]
  );

  // SPA Router path
  const [currentPath, setCurrentPath] = useState(() => (window.location.pathname || '/') + (window.location.search || ''));

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath((window.location.pathname || '/') + (window.location.search || ''));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback(
    (path) => {
      if (/^(https?:|tel:|mailto:)/i.test(path)) {
        window.open(path, /^https?:/i.test(path) ? '_blank' : '_self', 'noopener');
        return;
      }
      // Products open under their name, so every product has one address.
      const productId = path.match(/^\/product\/([^/?#]+)$/)?.[1];
      const product = productId && window.ELITE_PRODUCTS?.find((p) => p.id === decodeURIComponent(productId));
      const target = product ? `/product/${product.slug}` : path.startsWith('/') ? path : `/${path}`;
      if (window.location.pathname !== target) {
        window.history.pushState({}, '', target);
      }
      setCurrentPath(target);
      setActiveModal(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  // Active modals & drawers
  const [activeModal, setActiveModal] = useState(null); // 'account' | 'wallet' | 'checkout' | 'product' | 'tracking' | 'visualSearch' | 'voiceSearch' | 'faq' | 'privacy' | 'terms' | null
  const [accountTab, setAccountTab] = useState('profile');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [customerPushEnabled, setCustomerPushEnabled] = useState(false);
  const [realtimeLive, setRealtimeLive] = useState(false);

  // Products, prices, stock, coupons and delivery zones, as saved in the admin panel
  const lastCatalog = useRef({ text: '', loadedAt: 0 });
  const reloadCatalog = useCallback(async () => {
    try {
      const response = await fetch('/api/v1/storefront/catalog', { cache: 'no-cache' });
      const text = response.ok ? await response.text() : '';
      const data = text ? JSON.parse(text).data : null;
      if (!data?.products?.length) throw new Error('Catalog is not available');
      const isSame = lastCatalog.current.text === text;
      lastCatalog.current = { text, loadedAt: Date.now() };
      if (!isSame) {
        const products = data.products.map((item) => ({ ...item, ...(PRODUCT_ENRICHMENTS[item.id] || {}) }));
        window.ELITE_PRODUCTS = products;
        setCatalog(products);
        setCoupons(data.coupons);
        setZones(data.zones.filter((zone) => zone.pincodes.length > 0).map(describeZone));
        window.dispatchEvent(new Event('elite-catalog'));
      }
      setCatalogStatus('ready');
    } catch {
      // Keep the last good catalog; the server checks every price again at checkout.
      setCatalogStatus((status) => (status === 'ready' ? status : 'error'));
    }
  }, []);

  useEffect(() => {
    reloadCatalog();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastCatalog.current.loadedAt > 15000) reloadCatalog();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reloadCatalog]);

  // ---- Fingerprint login
  const clearCustomerData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.user);
    setAddresses([]);
    setOrders((prev) => prev.filter((order) => !order.ownerId));
    setSelectedOrderId(null);
  }, []);

  const showGuest = useCallback(() => {
    setUser(DEFAULT_USER);
    setAuthStatus('guest');
  }, []);

  const showCustomer = useCallback(
    (session) => {
      const { id } = session.user;
      const saved = readStorage(STORAGE_KEYS.user, {});
      const isSamePerson = saved.id === id;
      if (saved.id && !isSamePerson) clearCustomerData();
      const next = {
        ...DEFAULT_USER,
        ...session.user,
        // Email and birthday are only kept in this browser.
        email: session.user.email || (isSamePerson && saved.email) || '',
        birthday: (isSamePerson && saved.birthday) || '',
        isLoggedIn: true,
      };
      setUser(next);
      setAuthStatus('member');

      customerFetch('/orders/my')
        .then((response) => (response.ok ? response.json() : null))
        .then((json) => {
          if (!json?.data) return;
          const mine = json.data
            .filter((order) => order.status !== 'PAYMENT_PENDING')
            .map((order) => toLocalOrder(order, id));
          setOrders((prev) => {
            const known = new Map(prev.map((order) => [order.id, order]));
            const ids = new Set(mine.map((order) => order.id));
            return [...mine.map((order) => ({ ...order, rider: known.get(order.id)?.rider || null })), ...prev.filter((o) => !ids.has(o.id))];
          });
        })
        .catch(() => {}); // The orders already saved in this browser stay visible
      return next;
    },
    [clearCustomerData]
  );

  useEffect(() => {
    restoreSession()
      .then((session) => (session ? showCustomer(session) : showGuest()))
      .catch(showGuest);
  }, [showCustomer, showGuest]);

  const signUp = useCallback(async (details) => showCustomer(await signUpWithFingerprint(details)), [showCustomer]);
  const signIn = useCallback(async () => showCustomer(await signInWithFingerprint()), [showCustomer]);
  const signOut = useCallback(async () => {
    await endSession();
    clearCustomerData();
    showGuest();
  }, [clearCustomerData, showGuest]);

  const saveProfile = useCallback(
    async ({ name, phone }) => {
      let response;
      try {
        response = await customerFetch('/auth/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, contactPhone: phone }),
        });
      } catch (err) {
        if (err.name === 'LoginRequiredError') showGuest();
        throw err;
      }
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.errors?.[0]?.message || json?.message || 'Could not save your profile.');
      setUser((prev) => ({ ...prev, name, phone: json.data.phone || json.data.contactPhone }));
    },
    [showGuest]
  );

  // Persist changes
  useEffect(() => writeStorage(STORAGE_KEYS.cart, cart), [cart]);
  useEffect(() => writeStorage(STORAGE_KEYS.coupon, appliedCoupon), [appliedCoupon]);
  useEffect(() => {
    if (user.isLoggedIn) writeStorage(STORAGE_KEYS.user, user);
  }, [user]);
  useEffect(() => writeStorage(STORAGE_KEYS.addresses, addresses), [addresses]);
  useEffect(() => writeStorage(STORAGE_KEYS.orders, orders), [orders]);
  useEffect(() => writeStorage(STORAGE_KEYS.wishlist, wishlist), [wishlist]);
  useEffect(() => writeStorage(STORAGE_KEYS.recent, recentlyViewed), [recentlyViewed]);
  useEffect(() => writeStorage(STORAGE_KEYS.consents, consents), [consents]);
  useEffect(() => writeStorage(STORAGE_KEYS.zone, activeZone), [activeZone]);
  useEffect(() => writeStorage(STORAGE_KEYS.locationStatus, locationStatus), [locationStatus]);
  useEffect(() => writeStorage(STORAGE_KEYS.enteredPincode, enteredPincode), [enteredPincode]);
  useEffect(() => writeStorage(STORAGE_KEYS.holds, serviceHolds), [serviceHolds]);
  useEffect(() => writeStorage(STORAGE_KEYS.notify, notifyRequests), [notifyRequests]);

  // Consent-eligible behavioral event logger (PDF Sec 03) + Live Backend Telemetry
  const getVisitorId = useCallback(() => {
    try {
      let vid = window.localStorage.getItem('elite_visitor_id');
      if (!vid) {
        vid = `vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        window.localStorage.setItem('elite_visitor_id', vid);
      }
      return vid;
    } catch {
      return 'vis_guest';
    }
  }, []);

  const detectTrafficSource = useCallback(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const utm = urlParams.get('utm_source') || urlParams.get('src');
      if (utm) return utm;
      const ref = String(document.referrer || '').toLowerCase();
      if (ref.includes('google')) return 'Google Search';
      if (ref.includes('whatsapp') || ref.includes('wa.me')) return 'WhatsApp';
      if (ref.includes('instagram')) return 'Instagram';
      if (ref.includes('facebook')) return 'Facebook';
      return 'Direct';
    } catch {
      return 'Direct';
    }
  }, []);

  const trackEvent = useCallback(
    (eventName, payload = {}) => {
      if (!consents.analytics) return;
      const eventId = `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const existing = readStorage(STORAGE_KEYS.events, []);
      const next = [
        {
          id: eventId,
          event: eventName,
          timestamp: new Date().toISOString(),
          sessionType: user.isLoggedIn ? 'identified' : 'anonymous',
          retargetingAllowed: Boolean(consents.retargeting),
          payload,
        },
        ...existing,
      ].slice(0, 100);
      writeStorage(STORAGE_KEYS.events, next);
      trackFirebaseEvent(eventName, payload);

      try {
        const currentCart = readStorage(STORAGE_KEYS.cart, []);
        const cartCount = Array.isArray(currentCart)
          ? currentCart.reduce((s, it) => s + (Number(it.qty) || 1), 0)
          : 0;
        const cartValueRupees = Array.isArray(currentCart)
          ? currentCart.reduce((s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 1), 0)
          : 0;
        const firstCart = Array.isArray(currentCart) && currentCart[0] ? currentCart[0] : null;
        const cartSummary =
          cartCount === 0
            ? '—'
            : currentCart.length > 1
            ? `${firstCart?.name || 'Items'} + ${currentCart.length - 1} more`
            : `${firstCart?.name || 'Fresh Cut'}${firstCart?.weight ? ` (${firstCart.weight})` : ''}`;

        const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
        const deviceLabel = /iphone|ipad|ios/i.test(ua)
          ? 'Mobile Safari'
          : /android/i.test(ua)
          ? 'Android Mobile'
          : 'Desktop Browser';

        fetch('/api/v1/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visitorId: getVisitorId(),
            eventId,
            eventName,
            page: payload?.path || (window.location.pathname + window.location.search),
            cartCount,
            cartValueRupees,
            cartSummary,
            locality: activeZone?.activeLocality || activeZone?.name || 'Hyderabad',
            pincode: enteredPincode || activeZone?.activePincode || '',
            source: detectTrafficSource(),
            deviceLabel,
            customerName: user.isLoggedIn ? user.name : 'Guest',
            customerPhone: user.isLoggedIn ? user.phone : '',
            consentAnalytics: Boolean(consents.analytics),
            consentRetargeting: Boolean(consents.retargeting),
            category: payload?.category || '',
            productName: payload?.name || payload?.productName || '',
          }),
        }).catch(() => {});
      } catch {
        // ignore network errors
      }
    },
    [
      consents.analytics,
      consents.retargeting,
      user.isLoggedIn,
      user.name,
      user.phone,
      activeZone?.activeLocality,
      activeZone?.name,
      activeZone?.activePincode,
      enteredPincode,
      getVisitorId,
      detectTrafficSource,
    ]
  );

  useEffect(() => {
    trackEvent('page_view', { path: currentPath || (window.location.pathname + window.location.search) });
  }, [currentPath, trackEvent]);

  const canOrder = locationStatus === 'serviceable';

  const notifyToast = useCallback((msg) => {
    if (document.getElementById('toastContainer') && typeof window.showToast === 'function') {
      window.showToast(msg);
      return;
    }
    setToastMessage(msg);
    window.clearTimeout(window.__eliteToastTimer);
    window.__eliteToastTimer = window.setTimeout(() => setToastMessage(''), 3500);
  }, []);

  // "ORDER.token" pairs. The server only shares updates for orders whose token matches.
  const trackedOrderCsv = useMemo(
    () => (orders || []).filter((o) => o.id && o.accessToken).slice(0, 20).map((o) => `${o.id}.${o.accessToken}`).join(','),
    [orders]
  );

  const loadCustomerNotifications = useCallback(() => {
    const params = new URLSearchParams({ role: 'customer' });
    if (trackedOrderCsv) params.set('orders', trackedOrderCsv);
    const token = typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_customer_token') : null;
    fetch(`/api/v1/notifications/feed?${params.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data?.notifications)) {
          setNotifications(json.data.notifications);
          setUnreadNotifCount(Number(json.data.unreadCount || 0));
        }
      })
      .catch(() => {});
  }, [trackedOrderCsv]);

  useEffect(() => {
    loadCustomerNotifications();
    const params = new URLSearchParams({ role: 'customer' });
    if (trackedOrderCsv) params.set('orders', trackedOrderCsv);
    const token = typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_customer_token') : null;
    if (token) params.set('token', token);

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      registerPushSubscription(false, {
        orderNumbers: trackedOrderCsv ? trackedOrderCsv.split(',') : [],
      }).then((res) => {
        if (res?.token) setCustomerPushEnabled(true);
      });
    }

    initFirebaseClient(({ title, body }) => {
      playCustomerAlertChime();
      notifyToast(`${title}${body ? ` — ${body}` : ''}`);
      loadCustomerNotifications();
    });

    const es = new EventSource(`/api/v1/notifications/stream?${params.toString()}`);
    es.addEventListener('connected', () => setRealtimeLive(true));
    es.addEventListener('order:updated', (ev) => {
      try {
        const payload = JSON.parse(ev.data)?.payload;
        if (payload?.orderNumber && payload?.status) {
          const mapped = CUSTOMER_STATUS_MAP[String(payload.status).toUpperCase()] || payload.status;
          setOrders((prev) =>
            prev.map((o) => (o.id === payload.orderNumber ? { ...o, status: mapped } : o))
          );
          playCustomerAlertChime();
          notifyToast(`Order #${payload.orderNumber} is now ${mapped}`);
          loadCustomerNotifications();
        }
      } catch {
        // ignore
      }
    });
    // For the tracking page, see useOrderTracking
    ['order:updated', 'rider:location', 'tracking:changed'].forEach((type) =>
      es.addEventListener(type, (ev) => {
        const payload = JSON.parse(ev.data).payload;
        window.dispatchEvent(new CustomEvent('elite:order-live', { detail: { type, orderNumber: payload.orderNumber, payload } }));
      })
    );
    es.addEventListener('notification:new', (ev) => {
      try {
        const p = JSON.parse(ev.data)?.payload;
        if (p?.title) {
          if (p.sound !== false) playCustomerAlertChime();
          setNotifications((prev) => [p, ...prev.filter((x) => x._id !== p._id)].slice(0, 40));
          setUnreadNotifCount((c) => c + 1);
          notifyToast(`${p.title}${p.body ? ` — ${p.body}` : ''}`);
        }
      } catch {
        // ignore
      }
    });
    es.onerror = () => setRealtimeLive(false);

    return () => {
      es.close();
      setRealtimeLive(false);
    };
  }, [trackedOrderCsv, loadCustomerNotifications, notifyToast]);

  const markNotifRead = useCallback((id) => {
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, readAt: new Date().toISOString() } : n)));
    setUnreadNotifCount((c) => Math.max(0, c - 1));
    fetch(`/api/v1/notifications/${id}/read`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orders: trackedOrderCsv ? trackedOrderCsv.split(',') : [] }),
    }).catch(() => {});
  }, [trackedOrderCsv]);

  const markAllNotifsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
    setUnreadNotifCount(0);
    fetch('/api/v1/notifications/read-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'customer',
        orders: trackedOrderCsv ? trackedOrderCsv.split(',') : [],
      }),
    }).catch(() => {});
  }, [trackedOrderCsv]);

  const enableCustomerPush = useCallback(async () => {
    const res = await registerPushSubscription(true, {
      orderNumbers: trackedOrderCsv ? trackedOrderCsv.split(',') : [],
    });
    if (res.granted) {
      setCustomerPushEnabled(true);
      setConsents((prev) => ({ ...prev, push: true, decided: true, updatedAt: new Date().toISOString() }));
      notifyToast(res.token ? 'Live Order & Catch Push Alerts Activated!' : 'Push notifications enabled!');
    } else {
      notifyToast(res.reason || 'Push permission not granted');
    }
    return res;
  }, [trackedOrderCsv, notifyToast]);

  // Open Location Gate automatically for first-time visitors ('unset')
  useEffect(() => {
    if (locationStatus === 'unset') {
      setActiveModal('location');
    }
  }, [locationStatus]);

  // Sync header Location pill text, sub-label, & status badge with active PIN/area
  useEffect(() => {
    const btn = document.getElementById('headerLocationBtn');
    const locText = document.getElementById('headerLocText');
    const locSub = document.getElementById('headerLocSub');
    if (!btn) return;

    const areaName = activeZone.activeLocality || activeZone.name;
    const pin = enteredPincode || activeZone.activePincode || '';

    if (canOrder) {
      btn.title = `Delivering to ${areaName}${pin ? ` (${pin})` : ''}`;
      btn.classList.add('is-serviceable');
      if (locSub) locSub.textContent = 'Delivering to';
      if (locText) locText.textContent = pin ? `${areaName} (${pin})` : areaName;
    } else if (locationStatus === 'out_of_area') {
      btn.title = `Out of Delivery Area (${enteredPincode || 'Browse Only'})`;
      btn.classList.remove('is-serviceable');
      if (locSub) locSub.textContent = 'Browse Only';
      if (locText) locText.textContent = enteredPincode ? `Out of Area (${enteredPincode})` : 'Out of Area';
    } else if (locationStatus === 'browse_only') {
      btn.title = 'Browse-Only Mode — Click to enter Hyderabad PIN';
      btn.classList.remove('is-serviceable');
      if (locSub) locSub.textContent = 'Browse Only';
      if (locText) locText.textContent = 'Set Location';
    } else {
      btn.title = 'Enter Hyderabad Delivery PIN';
      btn.classList.remove('is-serviceable');
      if (locSub) locSub.textContent = 'Hyderabad PIN';
      if (locText) locText.textContent = 'Set Location';
    }
  }, [activeZone, canOrder, enteredPincode, locationStatus, currentPath]);

  // Sync legacy cart DOM whenever React cart updates
  const syncLegacyCart = useCallback((nextCart, nextCoupon) => {
    try {
      localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(nextCart));
      if (typeof window.syncCartFromReact === 'function') {
        window.syncCartFromReact(nextCart, nextCoupon);
      }
    } catch {
      // Ignore if legacy script not yet loaded
    }
  }, []);

  const addToCart = useCallback(
    (item) => {
      if (!canOrder) {
        notifyToast('Ordering is disabled in Browse-Only / Out-of-Area mode. Enter a Hyderabad PIN code to order.');
        setActiveModal('location');
        return false;
      }
      if (catalog.length === 0) {
        notifyToast('Prices are still loading. Please try again in a moment.');
        return false;
      }
      // "Order again" and saved items may hold an old price, so every line takes today's price.
      const line = refreshCartLine(item, catalog);
      if (!line) {
        notifyToast(`${item.name || 'This item'} is not available right now.`);
        return false;
      }
      const { cut, weight } = line;
      const qtyToAdd = Number(item.qty) || 1;
      const key = `${line.name}__${weight}__${cut || 'std'}`;

      setCart((prev) => {
        const idx = prev.findIndex((entry) => `${entry.name}__${entry.weight}__${entry.cut || 'std'}` === key);
        let next;
        if (idx >= 0) {
          next = prev.map((entry, i) => (i === idx ? { ...entry, qty: entry.qty + qtyToAdd } : entry));
        } else {
          next = [
            ...prev,
            {
              id: line.id,
              sku: line.sku,
              name: line.name,
              price: line.price,
              img: item.img || catalog.find((p) => p.id === line.id)?.img || '/assets/images/hero-chicken.png',
              category: line.category,
              weight,
              cut,
              cutSurcharge: line.cutSurcharge,
              fulfilmentType: line.fulfilmentType,
              qty: qtyToAdd,
            },
          ];
        }
        syncLegacyCart(next, appliedCoupon);
        return next;
      });
      trackEvent('add_to_cart', { name: line.name, category: line.category, price: line.price, cut, weight });
      notifyToast(`Added ${line.name}${cut ? ` (${cut})` : ''} to cart!`);
      setCartDrawerOpen(true);
      return true;
    },
    [appliedCoupon, canOrder, catalog, notifyToast, syncLegacyCart, trackEvent]
  );

  const toggleWishlist = useCallback(
    (productId) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [productId, ...prev];
        notifyToast(exists ? 'Removed from Wishlist' : 'Saved to Wishlist');
        return next;
      });
    },
    [notifyToast]
  );

  const openProductConfigurator = useCallback(
    (productOrId) => {
      const found =
        typeof productOrId === 'string'
          ? catalog.find((p) => p.id === productOrId)
          : productOrId;
      if (!found) return;
      setSelectedProduct(found);
      setActiveModal('product');
      setRecentlyViewed((prev) => [found.id, ...prev.filter((id) => id !== found.id)].slice(0, 8));
      trackEvent('view_item', { id: found.id, name: found.name, category: found.category, price: found.price });
    },
    [catalog, trackEvent]
  );

  const computeDiscount = useCallback(
    (subtotal, code) => computeCouponDiscount(subtotal, code, coupons),
    [coupons]
  );

  const applyCoupon = useCallback(
    (code) => {
      const upper = String(code || '').trim().toUpperCase();
      const found = coupons.find((c) => c.code === upper);
      if (!found) {
        const examples = coupons.slice(0, 4).map((c) => c.code).join(', ');
        notifyToast(`This coupon is not valid.${examples ? ` Try ${examples}.` : ''}`);
        return false;
      }
      const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * Number(item.qty || 1), 0);
      if (subtotal < found.minOrder) {
        notifyToast(`Coupon ${upper} needs a minimum order of ₹${found.minOrder}.`);
        return false;
      }
      setAppliedCoupon(upper);
      syncLegacyCart(cart, upper);
      notifyToast(`Coupon ${upper} applied!`);
      return true;
    },
    [cart, coupons, notifyToast, syncLegacyCart]
  );

  const clearCoupon = useCallback(() => {
    setAppliedCoupon(null);
    syncLegacyCart(cart, null);
    notifyToast('Coupon removed.');
  }, [cart, notifyToast, syncLegacyCart]);

  // After the catalog has loaded or changed: today's prices in the cart, and only coupons and zones that still exist.
  useEffect(() => {
    if (catalog.length === 0) return;
    const merged = new Map();
    const removed = [];
    for (const item of cart) {
      const line = refreshCartLine(item, catalog);
      if (!line) {
        removed.push(item.name);
        continue;
      }
      const key = `${line.name}__${line.weight}__${line.cut || 'std'}`;
      const same = merged.get(key);
      merged.set(key, same ? { ...same, qty: same.qty + line.qty } : line);
    }
    const next = [...merged.values()];
    const coupon = coupons.some((c) => c.code === appliedCoupon) ? appliedCoupon : null;
    if (JSON.stringify(next) !== JSON.stringify(cart)) setCart(next);
    if (coupon !== appliedCoupon) setAppliedCoupon(coupon);
    syncLegacyCart(next, coupon);
    if (removed.length > 0) notifyToast(`Removed from your cart, not available any more: ${removed.join(', ')}`);

    const pincode = activeZone.activePincode || enteredPincode;
    const zone = zones.find((z) => z.pincodes.includes(pincode));
    if (zone) setActiveZone(zoneForPincode(zone, pincode));
    else {
      setActiveZone(zones.find((z) => z.id === activeZone.id) || zones[0] || EMPTY_ZONE);
      if (pincode && locationStatus === 'serviceable') setLocationStatus('out_of_area');
    }
    // Only when the catalog changes, not on every cart edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, coupons, zones]);

  // Puts the server's prices into the cart after it reports that the shown total was out of date.
  const applyServerQuote = useCallback(
    (quote) => {
      const next = cart.map((item, i) => (quote.lines?.[i] ? { ...item, price: quote.lines[i].price } : item));
      const coupon = quote.couponCode || null;
      setCart(next);
      setAppliedCoupon(coupon);
      syncLegacyCart(next, coupon);
      reloadCatalog();
    },
    [cart, reloadCatalog, syncLegacyCart]
  );

  // Records an order the server has already accepted. `saved` is the server's reply.
  const completeOrder = useCallback(
    (details, saved) => {
      const policy = saved.seafoodPolicy?.hasSeafood ? saved.seafoodPolicy : null;
      const isCod = details.paymentMethod === 'cod';
      const newOrder = {
        id: saved.orderNumber,
        ownerId: user.id,
        accessToken: saved.orderToken,
        createdAt: new Date().toISOString(),
        source: 'Website',
        status: CUSTOMER_STATUS_MAP[saved.status] || 'New',
        holdReason: policy?.holdReason || null,
        paymentStatus: isCod ? 'Cash on Delivery (Pending)' : `Paid Online (Razorpay • ${details.paymentId})`,
        paymentMethod: details.paymentMethod,
        razorpayPaymentId: details.paymentId || null,
        slotLabel: details.sameDaySlot || null,
        seafoodSlotLabel: policy?.deliverySlotLabel || null,
        address: details.address,
        customerNote: details.note || '',
        deliveryOtp: saved.deliveryOtp,
        rider: null,
        coldChainTemp: '0–4°C Chilled',
        items: cart.map((item, i) => ({ ...item, price: saved.quote.lines[i]?.price ?? item.price })),
        subtotal: saved.quote.subtotal,
        discount: saved.quote.discount,
        coupon: saved.quote.couponCode,
        walletUsed: 0,
        deliveryFee: saved.quote.deliveryFee,
        tax: 0,
        total: saved.quote.total,
      };

      setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)]);
      setCart([]);
      setAppliedCoupon(null);
      syncLegacyCart([], null);
      trackEvent('purchase', { orderId: newOrder.id, total: newOrder.total, itemCount: newOrder.items.length });
      notifyToast(
        newOrder.status === 'On Hold' && newOrder.holdReason
          ? `Order ${newOrder.id} placed On Hold: ${newOrder.holdReason}`
          : `Order ${newOrder.id} confirmed!`
      );
      return newOrder;
    },
    [cart, notifyToast, syncLegacyCart, trackEvent, user.id]
  );

  const selectZoneByPincode = useCallback(
    (pincode) => {
      const clean = String(pincode || '').trim();
      const pinInfo = lookupHyderabadPincode(clean);
      // Before the zones have loaded, a known Hyderabad PIN is accepted; the effect above checks it afterwards.
      const matched =
        zones.find((z) => z.pincodes.includes(clean)) ||
        (zones.length === 0 && pinInfo ? { ...describeZone({ ...EMPTY_ZONE, pincodes: [clean] }), name: pinInfo.zoneName } : null);
      if (matched) {
        const zoneWithLocality = zoneForPincode(matched, clean);
        setActiveZone(zoneWithLocality);
        setEnteredPincode(clean);
        setLocationStatus('serviceable');
        const headerLoc = document.getElementById('headerLocText');
        if (headerLoc) headerLoc.textContent = zoneWithLocality.activeLocality;
        return { found: true, zone: zoneWithLocality, pinInfo };
      }
      if (/^\d{6}$/.test(clean)) {
        setEnteredPincode(clean);
        setLocationStatus('out_of_area');
      }
      return { found: false, zone: null, pinInfo: null };
    },
    [zones]
  );

  const skipLocationGate = useCallback(() => {
    setLocationStatus('browse_only');
    setActiveModal(null);
    notifyToast('Browse-Only mode active. You can explore all products; enter a Hyderabad PIN to order.');
  }, [notifyToast]);

  const detectLiveLocation = useCallback(() => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({ ok: false, reason: 'GPS geolocation is not supported in this browser.' });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude } = pos.coords;
          const coordMatch = matchHyderabadByCoords(latitude, longitude);
          if (!coordMatch.serviceable) {
            setLocationStatus('out_of_area');
            setEnteredPincode('Outside HYD');
            resolve({
              ok: false,
              outOfArea: true,
              reason: 'Your GPS location appears outside Hyderabad delivery coverage. You can browse products, but ordering is Hyderabad-only.',
            });
            return;
          }

          let detectedPin = coordMatch.entry.pincode;
          try {
            const ctrl = new AbortController();
            const t = window.setTimeout(() => ctrl.abort(), 2500);
            const resp = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
              { signal: ctrl.signal }
            );
            window.clearTimeout(t);
            if (resp.ok) {
              const data = await resp.json();
              const pc = data?.address?.postcode?.replace(/\D/g, '').slice(0, 6);
              if (pc && lookupHyderabadPincode(pc)) detectedPin = pc;
            }
          } catch {
            // Fall back smoothly to local Hyderabad hub GPS match
          }

          const res = selectZoneByPincode(detectedPin);
          resolve({ ok: true, ...res, pincode: detectedPin, lat: latitude, lng: longitude, accuracy: pos.coords.accuracy });
        },
        () => {
          resolve({ ok: false, reason: 'Location permission denied or unavailable. Please enter your 6-digit Hyderabad PIN code.' });
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
    });
  }, [selectZoneByPincode]);

  const addNotifyRequest = useCallback(
    (target, contact) => {
      setNotifyRequests((prev) => [{ id: `ntf-${Date.now()}`, target, contact, createdAt: new Date().toISOString() }, ...prev]);
      notifyToast(`We will notify ${contact} when ${target} is back in stock!`);
    },
    [notifyToast]
  );

  // No payment is wired to these two yet, so they must not hand out credit or benefits.
  const topUpWallet = useCallback(() => {
    notifyToast('Wallet top-up is coming soon. No money has been charged.');
  }, [notifyToast]);

  const activateMembership = useCallback(
    (planId) => {
      const plan = MEMBERSHIP_PLANS.find((p) => p.id === planId);
      if (plan) notifyToast(`${plan.name} is launching soon. No money has been charged.`);
    },
    [notifyToast]
  );

  // Expose bridge for legacy DOM / app.js handlers
  useEffect(() => {
    window.EliteWebsiteUI = {
      navigate,
      openAccount: (tab = 'profile') => {
        setAccountTab(tab);
        navigate('/account');
      },
      openLocation: () => setActiveModal('location'),
      canOrder: () => canOrder,
      openWallet: () => navigate('/wallet'),
      openCheckout: () => {
        const storedCart = readStorage(STORAGE_KEYS.cart, []);
        if (storedCart.length) setCart(storedCart);
        trackEvent('begin_checkout', { count: storedCart.length });
        navigate('/checkout');
      },
      openCartPage: () => navigate('/cart'),
      openCartDrawer: () => setCartDrawerOpen(true),
      openProductPage: (id) => navigate(`/product/${id}`),
      openShopPage: (category = 'all') => navigate(category && category !== 'all' ? `/shop/${category}` : '/shop'),
      openProductConfigurator: (idOrProduct) => openProductConfigurator(idOrProduct),
      openOrderTracking: (orderId) => {
        setSelectedOrderId(orderId || orders[0]?.id || null);
        navigate('/orders');
      },
      openVisualSearch: () => setActiveModal('visualSearch'),
      openVoiceSearch: () => setActiveModal('voiceSearch'),
      openFaq: () => navigate('/faq'),
      openPrivacy: () => navigate('/privacy'),
      openTerms: () => navigate('/terms'),
      toggleWishlist,
      syncCartFromLegacy: (legacyCart) => {
        if (Array.isArray(legacyCart)) setCart(legacyCart);
      },
      getWishlist: () => wishlist,
    };
  }, [canOrder, navigate, openProductConfigurator, orders, toggleWishlist, trackEvent, wishlist]);

  const value = useMemo(
    () => ({
      currentPath,
      navigate,
      catalog,
      catalogStatus,
      reloadCatalog,
      coupons,
      zones,
      computeDiscount,
      cart,
      setCart,
      appliedCoupon,
      applyCoupon,
      clearCoupon,
      user,
      setUser,
      authStatus,
      signUp,
      signIn,
      signOut,
      saveProfile,
      showGuest,
      addresses,
      setAddresses,
      orders,
      setOrders,
      wishlist,
      toggleWishlist,
      recentlyViewed,
      wallet,
      topUpWallet,
      consents,
      setConsents,
      activeZone,
      setActiveZone,
      locationStatus,
      setLocationStatus,
      enteredPincode,
      canOrder,
      selectZoneByPincode,
      skipLocationGate,
      detectLiveLocation,
      serviceHolds,
      setServiceHolds,
      addNotifyRequest,
      activeModal,
      setActiveModal,
      accountTab,
      setAccountTab,
      selectedProduct,
      openProductConfigurator,
      selectedOrderId,
      setSelectedOrderId,
      chatOpen,
      setChatOpen,
      cartDrawerOpen,
      setCartDrawerOpen,
      toastMessage,
      addToCart,
      applyServerQuote,
      completeOrder,
      activateMembership,
      trackEvent,
      notifyToast,
      syncLegacyCart,
      cms,
      site: cms.site || SITE_FALLBACK,
      getCmsSection,
      getCmsPage,
      getCustomSections,
      reloadCms: loadCmsBootstrap,
      notifications,
      unreadNotifCount,
      customerPushEnabled,
      realtimeLive,
      enableCustomerPush,
      markNotifRead,
      markAllNotifsRead,
    }),
    [
      currentPath,
      navigate,
      catalog,
      catalogStatus,
      reloadCatalog,
      coupons,
      zones,
      computeDiscount,
      cart,
      appliedCoupon,
      applyCoupon,
      clearCoupon,
      user,
      authStatus,
      signUp,
      signIn,
      signOut,
      saveProfile,
      showGuest,
      addresses,
      orders,
      wishlist,
      toggleWishlist,
      recentlyViewed,
      wallet,
      topUpWallet,
      consents,
      activeZone,
      locationStatus,
      enteredPincode,
      canOrder,
      selectZoneByPincode,
      skipLocationGate,
      detectLiveLocation,
      serviceHolds,
      addNotifyRequest,
      activeModal,
      accountTab,
      selectedProduct,
      openProductConfigurator,
      selectedOrderId,
      chatOpen,
      cartDrawerOpen,
      toastMessage,
      addToCart,
      applyServerQuote,
      completeOrder,
      activateMembership,
      trackEvent,
      notifyToast,
      syncLegacyCart,
      cms,
      getCmsSection,
      getCmsPage,
      getCustomSections,
      loadCmsBootstrap,
      notifications,
      unreadNotifCount,
      customerPushEnabled,
      realtimeLive,
      enableCustomerPush,
      markNotifRead,
      markAllNotifsRead,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
