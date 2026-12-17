'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Bike,
  CheckCircle2,
  Download,
  History,
  IndianRupee,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  PackageCheck,
  Phone,
  Power,
  Radar,
  RefreshCw,
  Truck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatINR } from '@elite/constants';
import { Badge, Button, Card, Modal } from '@elite/ui';
import { attachRiderForegroundPush, playRiderDispatchChime, registerRiderPushToken } from '../lib/riderRealtime';
import { riderNative } from '../lib/riderNative';
import { readToken, renewLogin, riderApi, saveToken } from '../lib/riderSession';
import { useRiderLocation, type GpsState, type TripProgress } from '../lib/useRiderLocation';
import RiderTripMap, { type TripOrder } from '../components/RiderTripMap';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const GPS_LABEL: Record<GpsState, string> = {
  off: 'GPS off',
  searching: 'Finding GPS...',
  live: 'GPS live',
  denied: 'GPS blocked',
  unsupported: 'No GPS',
  noSignal: 'Weak GPS',
  notSent: 'No internet',
};

interface RiderOrderItem {
  productName: string;
  weightLabel?: string;
  cuttingStyleName?: string;
  quantity: number;
}

interface RiderOrder extends TripOrder {
  customerPhone: string;
  paymentMethod: string;
  paymentStatus?: string;
  totalPaise: number;
  codCollectedPaise?: number;
  deliverySlotLabel: string;
  customerNotes?: string;
  items?: RiderOrderItem[];
  updatedAt?: string;
}

interface RiderProfile {
  fullName: string;
  phone: string;
  city: string;
  vehicleNumber: string;
  isAvailable: boolean;
  stats?: {
    totalDeliveries: number;
    onTimeDeliveries?: number;
    failedDeliveries?: number;
    pendingCodPaise: number;
  };
}

