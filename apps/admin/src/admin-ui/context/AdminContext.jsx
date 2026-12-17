'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  INITIAL_APPROVALS,
  INITIAL_AUDIT_LOGS,
  INITIAL_COUPONS,
  INITIAL_HOLDS,
  INITIAL_PRODUCTS,
  INITIAL_WA_FLOWS,
  ROLES,
  ROLE_PERMISSIONS,
} from '../data/adminMockData';
import { ringForOrder } from '../utils/orderRing';
import { attachAdminForegroundPush, registerAdminPushToken } from '../utils/adminPush';

const API_BASE = typeof window !== 'undefined' ? '/api/v1' : (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:5000/api/v1');

const AdminContext = createContext(null);

// Map MongoDB backend OrderStatus <-> Zip Admin UI Order Status
const API_TO_UI_STATUS = {
  NEW: 'New Order',
  PRE_BOOKED: 'New Order',
  PAYMENT_PENDING: 'Awaiting Payment',
  ON_HOLD: 'On Hold',
  ACCEPTED: 'Confirmed',
  PREPARING: 'Cutting/Preparing',
  PACKING: 'Packed',
  READY_FOR_DISPATCH: 'Packed',
  RIDER_ASSIGNED: 'Rider Assigned',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  REFUND_INITIATED: 'Refund Pending',
  REFUNDED: 'Refunded',
  DELIVERY_FAILED: 'Delivery Failed',
  RETURN_REQUESTED: 'Delivered',
};

const UI_TO_API_STATUS = {
  'New Order': 'NEW',
  'Awaiting Payment': 'PAYMENT_PENDING',
  'On Hold': 'ON_HOLD',
  Confirmed: 'ACCEPTED',
  'Cutting/Preparing': 'PREPARING',
  Packed: 'READY_FOR_DISPATCH',
  'Rider Assigned': 'RIDER_ASSIGNED',
  'Out for Delivery': 'OUT_FOR_DELIVERY',
  Delivered: 'DELIVERED',
  Cancelled: 'CANCELLED',
  'Refund Pending': 'REFUND_INITIATED',
  Refunded: 'REFUNDED',
};

const CHANNEL_TO_SOURCE = {
  WEBSITE: 'Website',
  MOBILE_APP: 'App',
  WHATSAPP: 'WhatsApp',
  PHONE: 'Phone',
  POS: 'Shop counter',
  MANUAL: 'Manual Order',
};

const BACKEND_ROLE_TO_UI = {
  OWNER: 'owner',
  OPERATIONS: 'operations',
  SALES_CRM_GROWTH: 'crm',
  INVENTORY_MANAGER: 'product_manager',
  DELIVERY_MANAGER: 'delivery_manager',
  FINANCE_MANAGER: 'finance',
  CONTENT_MANAGER: 'content_editor',
  SUPPORT_EXECUTIVE: 'support',
};

// The same rule as `isGroceryCategory` in the API: the category decides, never words in a product name.
const GROCERY_CATEGORY_RE = /\b(grocery|groceries|pantry|pickles?|eggs?|masalas?|spices?|oils?|ghee|rice|atta|flours?|dals?|pulses|sauces?)\b/i;
export const isGroceryCategoryName = (name) => GROCERY_CATEGORY_RE.test(String(name || ''));

export function mapDbOrderToUi(o) {
  const firstItem = Array.isArray(o.items) && o.items.length > 0 ? o.items[0] : null;
  const totalQty = Array.isArray(o.items) ? o.items.reduce((s, i) => s + (Number(i.quantity) || 1), 0) : 1;
  const itemSummary = Array.isArray(o.items) && o.items.length > 1
    ? `${firstItem?.productName || 'Fresh Cuts'} + ${o.items.length - 1} more`
    : firstItem?.productName || 'Fresh Cut Order';
  const addrParts = [o.address?.line1, o.address?.city, o.address?.pincode].filter(Boolean);
  const paymentStatusLabel =
    o.paymentStatus === 'PAID'
      ? `Paid (${o.paymentMethod || 'Online'})`
      : o.paymentStatus === 'COD_COLLECTED'
      ? 'COD Collected'
      : o.paymentStatus === 'FAILED'
      ? 'Payment Failed'
      : o.paymentStatus === 'AUTHORIZED'
      ? 'Authorized (Razorpay)'
      : o.paymentStatus === 'REFUNDED'
      ? 'Refunded'
      : o.paymentStatus === 'PARTIALLY_REFUNDED'
      ? 'Partial Refund'
      : o.paymentStatus === 'PENDING'
      ? `Awaiting ${o.paymentMethod || 'Online'}`
      : 'COD Pending';

  const mapped = {
    _id: o._id,
    id: o.orderNumber || o._id,
    source: CHANNEL_TO_SOURCE[o.channel] || 'Website',
    channel: o.channel || 'WEBSITE',
    customer: o.customerName || 'Customer',
    phone: o.customerPhone || '',
    item: itemSummary,
    items: o.items || [],
    qty: totalQty,
    weight: firstItem?.weightLabel || '500g',
    cut: firstItem?.cuttingStyleName || 'Standard Cut',
    slot: o.deliverySlotLabel || 'Same-Day Express (Within 180 mins)',
    paymentStatus: paymentStatusLabel,
    rawPaymentStatus: o.paymentStatus || 'PENDING',
    paymentMethod: o.paymentMethod || 'COD',
    subtotal: Math.round((Number(o.subtotalPaise) || 0) / 100),
    cuttingTotal: Math.round((Number(o.cuttingTotalPaise) || 0) / 100),
    deliveryFee: Math.round((Number(o.deliveryFeePaise) || 0) / 100),
    discount: Math.round((Number(o.discountPaise) || 0) / 100),
    amount: Math.round((Number(o.totalPaise) || 0) / 100),
    address: addrParts.join(', ') || 'Hyderabad',
    pincode: o.address?.pincode || '',
    note: o.customerNotes || '',
    internalNotes: o.internalNotes || '',
    isFishPrebook: Boolean(o.isFishPrebook),
    deliveryOtp: o.deliveryOtp || '',
    slaMinutes: 30,
    status: API_TO_UI_STATUS[o.status] || 'New Order',
    apiStatus: o.status,
    rider: o.riderName || null,
    riderId: o.riderId || null,
    statusHistory: Array.isArray(o.statusHistory) ? o.statusHistory : [],
    createdAt: o.createdAt,
    acceptBy: o.acceptBy || null,
    readyBy: o.readyBy || null,
    // A website order nobody has accepted or rejected yet
    needsAnswer: Boolean(o.acceptBy) && !o.answeredAt && ['NEW', 'PRE_BOOKED', 'ON_HOLD', 'ACCEPTED'].includes(o.status),
  };
  return {
    ...mapped,
    department: o.department || 'MEAT',
    orderCategory: o.department === 'GROCERY' ? 'Grocery' : 'Meat & Seafood',
  };
}

/** The pack shown first on the website. Its price, weight and stock are the product's main fields here. */
export function mainVariantIndex(variants) {
  return Math.max(0, variants.findIndex((v) => v.isDefault));
}

/** What the customer pays for a pack, in paise. */
export const chargedPaise = (v) => Number(v?.discountPricePaise || v?.sellingPricePaise) || 0;

function parseWeightGrams(label) {
  const match = String(label || '500g').match(/(\d+(?:\.\d+)?)\s*(kg|g|pcs|birds)?/i);
  if (!match) return 500;
  const value = Number(match[1]) || 500;
  return (match[2] || 'g').toLowerCase() === 'kg' ? Math.round(value * 1000) : Math.max(100, Math.round(value));
}

export const packSku = (sku, label) => `${sku}-${String(label || 'PACK').replace(/[^a-z0-9]/gi, '').toUpperCase()}`;

/** The pack as it is saved: `pack` is what the admin typed, `old` is the saved pack (or nothing for a new one). */
export function toVariant(pack, old, sku) {
  const pricePaise = Math.max(100, Math.round((Number(pack.price) || 0) * 100));
  // The typed price is the price customers pay, so an old separate discount price must not stay behind.
  const { discountPricePaise: _discount, ...kept } = old || { minQty: 1, maxQty: 20 };
  return {
    ...kept,
    sku,
    label: pack.weight || old?.label || '500g',
    weightGrams: old && old.label === pack.weight ? old.weightGrams : parseWeightGrams(pack.weight),
    mrpPaise: Math.max(pricePaise, Math.round((Number(pack.mrp) || 0) * 100)),
    sellingPricePaise: pricePaise,
    stockQty: Math.max(0, Math.round(Number(pack.stock) || 0)),
    lowStockThreshold: Math.max(0, Math.round(Number(pack.threshold ?? 10) || 0)),
  };
}

function mapDbProductToUi(p) {
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const mainIndex = mainVariantIndex(variants);
  const v = variants[mainIndex] || null;
  const toPack = (variant) => ({
    sku: variant.sku,
    weight: variant.label,
    price: Math.round(chargedPaise(variant) / 100),
    mrp: Math.round((Number(variant.mrpPaise) || 0) / 100),
    stock: Number(variant.stockQty) || 0,
    threshold: Number(variant.lowStockThreshold ?? 10),
  });
  const catName =
    typeof p.categoryId === 'object' && p.categoryId?.name
      ? p.categoryId.name
      : p.categoryName || 'Chicken';
  const subName =
    typeof p.subcategoryId === 'object' && p.subcategoryId?.name
      ? p.subcategoryId.name
      : p.subcategoryName || 'Fresh Cuts';
  const primaryUrl = p.primaryImage?.url || '';
  return {
    _id: p._id,
    id: p.sku || p._id,
    slug: p.slug,
    sku: v?.sku || p.sku || p._id,
    name: p.name,
    category: catName,
    categoryId: typeof p.categoryId === 'object' ? p.categoryId?._id : p.categoryId,
    subcategory: subName,
    weight: v?.label || '500g',
    weightGrams: v?.weightGrams || 500,
    price: Math.round((chargedPaise(v) || 29900) / 100),
    mrp: Math.round((Number(v?.mrpPaise) || Number(v?.sellingPricePaise) || 34900) / 100),
    stock: Number(v?.stockQty ?? 40),
    threshold: Number(v?.lowStockThreshold ?? 10),
    preorder: Boolean(p.isFishPrebookEligible || p.deliverySettings?.prebookEnabled),
    status: p.status === 'ACTIVE' ? 'Active' : p.status === 'INACTIVE' ? 'Inactive' : p.status || 'Active',
    apiStatus: p.status || 'ACTIVE',
    supportsCutting: true,
    cuttingRules: p.cuttingRules || [],
    otherPacks: variants.filter((_, i) => i !== mainIndex).map(toPack),
    zones: ['Primary (Banjara/Jubilee/Madhapur)', 'Extended (Kompally/LB Nagar)'],
    img: primaryUrl,
    image: primaryUrl,
    images: [primaryUrl, ...(p.gallery || []).map((g) => g.url)].slice(0, 3),
    shortDescription: p.shortDescription || '',
    description: p.description || '',
    rawVariants: p.variants || [],
  };
}

function playNewOrderChime() {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
  } catch {
    // Browser autoplay policy may block audio until first gesture
  }
}