export default function RiderDashboardPage() {
  const [token, setToken] = useState<string | null>(null);
  const [loginChecked, setLoginChecked] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rider, setRider] = useState<RiderProfile | null>(null);
  const [available, setAvailable] = useState(true);
  const [orders, setOrders] = useState<RiderOrder[]>([]);
  const [currentOrderId, setCurrentOrderId] = useState<string | null>(null);
  const [otpByOrder, setOtpByOrder] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<'ACTIVE' | 'DONE' | 'EARNINGS'>('ACTIVE');
  const [failModalOrder, setFailModalOrder] = useState<RiderOrder | null>(null);
  const [failReason, setFailReason] = useState('Customer unreachable on phone');
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isAndroidApp, setIsAndroidApp] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [sseLive, setSseLive] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Array<{ _id: string; title: string; body: string; createdAt?: string; readAt?: string; orderNumber?: string }>>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushReady, setPushReady] = useState(false);

  const soundRef = useRef(soundEnabled);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await riderApi.get<{ notifications: typeof notifications; unreadCount: number }>('/notifications/feed?role=rider');
      if (res.data?.notifications) {
        setNotifications(res.data.notifications);
        setUnreadCount(Number(res.data.unreadCount || 0));
      }
    } catch {
      // ignore offline
    }
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const res = await riderApi.get<{ rider: RiderProfile | null; orders: RiderOrder[]; currentOrderId: string | null }>('/riders/my-orders');
      if (res.data?.rider) {
        setRider(res.data.rider);
        setAvailable(res.data.rider.isAvailable);
      }
      setOrders(res.data?.orders || []);
      setCurrentOrderId(res.data?.currentOrderId || null);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to load assigned deliveries');
    }
  }, []);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    setIsAndroidApp(Boolean(riderNative()));
    if (riderNative() || window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }
    const win = window as unknown as { __eliteRiderInstallPrompt?: BeforeInstallPromptEvent | null };
    if (win.__eliteRiderInstallPrompt) {
      setInstallPrompt(win.__eliteRiderInstallPrompt);
    }
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      win.__eliteRiderInstallPrompt = e as BeforeInstallPromptEvent;
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onEarlyReady = () => {
      if (win.__eliteRiderInstallPrompt) setInstallPrompt(win.__eliteRiderInstallPrompt);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      win.__eliteRiderInstallPrompt = null;
      setInstallPrompt(null);
      setInstallModalOpen(false);
      setMsg('Elite Rider App installed!');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('elite-rider-pwa-ready', onEarlyReady);
    window.addEventListener('appinstalled', onAppInstalled);

    const onSignedOut = () => setToken(null);
    window.addEventListener('elite:rider-signed-out', onSignedOut);
    // The login lasts 7 days, also when Android closed the app in between.
    renewLogin()
      .catch(readToken)
      .then((saved) => {
        setToken(saved);
        if (saved) void loadOrders();
      })
      .finally(() => setLoginChecked(true));
    return () => {
      window.removeEventListener('elite:rider-signed-out', onSignedOut);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('elite-rider-pwa-ready', onEarlyReady);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [loadOrders]);

  // Real-time SSE Notification Stream + Push Subscription + 30s backup sync
  useEffect(() => {
    if (!token) {
      setSseLive(false);
      return;
    }
    loadNotifications();

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      registerRiderPushToken(token, false, undefined, rider?.phone).then((r) => {
        if (r.token) setPushReady(true);
      });
    }
    attachRiderForegroundPush(({ title, body }) => {
      if (soundRef.current) playRiderDispatchChime();
      setMsg(`${title}: ${body}`);
      loadOrders();
      loadNotifications();
    });

    let retry = 0;
    let wasInterrupted = false;
    const es = new EventSource(`/api/v1/notifications/stream?role=rider&token=${encodeURIComponent(token)}`);
    es.addEventListener('connected', () => {
      setSseLive(true);
      if (wasInterrupted) loadOrders(); // A new delivery may have arrived in between
      wasInterrupted = false;
    });
    es.addEventListener('order:updated', () => {
      if (soundRef.current) playRiderDispatchChime();
      loadOrders();
      loadNotifications();
    });
    es.addEventListener('notification:new', (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        const p = parsed?.payload;
        if (p?.title) {
          if (soundRef.current && p.sound !== false) playRiderDispatchChime();
          setMsg(`${p.title} — ${p.body || ''}`);
          void riderNative()?.alert({ title: p.title, body: p.body || '' });
          setNotifications((prev) => [p, ...prev.filter((x) => x._id !== p._id)].slice(0, 30));
          setUnreadCount((c) => c + 1);
          loadOrders();
        }
      } catch {
        // ignore malformed frame
      }
    });
    es.onerror = () => {
      wasInterrupted = true;
      setSseLive(false);
      // While it is only interrupted the browser reconnects by itself. Closed means the token was refused.
      if (es.readyState !== EventSource.CLOSED || retry) return;
      retry = window.setTimeout(() => {
        renewLogin()
          .then((fresh) => fresh && setToken(fresh))
          .catch(() => {
            retry = 0;
          });
      }, 5000);
    };

    const timer = window.setInterval(() => {
      loadOrders();
      loadNotifications();
    }, 30000);
    return () => {
      es.close();
      window.clearTimeout(retry);
      setSseLive(false);
      window.clearInterval(timer);
    };
  }, [token, rider?.phone, loadOrders, loadNotifications]);

  // Live position: exact during a delivery, rough while waiting, never while Offline
  const trips = orders.filter((o) => o.status === 'OUT_FOR_DELIVERY');
  const applyProgress = useCallback((trip: TripProgress) => {
    setOrders((prev) => prev.map((o) => (o.orderNumber === trip.orderNumber ? { ...o, tracking: { ...o.tracking, ...trip } } : o)));
  }, []);
  const gps = useRiderLocation({
    isSignedIn: Boolean(token),
    isReady: loginChecked && (!token || rider !== null),
    isOnline: available,
    isOnTrip: trips.length > 0,
    onProgress: applyProgress,
  });

  async function startNavigation(order: TripOrder) {
    if (order.status !== 'OUT_FOR_DELIVERY' || currentOrderId === order._id) return;
    setCurrentOrderId(order._id);
    await riderApi.post(`/riders/navigate/${order._id}`, {}).catch(() => {});
    await loadOrders();
  }

  async function triggerInstall() {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setInstallPrompt(null);
      return;
    }
    setInstallModalOpen(true);
  }

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setLoading(true);
    try {
      const res = await riderApi.login(email, password);
      if (res.data?.accessToken) {
        saveToken(res.data.accessToken);
        setToken(res.data.accessToken);
        await loadOrders();
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  async function toggleAvailability() {
    const next = !available;
    setAvailable(next);
    try {
      await riderApi.patch('/riders/availability', { isAvailable: next });
      setMsg(next ? 'You are now ONLINE for deliveries' : 'You are now OFFLINE');
    } catch {
      setAvailable(!next);
    }
  }

  async function acceptOrder(order: RiderOrder) {
    setBusyId(order._id);
    try {
      await riderApi.post(`/riders/accept/${order._id}`, {});
      setMsg(`Accepted order #${order.orderNumber} — head to hub for chilled pickup.`);
      await loadOrders();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not accept order');
    } finally {
      setBusyId(null);
    }
  }

  async function pickupOrder(order: RiderOrder) {
    setBusyId(order._id);
    try {
      await riderApi.post(`/riders/pickup/${order._id}`, {});
      setMsg(`Order #${order.orderNumber} picked up — OUT FOR DELIVERY!`);
      await loadOrders();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Pickup confirmation failed');
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelivery(order: RiderOrder) {
    setBusyId(order._id);
    try {
      await riderApi.post(`/riders/confirm-delivery/${order._id}`, {
        deliveryOtp: otpByOrder[order._id] || '',
        codCollectedPaise: order.paymentMethod === 'COD' ? order.totalPaise : 0,
      });
      setMsg(`Order #${order.orderNumber} delivered & POD OTP verified!`);
      await loadOrders();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Delivery confirmation failed');
    } finally {
      setBusyId(null);
    }
  }

  async function reportFailedDelivery() {
    if (!failModalOrder) return;
    setBusyId(failModalOrder._id);
    try {
      await riderApi.post(`/riders/fail-delivery/${failModalOrder._id}`, { reason: failReason });
      setMsg(`Reported delivery issue on #${failModalOrder.orderNumber}`);
      setFailModalOrder(null);
      await loadOrders();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not report delivery failure');
    } finally {
      setBusyId(null);
    }
  }

  async function handoverCod() {
    try {
      await riderApi.post('/riders/handover-cod', {});
      setMsg('Hub informed. Your COD balance clears once staff confirm the cash.');
      await loadOrders();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'COD handover update failed');
    }
  }

  function logout() {
    void riderApi.logout();
    saveToken(null);
    setToken(null);
    setRider(null);
    setOrders([]);
  }

  if (!loginChecked) {
    return <div className="flex min-h-screen items-center justify-center bg-[#141518] text-sm font-bold text-white">Loading...</div>;
  }

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#141518] p-4">
        <Card className="w-full max-w-sm p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D32323] text-white">
                <Bike className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-base font-extrabold">Elite Rider Partner</h1>
                <p className="text-xs text-[#64748B]">Full Delivery App · Offline PWA</p>
              </div>
            </div>
            {!isInstalled && (
              <button
                type="button"
                onClick={triggerInstall}
                className="inline-flex items-center gap-1 rounded-xl border border-[#FECACA] bg-[#FFF1F1] px-2.5 py-1.5 text-xs font-bold text-[#D32323] hover:bg-[#D32323] hover:text-white transition cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Install
              </button>
            )}
          </div>
          <form onSubmit={login} className="space-y-3">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Rider Email" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-2 text-sm" />
            {msg && <p className="text-xs font-medium text-[#B91C1C]">{msg}</p>}
            <Button type="submit" loading={loading} className="w-full">Sign In as Rider</Button>
          </form>
        </Card>
        <Modal open={installModalOpen} onClose={() => setInstallModalOpen(false)} title="Install Elite Rider App" size="md">
          <div className="space-y-3 text-xs text-[#22242A]">
            <p className="text-[#64748B]">Install the Rider Partner PWA on your phone for 1-tap access, offline resilience, and full-screen delivery navigation.</p>
            <ul className="list-disc pl-4 space-y-1.5 rounded-xl bg-[#F6F7F9] border border-[#E2E6EC] p-3.5">
              <li><strong>Android / Chrome / Edge:</strong> Tap browser menu (⋮) → <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
              <li><strong>iPhone (Safari):</strong> Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.</li>
            </ul>
          </div>
        </Modal>
      </div>
    );
  }

  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED', 'REFUNDED', 'DELIVERY_FAILED'].includes(o.status));
  const currentStop =
    trips.find((o) => o._id === currentOrderId) ||
    trips[0] ||
    activeOrders.find((o) => o.status === 'RIDER_ASSIGNED');
  const doneOrders = orders.filter((o) => ['DELIVERED', 'DELIVERY_FAILED'].includes(o.status));
  const deliveredCount = orders.filter((o) => o.status === 'DELIVERED').length;
  const codInHandPaise =
    rider?.stats?.pendingCodPaise ??
    orders
      .filter((o) => o.status === 'DELIVERED' && o.paymentMethod === 'COD')
      .reduce((s, o) => s + (o.codCollectedPaise || o.totalPaise || 0), 0);
  const estimatedEarningsPaise = Math.max(deliveredCount, rider?.stats?.totalDeliveries || 0) * 4500;

  return (
    <div className="mx-auto max-w-md min-h-screen bg-[#F6F7F9] pb-24">
      {/* Top App Bar */}
      <header className="sticky top-0 z-20 bg-[#141518] px-4 py-3 text-white shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D32323] text-white shrink-0">
              <Bike className="h-4 w-4" />
            </span>
            <div className="truncate">
              <div className="font-extrabold text-sm leading-none">ELITE RIDER</div>
              {rider && <div className="text-[10px] text-slate-400 mt-0.5 truncate">{rider.fullName} · {rider.vehicleNumber}</div>}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isInstalled && (
              <button
                onClick={triggerInstall}
                className="inline-flex items-center gap-1 rounded-full bg-[#D32323] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#A91818] cursor-pointer"
              >
                <Download className="h-3 w-3" /> Install
              </button>
            )}
            <button
              onClick={toggleAvailability}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                available ? 'bg-[#136F3A] text-white' : 'bg-slate-600 text-slate-200'
              }`}
            >
              <Power className="h-3 w-3" /> {available ? 'Online' : 'Offline'}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="rounded-lg p-1.5 text-slate-300 hover:text-white cursor-pointer"
              title={soundEnabled ? 'Dispatch Chime ON' : 'Muted'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-lg p-1.5 text-slate-200 hover:bg-white/10 cursor-pointer"
                aria-label="Rider Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D32323] px-1 text-[9px] font-black text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 z-40 w-80 rounded-2xl border border-slate-200 bg-white text-[#141518] shadow-2xl overflow-hidden">
                    <div className="flex items-center justify-between bg-slate-50 border-b border-slate-100 px-3.5 py-2.5">
                      <span className="text-xs font-extrabold">Rider Alerts ({unreadCount} unread)</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await riderApi.post('/notifications/read-all', { role: 'RIDER' }).catch(() => {});
                          setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
                          setUnreadCount(0);
                        }}
                        className="text-[10px] font-bold text-[#D32323] hover:underline cursor-pointer"
                      >
                        Mark All Read
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400">No dispatch alerts yet</div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n._id}
                            onClick={async () => {
                              if (!n.readAt) {
                                riderApi.patch(`/notifications/${n._id}/read`, {}).catch(() => {});
                                setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, readAt: new Date().toISOString() } : x)));
                                setUnreadCount((c) => Math.max(0, c - 1));
                              }
                              setTab('ACTIVE');
                              setNotifOpen(false);
                            }}
                            className={`p-3 cursor-pointer hover:bg-slate-50 ${!n.readAt ? 'bg-rose-50/50' : ''}`}
                          >
                            <div className="text-xs font-bold text-[#141518]">{n.title}</div>
                            <div className="text-[11px] text-slate-600 mt-0.5">{n.body}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            <button onClick={logout} aria-label="Sign out" className="rounded-lg p-1.5 text-slate-400 hover:text-white cursor-pointer">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live GPS + SSE Realtime Status + Push Bar */}
        <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-extrabold ${sseLive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${sseLive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              {sseLive ? 'LIVE' : 'CONNECTING'}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
                gps.state === 'live'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : gps.state === 'off' || gps.state === 'searching'
                    ? 'bg-white/10 text-slate-300'
                    : 'bg-red-600 text-white'
              }`}
            >
              <Radar className={`h-3 w-3 ${gps.state === 'live' ? 'animate-pulse' : ''}`} />
              {GPS_LABEL[gps.state]}
            </span>
            {!pushReady && !isAndroidApp && token && (
              <button
                type="button"
                onClick={async () => {
                  const res = await registerRiderPushToken(token, true, undefined, rider?.phone);
                  if (res.token) {
                    setPushReady(true);
                    setMsg('Background Push Alerts enabled for this Rider device!');
                  } else {
                    setMsg(res.reason || 'Push alerts updated');
                  }
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#D32323] px-2 py-0.5 font-bold text-white cursor-pointer"
              >
                <BellRing className="h-3 w-3" /> Push
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              loadOrders();
              loadNotifications();
            }}
            className="inline-flex items-center gap-1 text-slate-300 hover:text-white font-semibold cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" /> Sync
          </button>
        </div>
      </header>

      <main className="p-4 space-y-4">
        {msg && (
          <div className="rounded-xl bg-[#E7F7EE] border border-[#BBF7D0] px-3 py-2.5 text-xs font-semibold text-[#136F3A] flex items-center justify-between gap-2">
            <span>{msg}</span>
            <button onClick={() => setMsg('')} className="text-[10px] font-bold underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {(gps.state === 'denied' || gps.state === 'unsupported') && (
          <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-800">
            {gps.state === 'denied' && isAndroidApp ? (
              <>
                Location is blocked, so customers cannot see you. Open Permissions &gt; Location, choose &quot;Allow only while using the app&quot; and
                keep &quot;Use precise location&quot; on.
                <button type="button" onClick={() => void riderNative()?.openSettings()} className="mt-2 block rounded-lg bg-red-700 px-3 py-2 text-white">
                  Open settings
                </button>
              </>
            ) : gps.state === 'denied'
              ? 'Location is blocked, so customers cannot see you. Tap the lock icon next to the web address (or App info > Permissions > Location), choose Allow, then open the app again.'
              : 'This phone or browser does not share its location. Please open the app in Chrome.'}
          </div>
        )}
        {trips.length > 0 && !isAndroidApp && (
          <p className="rounded-xl bg-sky-50 px-3 py-2.5 text-xs font-semibold text-sky-900">
            Keep this app on the screen during the delivery. If you use Google Maps, come back here: the route stays open in a small window.
          </p>
        )}

        {/* 3-KPI Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <Card className="p-3 text-center">
            <div className="text-[10px] font-bold uppercase text-[#64748B]">Active</div>
            <div className="text-xl font-black text-[#D32323]">{activeOrders.length}</div>
          </Card>
          <Card className="p-3 text-center">
            <div className="text-[10px] font-bold uppercase text-[#64748B]">Delivered</div>
            <div className="text-xl font-black text-[#136F3A]">{deliveredCount}</div>
          </Card>
          <Card className="p-3 text-center">
            <div className="text-[10px] font-bold uppercase text-[#64748B]">COD Cash</div>
            <div className="text-base font-black text-[#141518] mt-0.5">{formatINR(codInHandPaise)}</div>
          </Card>
        </div>

        {/* ACTIVE DELIVERIES TAB */}
        {tab === 'ACTIVE' && (
          <div className="space-y-3">
            {currentStop && <RiderTripMap order={currentStop} position={gps.position} onNavigate={startNavigation} />}
            {activeOrders.length === 0 ? (
              <Card className="p-8 text-center text-xs text-[#64748B] space-y-2">
                <PackageCheck className="mx-auto h-9 w-9 text-[#64748B]" />
                <div className="font-bold text-sm text-[#141518]">No active deliveries right now</div>
                <p>Stay Online to receive new orders assigned from the Admin Order Board.</p>
              </Card>
            ) : (
              activeOrders.map((o) => {
                const cleanPhone = String(o.customerPhone || '').replace(/\D/g, '').slice(-10);
                const isCurrent = currentStop?._id === o._id;
                const isReadyToAccept = o.status === 'READY_FOR_DISPATCH';
                const isReadyToPickup = o.status === 'RIDER_ASSIGNED';
                const isOut = o.status === 'OUT_FOR_DELIVERY';

                return (
                  <Card key={o._id} className="p-4 space-y-3 border-l-4 border-l-[#D32323]">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-sm">#{o.orderNumber}</span>
                        <div className="text-[11px] text-[#64748B]">{o.deliverySlotLabel}</div>
                      </div>
                      <div className="flex gap-1.5">
                        <Badge tone={isOut ? 'amber' : 'blue'}>{o.status.replace(/_/g, ' ')}</Badge>
                        <Badge tone={o.paymentMethod === 'COD' ? 'red' : 'green'}>{o.paymentMethod}</Badge>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F6F7F9] p-3 text-xs space-y-1.5">
                      <div className="font-extrabold text-[#141518]">{o.customerName} · {o.customerPhone}</div>
                      <div className="flex items-start gap-1.5 text-[#64748B]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#D32323]" />
                        <span>{o.address?.line1 || 'Customer Address'}, {o.address?.city || 'Hyderabad'} {o.address?.pincode}</span>
                      </div>
                      {o.items && o.items.length > 0 && (
                        <div className="pt-1.5 border-t border-[#E2E6EC] space-y-0.5 text-[11px] text-[#141518]">
                          {o.items.map((it, idx) => (
                            <div key={idx}>• <strong>{it.quantity}×</strong> {it.productName} ({it.weightLabel || '500g'}) {it.cuttingStyleName ? `— ${it.cuttingStyleName}` : ''}</div>
                          ))}
                        </div>
                      )}
                      {o.customerNotes && (
                        <div className="text-[11px] text-[#9A5B00] bg-[#FFF5E5] rounded-lg px-2.5 py-1.5 font-semibold">
                          Note: {o.customerNotes}
                        </div>
                      )}
                    </div>

                    {/* Payment Collection Banner */}
                    <div className={`rounded-xl px-3 py-2 text-xs font-extrabold flex items-center justify-between ${
                      o.paymentMethod === 'COD' ? 'bg-amber-50 border border-amber-200 text-amber-900' : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    }`}>
                      <span>{o.paymentMethod === 'COD' ? 'Collect Cash on Delivery' : 'Already Paid Online'}</span>
                      <span className="text-sm">{formatINR(o.totalPaise)}</span>
                    </div>

                    {/* 1-Tap Communication & Navigation */}
                    <div className="grid grid-cols-3 gap-2">
                      <a
                        href={`tel:+91${cleanPhone}`}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E2E6EC] bg-white py-2 text-xs font-bold text-[#141518] hover:border-[#D32323]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#D32323]" /> Call
                      </a>
                      <a
                        href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hi ${o.customerName}, I am your Elite Nonveg rider arriving with Order #${o.orderNumber}.`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 py-2 text-xs font-bold text-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                      <button
                        type="button"
                        disabled={isCurrent || !isOut}
                        onClick={() => {
                          void startNavigation(o);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-sky-200 bg-sky-50 py-2 text-xs font-bold text-sky-700 disabled:opacity-50"
                      >
                        <Navigation className="h-3.5 w-3.5" /> {isCurrent ? 'On the map' : 'Go here next'}
                      </button>
                    </div>

                    {/* Step-by-Step Workflow Action */}
                    {isReadyToAccept && (
                      <Button onClick={() => acceptOrder(o)} loading={busyId === o._id} className="w-full">
                        <Truck className="h-4 w-4" /> Accept Delivery Assignment
                      </Button>
                    )}

                    {isReadyToPickup && (
                      <Button onClick={() => pickupOrder(o)} loading={busyId === o._id} className="w-full">
                        <PackageCheck className="h-4 w-4" /> Confirm Chilled Pickup &amp; Start Trip
                      </Button>
                    )}

                    {isOut && (
                      <div className="space-y-2 pt-1">
                        <div className="flex gap-2">
                          <input
                            placeholder="OTP from customer"
                            inputMode="numeric"
                            value={otpByOrder[o._id] || ''}
                            onChange={(e) => setOtpByOrder((m) => ({ ...m, [o._id]: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                            className="w-36 rounded-xl border border-[#E2E6EC] bg-white px-3 py-2 text-xs font-bold tracking-widest"
                          />
                          <Button onClick={() => confirmDelivery(o)} loading={busyId === o._id} className="flex-1">
                            <CheckCircle2 className="h-4 w-4" /> Confirm Delivery
                          </Button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFailModalOrder(o)}
                          className="w-full py-1.5 rounded-xl border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-50 inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" /> Report Delivery Issue / Customer Unavailable
                        </button>
                      </div>
                    )}
                  </Card>
                );
              })
            )}
          </div>
        )}

        {/* HISTORY TAB */}
        {tab === 'DONE' && (
          <div className="space-y-2.5">
            {doneOrders.length === 0 ? (
              <Card className="p-8 text-center text-xs text-[#64748B]">No completed deliveries yet.</Card>
            ) : (
              doneOrders.map((o) => (
                <Card key={o._id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-extrabold">#{o.orderNumber} · {o.customerName}</div>
                    <div className="text-[#64748B]">{o.address?.line1 || 'Hyderabad'} · {o.paymentMethod}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-extrabold text-sm">{formatINR(o.totalPaise)}</div>
                    <Badge tone={o.status === 'DELIVERED' ? 'green' : 'red'}>{o.status}</Badge>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {/* EARNINGS & COD HANDOVER TAB */}
        {tab === 'EARNINGS' && (
          <div className="space-y-4">
            <Card className="p-5 bg-[#141518] text-white space-y-3">
              <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">Estimated Delivery Earnings</div>
              <div className="text-3xl font-black text-emerald-400">{formatINR(estimatedEarningsPaise)}</div>
              <div className="text-xs text-slate-300">
                Total Completed: <strong>{Math.max(deliveredCount, rider?.stats?.totalDeliveries || 0)}</strong> trips · ₹45 base per chilled delivery
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-[#64748B]">Pending COD Cash to Hand Over</div>
                  <div className="text-2xl font-black text-[#D32323]">{formatINR(codInHandPaise)}</div>
                </div>
                <Badge tone={codInHandPaise > 0 ? 'amber' : 'green'}>{codInHandPaise > 0 ? 'DUE TO HUB' : 'SETTLED'}</Badge>
              </div>
              {codInHandPaise > 0 && (
                <Button onClick={handoverCod} className="w-full">
                  Tell Hub I Am Handing Over COD Cash
                </Button>
              )}
            </Card>

            <Card className="p-4 space-y-2.5 text-xs">
              <div className="font-extrabold text-sm text-[#141518]">Rider Hub Support &amp; SOS</div>
              <p className="text-[#64748B]">Need help with an address, cold-pack issue, or vehicle breakdown? Call Hyderabad Dispatch Desk immediately.</p>
              <div className="grid grid-cols-2 gap-2">
                <a href="tel:+919470040004" className="rounded-xl bg-[#D32323] text-white py-2.5 font-bold text-center">Call Dispatch</a>
                <a href="https://wa.me/918886522260" target="_blank" rel="noreferrer" className="rounded-xl bg-emerald-600 text-white py-2.5 font-bold text-center">Hub WhatsApp</a>
              </div>
            </Card>
          </div>
        )}
      </main>

      {/* Mobile App Bottom Tab Bar */}
      <nav className="fixed bottom-0 inset-x-0 mx-auto max-w-md z-30 bg-white border-t border-[#E2E6EC] grid grid-cols-3 h-16 shadow-[0_-4px_16px_rgba(20,21,24,0.08)]">
        <button
          onClick={() => setTab('ACTIVE')}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold cursor-pointer ${tab === 'ACTIVE' ? 'text-[#D32323]' : 'text-[#64748B]'}`}
        >
          <Truck className="h-5 w-5" />
          <span>Active ({activeOrders.length})</span>
        </button>
        <button
          onClick={() => setTab('DONE')}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold cursor-pointer ${tab === 'DONE' ? 'text-[#D32323]' : 'text-[#64748B]'}`}
        >
          <History className="h-5 w-5" />
          <span>History ({doneOrders.length})</span>
        </button>
        <button
          onClick={() => setTab('EARNINGS')}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold cursor-pointer ${tab === 'EARNINGS' ? 'text-[#D32323]' : 'text-[#64748B]'}`}
        >
          <IndianRupee className="h-5 w-5" />
          <span>Earnings &amp; COD</span>
        </button>
      </nav>

      {/* Failed Delivery Reason Modal */}
      <Modal open={Boolean(failModalOrder)} onClose={() => setFailModalOrder(null)} title={`Report Issue — #${failModalOrder?.orderNumber}`} size="md">
        <div className="space-y-3 text-xs">
          <p className="text-[#64748B]">Select the reason why this delivery could not be completed. Dispatch will be notified immediately.</p>
          <select
            value={failReason}
            onChange={(e) => setFailReason(e.target.value)}
            className="w-full rounded-xl border border-[#E2E6EC] px-3 py-2.5 text-xs font-bold"
          >
            <option>Customer unreachable on phone</option>
            <option>Address incomplete / gate closed</option>
            <option>Customer requested reschedule</option>
            <option>Customer refused order at doorstep</option>
          </select>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setFailModalOrder(null)} className="flex-1">Cancel</Button>
            <Button variant="danger" onClick={reportFailedDelivery} loading={busyId === failModalOrder?._id} className="flex-1">Submit Report</Button>
          </div>
        </div>
      </Modal>

      <Modal open={installModalOpen} onClose={() => setInstallModalOpen(false)} title="Install Elite Rider App" size="md">
        <div className="space-y-3 text-xs text-[#22242A]">
          <p className="text-[#64748B]">Install the Rider Partner PWA on your phone for 1-tap access, offline resilience, and full-screen delivery navigation.</p>
          <ul className="list-disc pl-4 space-y-1.5 rounded-xl bg-[#F6F7F9] border border-[#E2E6EC] p-3.5">
            <li><strong>Android / Chrome / Edge:</strong> Tap browser menu (⋮) → <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
            <li><strong>iPhone (Safari):</strong> Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.</li>
          </ul>
        </div>
      </Modal>
    </div>
  );
}