let renewing = null;
/** Gets a new access token (they last 15 minutes) from the login cookie. False when the login is over. */
function renewToken() {
  renewing ??= fetch(`${API_BASE}/auth/admin/session`, { method: 'POST' })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`API Error ${res.status}`))))
    .then((json) => {
      if (!json.data) {
        window.dispatchEvent(new Event('elite:admin-session-over'));
        return false;
      }
      window.sessionStorage.setItem('elite_admin_token', json.data.accessToken);
      return true;
    })
    .finally(() => {
      renewing = null;
    });
  return renewing;
}

export async function apiRequest(path, options = {}) {
  const send = () => {
    const token = typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_admin_token') : null;
    return fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  };
  let res = await send();
  if (res.status === 401 && path !== '/auth/admin/login' && (await renewToken().catch(() => false))) res = await send();
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.errors?.[0]?.message || json?.message || `API Error ${res.status}`);
  }
  return json;
}

export function AdminProvider({ children, initialModule = 'dashboard' }) {
  const [authUser, setAuthUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);

  const [activeRole, setActiveRole] = useState('owner');
  const [activeModule, setActiveModule] = useState(initialModule);
  const [products, setProducts] = useState(INITIAL_PRODUCTS);
  const [dbCategories, setDbCategories] = useState([]);
  const [dbDeliveryZones, setDbDeliveryZones] = useState([]);
  const [dbCuttingStyles, setDbCuttingStyles] = useState([]);
  const [orders, setOrders] = useState([]);
  const [riders, setRiders] = useState([]);
  const [riderApps, setRiderApps] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [holds, setHolds] = useState(INITIAL_HOLDS);
  const [approvals, setApprovals] = useState(INITIAL_APPROVALS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);
  const [coupons, setCoupons] = useState(INITIAL_COUPONS);
  const [waFlows, setWaFlows] = useState(INITIAL_WA_FLOWS);
  const [toast, setToast] = useState(null);
  const [inspectedOrderId, setInspectedOrderId] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [realtimeNotifications, setRealtimeNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [adminPushEnabled, setAdminPushEnabled] = useState(false);
  const knownOrderIdsRef = useRef(new Set());
  const soundEnabledRef = useRef(true);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const openOrderInspector = useCallback((orderId) => setInspectedOrderId(orderId), []);
  const closeOrderInspector = useCallback(() => setInspectedOrderId(null), []);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 2900 ? null : prev));
    }, 3000);
  }, []);

  const refreshLiveData = useCallback(async () => {
    const token = typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_admin_token') : null;
    if (!token) return;
    setSyncing(true);
    try {
      const [
        ordersRes,
        ridersRes,
        appsRes,
        productsRes,
        categoriesRes,
        zonesRes,
        ticketsRes,
        couponsRes,
        approvalsRes,
        auditRes,
        cuttingStylesRes,
      ] = await Promise.all([
        apiRequest('/orders').catch(() => null),
        apiRequest('/riders').catch(() => null),
        apiRequest('/riders/applications').catch(() => null),
        apiRequest('/products?includeAll=true&limit=250&sort=newest').catch(() => null),
        apiRequest('/categories?includeHidden=true').catch(() => null),
        apiRequest('/delivery/zones').catch(() => null),
        apiRequest('/customers/tickets').catch(() => null),
        apiRequest('/marketing/coupons').catch(() => null),
        apiRequest('/admin/approvals').catch(() => null),
        apiRequest('/admin/audit-logs').catch(() => null),
        apiRequest('/categories/cutting-styles').catch(() => null),
      ]);

      if (ordersRes?.data) {
        const mapped = ordersRes.data.map(mapDbOrderToUi);
        if (knownOrderIdsRef.current.size > 0) {
          const incomingNew = mapped.filter(
            (o) => !knownOrderIdsRef.current.has(o.id) && (o.status === 'New Order' || o.status === 'New')
          );
          if (incomingNew.length > 0) {
            if (soundEnabledRef.current) ringForOrder();
            notify(`New live order received: ${incomingNew[0].id} (${incomingNew[0].customer} · ₹${incomingNew[0].amount})`);
          }
        }
        knownOrderIdsRef.current = new Set(mapped.map((o) => o.id));
        setOrders(mapped);
        setLiveConnected(true);
        setLastSyncedAt(new Date());
      }
      if (ridersRes?.data) {
        setRiders(ridersRes.data);
      }
      if (appsRes?.data) {
        setRiderApps(appsRes.data);
      }
      if (productsRes?.data && productsRes.data.length > 0) {
        setProducts(productsRes.data.map(mapDbProductToUi));
      }
      if (categoriesRes?.data) {
        setDbCategories(categoriesRes.data);
      }
      if (cuttingStylesRes?.data) {
        setDbCuttingStyles(cuttingStylesRes.data);
      }
      if (zonesRes?.data) {
        setDbDeliveryZones(zonesRes.data);
      }
      if (ticketsRes?.data) {
        setTickets(ticketsRes.data);
      }
      if (couponsRes?.data) {
        setCoupons(
          couponsRes.data.map((c) => ({
            _id: c._id,
            id: c._id,
            code: c.code,
            discount: c.title || `${c.discountValue}% OFF`,
            minCart: Math.round((Number(c.minOrderPaise) || 0) / 100),
            status: c.isActive ? 'Active' : 'Paused',
          }))
        );
      }
      if (approvalsRes?.data && approvalsRes.data.length > 0) {
        setApprovals(
          approvalsRes.data.map((a) => ({
            _id: a._id,
            id: a._id.slice(-6).toUpperCase(),
            title: a.title,
            requester: a.requestedByName || 'Staff',
            type: a.type,
            status: a.status === 'PENDING' ? 'Pending Owner' : a.status,
          }))
        );
      }
      if (auditRes?.data && auditRes.data.length > 0) {
        setAuditLogs(
          auditRes.data.slice(0, 60).map((a) => ({
            id: a._id.slice(-6).toUpperCase(),
            actor: a.actorName || a.actorRole || 'Admin',
            time: a.createdAt ? new Date(a.createdAt).toISOString().slice(0, 16).replace('T', ' ') : '',
            object: `${a.module}:${a.action}`,
            oldVal: typeof a.previousValue === 'string' ? a.previousValue : JSON.stringify(a.previousValue || '—'),
            newVal: typeof a.updatedValue === 'string' ? a.updatedValue : JSON.stringify(a.updatedValue || '—'),
            rollbackRef: a.entityId || 'audit',
          }))
        );
      }
    } finally {
      setSyncing(false);
    }
  }, []);

  // Verify existing JWT session on mount
  useEffect(() => {
    const token = typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_admin_token') : null;
    if (!token) {
      setAuthChecked(true);
      return;
    }
    apiRequest('/auth/me')
      .then((res) => {
        if (res?.data?.user) {
          setAuthUser(res.data.user);
          setActiveRole(BACKEND_ROLE_TO_UI[res.data.user.role] || 'owner');
          refreshLiveData();
        }
      })
      .catch(() => {
        window.sessionStorage.removeItem('elite_admin_token');
      })
      .finally(() => setAuthChecked(true));
  }, [refreshLiveData]);

  // Realtime SSE stream + Admin FCM Push sync + 60s backup refresh
  const loadAdminNotifications = useCallback(async () => {
    try {
      const res = await apiRequest('/notifications/feed?role=admin');
      if (res?.data?.notifications) {
        setRealtimeNotifications(res.data.notifications);
        setUnreadNotifCount(Number(res.data.unreadCount || 0));
      }
    } catch {
      // ignore transient offline
    }
  }, []);

  useEffect(() => {
    if (!authUser) {
      setLiveConnected(false);
      return;
    }
    const token = typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_admin_token') : null;
    if (!token) return;

    loadAdminNotifications();
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      registerAdminPushToken(token, false).then((r) => {
        if (r?.token) setAdminPushEnabled(true);
      });
    }
    attachAdminForegroundPush(({ title, body }) => {
      if (soundEnabledRef.current) playNewOrderChime();
      notify(`${title}${body ? `: ${body}` : ''}`);
      refreshLiveData();
      loadAdminNotifications();
    });

    const t = window.setInterval(() => {
      refreshLiveData();
      loadAdminNotifications();
    }, 60000);
    return () => {
      setLiveConnected(false);
      window.clearInterval(t);
    };
  }, [authUser, refreshLiveData, loadAdminNotifications, notify]);

  // Live updates. `streamAttempt` goes up when the connection has to be opened again with a new token.
  const [streamAttempt, setStreamAttempt] = useState(0);
  useEffect(() => {
    const token = authUser ? window.sessionStorage.getItem('elite_admin_token') : null;
    if (!token) return undefined;
    let retry = null;
    let wasInterrupted = false;

    const es = new EventSource(`${API_BASE}/notifications/stream?role=admin&token=${encodeURIComponent(token)}`);
    es.addEventListener('connected', () => {
      setLiveConnected(true);
      if (wasInterrupted) refreshLiveData(); // Orders may have arrived in between
      wasInterrupted = false;
    });
    es.addEventListener('order:created', (ev) => {
      try {
        const p = JSON.parse(ev.data)?.payload;
        // A counter bill was just made by the staff themselves, so it only gets the soft chime.
        if (soundEnabledRef.current) ringForOrder();
        if (p?.orderNumber) notify(`New live order #${p.orderNumber}!`);
      } catch {
        // ignore
      }
      refreshLiveData();
      loadAdminNotifications();
    });
    es.addEventListener('rider:location', (ev) => {
      window.dispatchEvent(new CustomEvent('elite:rider-location', { detail: JSON.parse(ev.data).payload }));
    });
    es.addEventListener('order:updated', () => {
      refreshLiveData();
      loadAdminNotifications();
    });
    es.addEventListener('ticket:created', (ev) => {
      if (soundEnabledRef.current) playNewOrderChime();
      try {
        const p = JSON.parse(ev.data)?.payload;
        if (p?.ticketNumber) notify(`New Support Ticket ${p.ticketNumber}`);
      } catch {
        // ignore
      }
      refreshLiveData();
      loadAdminNotifications();
    });
    es.addEventListener('notification:new', (ev) => {
      try {
        const p = JSON.parse(ev.data)?.payload;
        if (p?._id) {
          const isOrder = ['ORDER_CREATED', 'ORDER_PAID'].includes(p.eventType);
          if (soundEnabledRef.current && p.sound !== false) (isOrder ? ringForOrder : playNewOrderChime)();
          setRealtimeNotifications((prev) => [p, ...prev.filter((x) => x._id !== p._id)].slice(0, 45));
          setUnreadNotifCount((c) => c + 1);
          notify(`${p.title}${p.body ? ` — ${p.body}` : ''}`);
        }
      } catch {
        // ignore
      }
    });
    es.onerror = () => {
      wasInterrupted = true;
      setLiveConnected(false);
      // While it is only interrupted the browser reconnects by itself. Closed means the token was refused.
      if (es.readyState !== EventSource.CLOSED || retry) return;
      retry = window.setTimeout(async () => {
        await renewToken().catch(() => {});
        refreshLiveData();
        setStreamAttempt((n) => n + 1);
      }, 5000);
    };
    return () => {
      es.close();
      window.clearTimeout(retry);
    };
  }, [authUser, streamAttempt, refreshLiveData, loadAdminNotifications, notify]);

  const markNotificationRead = async (id) => {
    setRealtimeNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, readAt: new Date().toISOString() } : n)));
    setUnreadNotifCount((c) => Math.max(0, c - 1));
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {});
  };

  const markAllNotificationsRead = async () => {
    setRealtimeNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
    setUnreadNotifCount(0);
    await apiRequest('/notifications/read-all', { method: 'POST', body: JSON.stringify({ role: 'ADMIN' }) }).catch(() => {});
  };

  const enableAdminPush = async () => {
    const token = typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_admin_token') : null;
    if (!token) return;
    const res = await registerAdminPushToken(token, true);
    if (res.token) {
      setAdminPushEnabled(true);
      notify('Browser Push Alerts enabled for Admin Dashboard!');
    } else {
      notify(res.reason || 'Could not enable push alerts', 'error');
    }
  };

  const sendPushBroadcast = async ({ title, body, targetRole = 'CUSTOMER', url = '/' }) => {
    try {
      const res = await apiRequest('/notifications/broadcast', {
        method: 'POST',
        body: JSON.stringify({ title, body, targetRole, url }),
      });
      notify(
        `Broadcast sent (${targetRole}): ${res?.data?.streamDelivered || 0} live SSE + ${res?.data?.sent || 0} FCM push`
      );
      await loadAdminNotifications();
      return res?.data || null;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Broadcast failed', 'error');
      return null;
    }
  };

  const loginAdmin = async (email, password) => {
    const res = await apiRequest('/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res?.data?.accessToken) {
      window.sessionStorage.setItem('elite_admin_token', res.data.accessToken);
      // The login answer does not list the permissions of this login.
      const me = await apiRequest('/auth/me').catch(() => null);
      setAuthUser(me?.data?.user || res.data.user);
      setActiveRole(BACKEND_ROLE_TO_UI[res.data.user.role] || 'owner');
      await refreshLiveData();
      notify(`Welcome back, ${res.data.user.name}! Live MongoDB sync active.`);
    }
    return res;
  };

  const showLogin = useCallback(() => {
    window.sessionStorage.removeItem('elite_admin_token');
    setAuthUser(null);
    setLiveConnected(false);
  }, []);

  const logoutAdmin = () => {
    fetch(`${API_BASE}/auth/admin/logout`, { method: 'POST' }).catch(() => {});
    showLogin();
  };

  useEffect(() => {
    window.addEventListener('elite:admin-session-over', showLogin);
    return () => window.removeEventListener('elite:admin-session-over', showLogin);
  }, [showLogin]);

  /** True when the server lets this login do something, e.g. 'products:edit'. Several names mean "one of them". */
  const allowed = useCallback(
    (...names) => {
      const own = authUser?.permissions || [];
      return own.includes('*') || names.some((name) => own.includes(name));
    },
    [authUser]
  );

  /** Opens a module, and one of its tabs when given. */
  const openModule = useCallback((moduleId, tab) => {
    if (tab) {
      try {
        window.localStorage.setItem(`elite_subtab_${moduleId}`, tab);
      } catch {
        // Private window: the module opens on its first tab
      }
      window.dispatchEvent(new CustomEvent('elite:setSubTab', { detail: { module: moduleId, tab } }));
    }
    setActiveModule(moduleId);
  }, []);

  const roleObj = ROLES.find((r) => r.id === activeRole) || ROLES[0];
  const permissions = ROLE_PERMISSIONS[activeRole] || {};

  const can = (moduleId, action = 'read') => {
    if (activeRole === 'owner') return true;
    const allowed = permissions[moduleId] || [];
    return allowed.includes(action);
  };

  const addAuditLog = (object, oldVal, newVal) => {
    const entry = {
      id: `AUD-${Math.floor(900 + Math.random() * 900)}`,
      actor: authUser?.name || roleObj.name,
      time: new Date().toISOString().slice(0, 16).replace('T', ' '),
      object,
      oldVal: String(oldVal),
      newVal: String(newVal),
      rollbackRef: `rb_${Date.now().toString(36)}`,
    };
    setAuditLogs((prev) => [entry, ...prev]);
  };

  // Production-synced order status update -> updates MongoDB, Storefront Live Tracking, and Rider PWA
  const updateOrderStatus = async (orderId, newStatus, riderId) => {
    const target = orders.find((o) => o.id === orderId || o._id === orderId);
    const chosenRider = riderId ? riders.find((r) => r._id === riderId) : null;

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId || o._id === orderId
          ? {
              ...o,
              status: newStatus,
              ...(chosenRider ? { rider: chosenRider.fullName, riderId: chosenRider._id } : {}),
            }
          : o
      )
    );

    if (target?._id) {
      const apiStatus = UI_TO_API_STATUS[newStatus] || 'ACCEPTED';
      try {
        await apiRequest(`/orders/${target._id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: apiStatus,
            ...(riderId ? { riderId } : {}),
          }),
        });
        addAuditLog(`Order ${target.id}`, target.status, newStatus);
        notify(`Order ${target.id} synced live → ${newStatus}${chosenRider ? ` (${chosenRider.fullName})` : ''}`);
        refreshLiveData();
        return;
      } catch (err) {
        // If backend enforces linear workflow transitions, walk intermediate stages cleanly
        const chain = ['PAYMENT_PENDING', 'NEW', 'ACCEPTED', 'PREPARING', 'PACKING', 'READY_FOR_DISPATCH', 'RIDER_ASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
        const currentApi = target.apiStatus === 'PRE_BOOKED' ? 'NEW' : (target.apiStatus || UI_TO_API_STATUS[target.status] || 'NEW');
        const fromIdx = chain.indexOf(currentApi);
        const toIdx = chain.indexOf(apiStatus);
        if (fromIdx >= 0 && toIdx > fromIdx) {
          try {
            for (let i = fromIdx + 1; i <= toIdx; i++) {
              await apiRequest(`/orders/${target._id}/status`, {
                method: 'PATCH',
                body: JSON.stringify({
                  status: chain[i],
                  ...(i === toIdx && riderId ? { riderId } : {}),
                }),
              });
            }
            notify(`Order ${target.id} synced live → ${newStatus}`);
            refreshLiveData();
            return;
          } catch (innerErr) {
            notify(innerErr instanceof Error ? innerErr.message : 'Status sync failed', 'error');
            refreshLiveData();
            return;
          }
        }
        notify(err instanceof Error ? err.message : 'Status update rejected by server', 'error');
        refreshLiveData();
        return;
      }
    }
    notify(`Order ${orderId} moved to ${newStatus}`);
  };

  // Accept or reject from the new-order popup. A rejected order that is already paid is refunded.
  const answerOrder = async (order, answer) => {
    try {
      await apiRequest(`/orders/${order._id}/answer`, { method: 'POST', body: JSON.stringify(answer) });
    } catch (err) {
      notify(err.message, 'error');
      await refreshLiveData();
      return;
    }
    if (answer.action === 'reject' && order.rawPaymentStatus === 'PAID') {
      try {
        await initiateOrderRefund(order._id, order.amount, answer.reason);
      } catch (err) {
        notify(`Order ${order.id} is rejected, but the refund failed: ${err.message}. Refund it from the Payments page.`, 'error');
        await refreshLiveData();
      }
      return;
    }
    notify(`Order ${order.id} ${answer.action === 'accept' ? 'accepted' : 'rejected'}`);
    await refreshLiveData();
  };

  // Assign a live Rider -> dispatches immediately to Rider Partner PWA (:3002)
  const assignRiderToOrder = async (orderId, riderId) => {
    await updateOrderStatus(orderId, 'Rider Assigned', riderId);
  };

  // 1-Click Linear Stage Progression for busy kitchen/dispatch teams
  const advanceOrderStage = async (orderId) => {
    const target = orders.find((o) => o.id === orderId || o._id === orderId);
    if (!target) return;
    if (target.status === 'On Hold' || target.status === 'Awaiting Payment') {
      await updateOrderStatus(target.id, 'Confirmed', target.riderId || undefined);
      return;
    }
    const flow = ['New Order', 'Confirmed', 'Cutting/Preparing', 'Packed', 'Rider Assigned', 'Out for Delivery', 'Delivered'];
    const idx = flow.indexOf(target.status);
    if (idx < 0 || idx >= flow.length - 1) return;
    const nextStage = flow[idx + 1];
    await updateOrderStatus(target.id, nextStage, target.riderId || undefined);
  };

  // Save (Create or Update) Product directly to MongoDB Atlas -> reflects live on Storefront (:3000)
  const saveProductToBackend = async (mode, clean) => {
    const matchedCat =
      dbCategories.find(
        (c) =>
          c._id === clean.categoryId ||
          String(c.name || '').toLowerCase() === String(clean.category || '').toLowerCase()
      ) || dbCategories[0];

    const rawImages = (Array.isArray(clean.images) ? clean.images : [clean.image || clean.img || ''])
      .map((u) => String(u || '').trim())
      .filter((u) => /^(https?:\/\/|\/)/i.test(u));
    const validImageUrl = rawImages[0] || '/image/chicken.png';
    const galleryPayload = rawImages.slice(1).map((url, idx) => ({
      url,
      alt: `${clean.name.trim()} gallery ${idx + 2}`,
    }));
    const apiStatus =
      clean.status === 'Inactive' ? 'INACTIVE' : clean.status === 'Draft' ? 'DRAFT' : 'ACTIVE';

    if (mode === 'edit' && clean._id) {
      const saved = clean.rawVariants || products.find((p) => p._id === clean._id)?.rawVariants || [];
      const mainIndex = mainVariantIndex(saved);
      const main = saved[mainIndex];
      // Screens without a pack list (Grocery) leave the other packs as they are.
      const packs = clean.otherPacks;
      const kept = saved.flatMap((variant, i) => {
        if (i === mainIndex) return [toVariant(clean, variant, clean.sku || variant.sku)];
        if (!packs) return [variant];
        const pack = packs.find((p) => p.sku === variant.sku);
        return pack ? [toVariant(pack, variant, variant.sku)] : [];
      });
      const variants = [
        ...(main ? kept : [{ ...toVariant(clean, null, clean.sku), isDefault: true }]),
        ...(packs || []).filter((p) => !p.sku).map((p) => toVariant(p, null, packSku(clean.sku, p.weight))),
      ];

      try {
        const res = await apiRequest(`/products/${clean._id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: clean.name.trim(),
            ...(clean.sku !== main?.sku ? { sku: clean.sku } : {}),
            ...(matchedCat?._id ? { categoryId: matchedCat._id } : {}),
            shortDescription: clean.shortDescription || '',
            description: clean.description || '',
            status: apiStatus,
            primaryImage: { url: validImageUrl, alt: clean.name.trim() },
            gallery: galleryPayload,
            variants,
            ...(clean.cuttingRules ? { cuttingRules: clean.cuttingRules } : {}),
          }),
        });
        addAuditLog(`Product ${clean.sku}`, 'Edited', `${clean.name} (₹${clean.price}, Stock: ${clean.stock})`);
        notify(res?.message || `Saved "${clean.name}" live to MongoDB & Storefront!`);
        await refreshLiveData();
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update product in MongoDB', 'error');
        return false;
      }
    }

    if (!matchedCat?._id) {
      setProducts((prev) => [{ ...clean, id: `PRD-${Date.now()}` }, ...prev]);
      notify(`Added "${clean.name}" locally (no MongoDB category loaded yet)`);
      return true;
    }

    try {
      await apiRequest('/products', {
        method: 'POST',
        body: JSON.stringify({
          name: clean.name.trim(),
          sku: clean.sku,
          categoryId: matchedCat._id,
          brand: 'Elite Nonveg',
          shortDescription: clean.shortDescription || `Fresh ${clean.name.trim()} — hygienically cut & cold-packed.`,
          description: clean.description || `Premium ${clean.name.trim()} delivered fresh across Hyderabad.`,
          status: apiStatus,
          primaryImage: { url: validImageUrl, alt: clean.name.trim() },
          gallery: galleryPayload,
          variants: [
            { ...toVariant(clean, null, clean.sku), isDefault: true },
            ...(clean.otherPacks || []).map((p) => toVariant(p, null, packSku(clean.sku, p.weight))),
          ],
          cuttingRules: (clean.cuttingRules || [])
            .filter((rule) => rule.cuttingStyleId)
            .map(({ cuttingStyleId, name, extraChargePaise, prepMinutes, isAvailable }) => ({
              cuttingStyleId,
              name,
              extraChargePaise,
              prepMinutes,
              isAvailable,
            })),
        }),
      });
      addAuditLog(`Product ${clean.sku}`, 'Created', `${clean.name} (₹${clean.price})`);
      notify(`Published "${clean.name}" live to MongoDB & Storefront!`);
      await refreshLiveData();
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Product creation failed', 'error');
      return false;
    }
  };

  // 1-Click Stock Adjustment right from Catalog table -> MongoDB
  const quickAdjustProductStock = async (product, delta) => {
    const nextStock = Math.max(0, Number(product.stock || 0) + delta);
    setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p)));
    if (!product._id) {
      notify(`Updated stock of ${product.name} to ${nextStock}`);
      return;
    }
    const existingVariants =
      Array.isArray(product.rawVariants) && product.rawVariants.length > 0
        ? product.rawVariants.map((v, i) => (i === mainVariantIndex(product.rawVariants) ? { ...v, stockQty: nextStock } : v))
        : undefined;
    try {
      await apiRequest(`/products/${product._id}`, {
        method: 'PUT',
        body: JSON.stringify(existingVariants ? { variants: existingVariants } : {}),
      });
      notify(`${product.name} stock → ${nextStock} synced live`);
      refreshLiveData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Stock sync failed', 'error');
      refreshLiveData();
    }
  };

  // 1-Click Product Active/Inactive Toggle -> MongoDB
  const toggleProductStatus = async (product) => {
    const nextActive = product.status !== 'Active';
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, status: nextActive ? 'Active' : 'Inactive' } : p))
    );
    if (!product._id) return;
    try {
      await apiRequest(`/products/${product._id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextActive ? 'ACTIVE' : 'INACTIVE' }),
      });
      notify(`${product.name} is now ${nextActive ? 'Active on Storefront' : 'Hidden / Inactive'}`);
      refreshLiveData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status toggle failed', 'error');
      refreshLiveData();
    }
  };

  const deleteProductOnBackend = async (product) => {
    if (!product._id) {
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      notify(`Removed ${product.name}`);
      return;
    }
    try {
      await apiRequest(`/products/${product._id}`, { method: 'DELETE' });
      notify(`Archived "${product.name}" from Storefront`);
      await refreshLiveData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  // Upload real image binary to backend (/api/v1/media/upload) -> returns clean /uploads/<file> URL
  const uploadImageFile = async (file, folder = 'products') => {
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file'));
        reader.readAsDataURL(file);
      });
      const res = await apiRequest('/media/upload', {
        method: 'POST',
        body: JSON.stringify({
          dataUrl,
          filename: file.name.replace(/\.[^.]+$/, ''),
          folder,
          alt: file.name,
        }),
      });
      const uploadedUrl = res?.data?.url;
      if (uploadedUrl) {
        notify(`Image uploaded & saved (${file.name})`);
        return uploadedUrl;
      }
      throw new Error('Upload succeeded without URL');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed', 'error');
      return null;
    }
  };

  // Replace or delete a Product's primary image directly from the table
  const updateProductImageOnBackend = async (product, newUrl) => {
    const nextUrl = newUrl || '/image/chicken.png';
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? { ...p, image: newUrl, img: newUrl, images: [newUrl, ...(p.images || []).slice(1)] }
          : p
      )
    );
    if (!product._id) return true;
    try {
      await apiRequest(`/products/${product._id}`, {
        method: 'PUT',
        body: JSON.stringify({
          primaryImage: { url: nextUrl, alt: product.name || 'Product' },
        }),
      });
      notify(newUrl ? `Updated photo for "${product.name}"` : `Removed custom photo for "${product.name}"`);
      refreshLiveData();
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Photo update failed', 'error');
      refreshLiveData();
      return false;
    }
  };

  const reconcileRiderCod = async (riderId) => {
    try {
      const res = await apiRequest(`/riders/${riderId}/reconcile-cod`, { method: 'PATCH' });
      notify(res?.message || 'Rider COD cash reconciled');
      await refreshLiveData();
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'COD reconciliation failed', 'error');
      return false;
    }
  };

  const toggleRiderAvailability = async (riderId, isAvailable) => {
    try {
      await apiRequest(`/riders/${riderId}/toggle`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable }),
      });
      notify(`Rider marked ${isAvailable ? 'Online' : 'Offline'}`);
      await refreshLiveData();
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Rider toggle failed', 'error');
      return false;
    }
  };

  const createCouponOnBackend = async (coupon) => {
    try {
      await apiRequest('/marketing/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: String(coupon.code || '').toUpperCase().trim(),
          title: coupon.title,
          discountType: coupon.type,
          discountValue: coupon.type === 'FREE_DELIVERY' ? 0 : Number(coupon.value),
          minOrderPaise: Math.round((Number(coupon.minCart) || 0) * 100),
          ...(coupon.type === 'PERCENTAGE' && Number(coupon.cap) > 0
            ? { maxDiscountPaise: Math.round(Number(coupon.cap) * 100) }
            : {}),
          isActive: true,
        }),
      });
      notify(`Coupon ${String(coupon.code || '').toUpperCase()} live for Storefront Checkout!`);
      await refreshLiveData();
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Coupon creation failed', 'error');
      return false;
    }
  };

  const setCouponActive = async (coupon, isActive) => {
    if (!coupon._id) {
      notify('This is a sample coupon and is not saved.', 'error');
      return;
    }
    try {
      await apiRequest(`/marketing/coupons/${coupon._id}`, { method: 'PATCH', body: JSON.stringify({ isActive }) });
      notify(`Coupon ${coupon.code} ${isActive ? 'is live on the website' : 'is paused'}`);
      await refreshLiveData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Coupon update failed', 'error');
    }
  };

  const groceryProducts = useMemo(() => (products || []).filter((p) => isGroceryCategoryName(p.category)), [products]);
  const groceryOrders = useMemo(() => (orders || []).filter((o) => o.department === 'GROCERY'), [orders]);
  const meatOrders = useMemo(() => (orders || []).filter((o) => o.department !== 'GROCERY'), [orders]);

  // Universal Live Operational Alerts Feed for Top Header Notification Bell
  const liveAlerts = useMemo(() => {
    const items = [];
    (orders || [])
      .filter((o) => o.status === 'New Order' || o.status === 'New')
      .slice(0, 5)
      .forEach((o) => {
        items.push({
          id: `ord-${o.id}`,
          severity: 'high',
          kind: 'order',
          title: `New Order ${o.id} · ₹${o.amount}`,
          subtitle: `${o.customer} — ${o.item}`,
          orderId: o.id,
          module: 'orders',
        });
      });

    (tickets || [])
      .filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS')
      .slice(0, 4)
      .forEach((t) => {
        items.push({
          id: `tkt-${t._id || t.ticketNumber}`,
          severity: 'high',
          kind: 'ticket',
          title: `Support Ticket ${t.ticketNumber || ''}`,
          subtitle: `${t.customerName || 'Customer'}: ${t.subject}`,
          module: 'tickets',
        });
      });

    (riderApps || [])
      .filter((a) => a.status === 'PENDING')
      .slice(0, 3)
      .forEach((a) => {
        items.push({
          id: `app-${a._id}`,
          severity: 'medium',
          kind: 'rider',
          title: `Rider Application: ${a.fullName}`,
          subtitle: `${a.city || 'Hyderabad'} · ${a.vehicleType || 'Bike'} awaiting KYC review`,
          module: 'delivery',
        });
      });

    const lowStock = (products || []).filter((p) => Number(p.stock) <= Number(p.threshold || 10));
    if (lowStock.length > 0) {
      items.push({
        id: 'low-stock-summary',
        severity: 'medium',
        kind: 'inventory',
        title: `${lowStock.length} SKU(s) Low on Stock`,
        subtitle: lowStock.slice(0, 2).map((p) => `${p.name} (${p.stock} left)`).join(', '),
        module: 'cms',
        tab: 'products',
      });
    }

    const pendingApps = (approvals || []).filter((a) => String(a.status || '').includes('Pending'));
    if (pendingApps.length > 0) {
      items.push({
        id: 'approvals-summary',
        severity: 'low',
        kind: 'approval',
        title: `${pendingApps.length} Owner Approval(s) Pending`,
        subtitle: pendingApps[0]?.title || 'Review governance queue',
        module: 'rbac',
      });
    }
    return items;
  }, [orders, tickets, riderApps, products, approvals]);

  // ==================== RAZORPAY RECON APIS ====================
  const fetchRazorpayRecon = useCallback(async () => {
    const res = await apiRequest('/payments/recon');
    return res?.data || null;
  }, []);

  const syncRazorpayOrder = useCallback(async (orderId) => {
    const res = await apiRequest(`/payments/recon/${orderId}/sync`, { method: 'POST' });
    await refreshLiveData();
    notify(res?.message || 'Razorpay status synced');
    return res;
  }, [notify, refreshLiveData]);

  const reconcileOrderPayment = useCallback(async (orderId, action = 'MARK_PAID', referenceNote = '') => {
    const res = await apiRequest(`/payments/recon/${orderId}/reconcile`, {
      method: 'POST',
      body: JSON.stringify({ action, referenceNote }),
    });
    await refreshLiveData();
    notify(res?.message || 'Payment reconciled');
    return res;
  }, [notify, refreshLiveData]);

  const initiateOrderRefund = useCallback(async (orderId, amountRupees, reason) => {
    const res = await apiRequest('/payments/refunds', {
      method: 'POST',
      body: JSON.stringify({
        orderId,
        amountPaise: Math.round(Number(amountRupees || 0) * 100),
        reason: reason || 'Customer requested refund',
      }),
    });
    await refreshLiveData();
    notify(res?.message || 'Refund initiated');
    return res;
  }, [notify, refreshLiveData]);

  // ==================== SUPER ADMIN VAULT, MAPS & SYSTEM SETTINGS ====================
  const fetchVaultOverview = useCallback(async () => {
    const res = await apiRequest('/admin/vault');
    return res?.data || { providers: [], customCredentials: [] };
  }, []);

  const revealVaultProvider = useCallback(async (provider) => {
    const res = await apiRequest(`/admin/vault/${encodeURIComponent(provider)}/reveal`, { method: 'POST' });
    return res?.data?.fields || {};
  }, []);

  const saveVaultProvider = useCallback(async (provider, payload) => {
    const res = await apiRequest(`/admin/vault/${encodeURIComponent(provider)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    notify(res?.message || `${provider} credentials saved`);
    return res?.data || null;
  }, [notify]);

  const deleteVaultProvider = useCallback(async (provider, mode = 'revert') => {
    const res = await apiRequest(`/admin/vault/${encodeURIComponent(provider)}?mode=${mode}`, { method: 'DELETE' });
    notify(res?.message || `${provider} credentials updated`);
    return res?.data || null;
  }, [notify]);

  const testVaultProvider = useCallback(async (provider) => {
    const res = await apiRequest(`/admin/vault/${encodeURIComponent(provider)}/test`, { method: 'POST' });
    const data = res?.data;
    notify(data?.message || `${provider} checked`, data?.ok ? 'success' : 'error');
    return data || null;
  }, [notify]);

  const saveCustomVaultCredential = useCallback(async (payload) => {
    const res = await apiRequest('/admin/vault/custom', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notify(res?.message || 'Custom credential saved');
    return res?.data || null;
  }, [notify]);

  const revealCustomVaultCredential = useCallback(async (id) => {
    const res = await apiRequest(`/admin/vault/custom/${encodeURIComponent(id)}/reveal`, { method: 'POST' });
    return res?.data?.value ?? '';
  }, []);

  const deleteCustomVaultCredential = useCallback(async (id) => {
    const res = await apiRequest(`/admin/vault/custom/${encodeURIComponent(id)}`, { method: 'DELETE' });
    notify(res?.message || 'Custom credential deleted');
    return res;
  }, [notify]);

  const fetchSystemSettings = useCallback(async () => {
    const res = await apiRequest('/settings');
    return res?.data || [];
  }, []);

  const saveSystemSetting = useCallback(async (key, value, category = 'GENERAL') => {
    const res = await apiRequest(`/settings/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value, category }),
    });
    notify(`Setting ${key} saved`);
    return res?.data || null;
  }, [notify]);

  const deleteSystemSetting = useCallback(async (key) => {
    const res = await apiRequest(`/settings/${encodeURIComponent(key)}`, { method: 'DELETE' });
    notify(res?.message || `Setting ${key} deleted`);
    return res;
  }, [notify]);

  const fetchFleet = useCallback(async () => (await apiRequest('/maps/fleet')).data, []);

  const fetchPublicMapConfig = useCallback(async () => {
    const res = await apiRequest('/maps/config');
    return res?.data || null;
  }, []);

  const fetchEnvVariables = useCallback(async () => {
    const res = await apiRequest('/admin/env');
    return res?.data || { filePath: '.env', items: [] };
  }, []);

  const revealEnvVariable = useCallback(async (key) => {
    const res = await apiRequest('/admin/env/reveal', {
      method: 'POST',
      body: JSON.stringify({ key }),
    });
    return res?.data?.value ?? '';
  }, []);

  const saveEnvVariable = useCallback(async (key, value) => {
    const res = await apiRequest('/admin/env', {
      method: 'PUT',
      body: JSON.stringify({ key, value }),
    });
    notify(res?.message || `${key} saved to .env`);
    return res?.data || null;
  }, [notify]);

  const deleteEnvVariable = useCallback(async (key, mode = 'clear') => {
    const res = await apiRequest(`/admin/env/${encodeURIComponent(key)}?mode=${mode}`, { method: 'DELETE' });
    notify(res?.message || `${key} updated`);
    return res?.data || null;
  }, [notify]);

  // ==================== VISITOR ANALYTICS & RETARGETING ====================
  const fetchVisitorAnalytics = useCallback(async () => {
    const res = await apiRequest('/analytics/visitors');
    return res?.data || null;
  }, []);

  const fetchRetargetingAudiences = useCallback(async () => {
    const res = await apiRequest('/analytics/retargeting');
    return res?.data?.audiences || [];
  }, []);

  const syncRetargetingAudience = useCallback(async (payload) => {
    const res = await apiRequest('/analytics/retargeting/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notify(res?.message || 'Retargeting audience synced');
    return res?.data || null;
  }, [notify]);

  const reviewRiderApp = async (appId, status, reviewNote = '', riderPassword = '') => {
    try {
      const res = await apiRequest(`/riders/applications/${appId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reviewNote, ...(riderPassword ? { riderPassword } : {}) }),
      });
      notify(res?.message || `Rider application ${status.toLowerCase()}!`);
      await refreshLiveData();
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to review application', 'error');
      return false;
    }
  };

  const updateHoldState = (holdId, newState) => {
    setHolds((prev) =>
      prev.map((h) => {
        if (h.id === holdId) {
          addAuditLog(`Hold ${h.target}`, h.state, newState);
          return { ...h, state: newState };
        }
        return h;
      })
    );
    notify(`Hold status updated to ${newState}`);
  };

  const handleApproval = async (approvalId, decision) => {
    const target = approvals.find((a) => a.id === approvalId || a._id === approvalId);
    setApprovals((prev) =>
      prev.map((a) => (a.id === approvalId ? { ...a, status: decision } : a))
    );
    if (target?._id) {
      await apiRequest(`/admin/approvals/${target._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: decision.toUpperCase() }),
      }).catch(() => {});
    }
    notify(`Request ${approvalId} ${decision.toLowerCase()}`);
  };

  const exportJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      products,
      orders,
      riders,
      tickets,
      holds,
      coupons,
      waFlows,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'elite-nonveg-admin-backup.json';
    a.click();
    notify('Exported full Admin JSON backup');
  };

  return (
    <AdminContext.Provider
      value={{
        authUser,
        authChecked,
        loginAdmin,
        logoutAdmin,
        syncing,
        liveConnected,
        lastSyncedAt,
        refreshLiveData,
        soundEnabled,
        setSoundEnabled,
        liveAlerts,
        realtimeNotifications,
        unreadNotifCount,
        adminPushEnabled,
        enableAdminPush,
        markNotificationRead,
        markAllNotificationsRead,
        sendPushBroadcast,
        inspectedOrderId,
        openOrderInspector,
        closeOrderInspector,
        activeRole,
        setActiveRole,
        roleObj,
        activeModule,
        setActiveModule,
        openModule,
        allowed,
        can,
        products,
        setProducts,
        groceryProducts,
        dbCategories,
        dbDeliveryZones,
        dbCuttingStyles,
        saveProductToBackend,
        quickAdjustProductStock,
        toggleProductStatus,
        deleteProductOnBackend,
        uploadImageFile,
        updateProductImageOnBackend,
        setDbDeliveryZones,
        orders,
        setOrders,
        groceryOrders,
        meatOrders,
        riders,
        riderApps,
        reconcileRiderCod,
        toggleRiderAvailability,
        tickets,
        setTickets,
        updateOrderStatus,
        answerOrder,
        advanceOrderStage,
        assignRiderToOrder,
        fetchRazorpayRecon,
        syncRazorpayOrder,
        reconcileOrderPayment,
        initiateOrderRefund,
        fetchVaultOverview,
        revealVaultProvider,
        saveVaultProvider,
        deleteVaultProvider,
        testVaultProvider,
        saveCustomVaultCredential,
        revealCustomVaultCredential,
        deleteCustomVaultCredential,
        fetchSystemSettings,
        saveSystemSetting,
        deleteSystemSetting,
        fetchPublicMapConfig,
        fetchFleet,
        fetchEnvVariables,
        revealEnvVariable,
        saveEnvVariable,
        deleteEnvVariable,
        fetchVisitorAnalytics,
        fetchRetargetingAudiences,
        syncRetargetingAudience,
        reviewRiderApp,
        createCouponOnBackend,
        setCouponActive,
        holds,
        setHolds,
        updateHoldState,
        approvals,
        handleApproval,
        auditLogs,
        addAuditLog,
        coupons,
        setCoupons,
        waFlows,
        setWaFlows,
        exportJsonBackup,
        toast,
        notify,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  return useContext(AdminContext);
}
