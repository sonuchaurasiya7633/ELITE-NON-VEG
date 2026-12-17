'use client';
import React, { useEffect, useMemo, useState } from 'react';
import {
  isSeafoodCategory,
} from '../data/storefrontData';
import { lookupHyderabadPincode } from '../data/hyderabadPincodes';
import { useStore } from '../context/StoreContext';
import { customerFetch } from '../utils/customerAuth';
import FingerprintLogin from '../components/FingerprintLogin';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import GoogleMapWidget from '../components/GoogleMapWidget';

let razorpayScriptPromise = null;
function loadRazorpayCheckoutScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;
  razorpayScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[data-razorpay-checkout="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

const PAYMENT_KEY = 'elite_last_payment_method';
function readLastPaymentMethod() {
  try {
    return localStorage.getItem(PAYMENT_KEY) === 'cod' ? 'cod' : 'online';
  } catch {
    return 'online';
  }
}

const compactText = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export default function CheckoutPage() {
  const {
    cart,
    setCart,
    appliedCoupon,
    applyCoupon,
    clearCoupon,
    addresses,
    setAddresses,
    activeZone,
    zones,
    coupons,
    computeDiscount,
    enteredPincode,
    selectZoneByPincode,
    detectLiveLocation,
    user,
    authStatus,
    showGuest,
    applyServerQuote,
    completeOrder,
    setSelectedOrderId,
    navigate,
    trackEvent,
    notifyToast,
    getCmsSection,
  } = useStore();
  const ckSec = getCmsSection('checkout_header', {
    title: 'Fast Checkout',
    subtitle: '100% Fresh-Cut After Order • 0–4°C Chilled Delivery',
  });

  const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0] || null;
  const [selectedAddressId, setSelectedAddressId] = useState(defaultAddr?.id || 'new');
  const [editingAddress, setEditingAddress] = useState(!defaultAddr);
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [showMapPin, setShowMapPin] = useState(false);
  // The exact place of the customer. Null until they mark it: a guessed pin would send the rider to the wrong house.
  const [pin, setPin] = useState(null);
  const mapCenter = pin || { lat: 17.4126, lng: 78.4398 };

  const [name, setName] = useState(defaultAddr?.name || '');
  const [phone, setPhone] = useState(defaultAddr?.phone || '');
  const [street, setStreet] = useState(defaultAddr?.street || '');
  const [locality, setLocality] = useState(defaultAddr?.locality || activeZone?.activeLocality || activeZone?.name || 'Jubilee Hills');
  const [pincode, setPincode] = useState(defaultAddr?.pincode || enteredPincode || activeZone?.activePincode || '500033');
  const [note, setNote] = useState('');

  const [sameDaySlot, setSameDaySlot] = useState('Same-Day Express (Within 180 mins)');
  const [seafoodSlot, setSeafoodSlot] = useState('Tomorrow Morning (8:00 AM – 12:00 PM)');
  const isAfterTenPm = new Date().getHours() >= 22;
  const [paymentMethod, setPaymentMethod] = useState(readLastPaymentMethod);
  const [couponInput, setCouponInput] = useState('');
  const [placing, setPlacing] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  // The customer may sign in while this page is open.
  useEffect(() => {
    if (!user.isLoggedIn) return;
    setName((current) => current || user.name);
    setPhone((current) => current || user.phone);
  }, [user.isLoggedIn, user.name, user.phone]);

  const hasSeafood = useMemo(
    () => cart.some((item) => item.fulfilmentType === 'seafood_prebook' || isSeafoodCategory(item.category)),
    [cart]
  );
  // One order is one delivery: with fish in it, everything comes the next morning (the server decides the same).
  const isSameDay = !hasSeafood;

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + Number(item.price) * Number(item.qty || 1), 0), [cart]);
  const { discount, freeDelivery } = useMemo(() => computeDiscount(subtotal, appliedCoupon), [computeDiscount, subtotal, appliedCoupon]);
  const pinInfo = useMemo(() => lookupHyderabadPincode(pincode.trim()), [pincode]);
  const pincodeZone = useMemo(() => zones.find((z) => z.pincodes.includes(pincode.trim())), [pincode, zones]);
  const matchedZone = pincodeZone || activeZone;

  const deliveryFee =
    subtotal >= matchedZone.freeAbove || subtotal === 0 || freeDelivery ? 0 : matchedZone.deliveryFee;
  const finalTotal = Math.max(0, subtotal - discount + deliveryFee);
  // Stays the same when the customer retries the same cart, so the server never books it twice.
  const clientRequestId = useMemo(
    () => `${Date.now().toString(36)}-${Array.from(window.crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('')}`,
    [cart, appliedCoupon, pincode]
  );
  const totalSavings = discount + (deliveryFee === 0 && subtotal > 0 ? matchedZone.deliveryFee : 0);

  const handleSelectAddress = (addr) => {
    setSelectedAddressId(addr.id);
    setPin(addr.lat && addr.lng ? { lat: addr.lat, lng: addr.lng } : null);
    setEditingAddress(false);
    setName(addr.name);
    setPhone(addr.phone);
    setStreet(addr.street);
    setLocality(addr.locality);
    setPincode(addr.pincode);
    selectZoneByPincode(addr.pincode);
  };

  const handlePincodeChange = (val) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setPincode(clean);
    if (clean !== pincode) setPin(null); // Another area, so the old pin is wrong
    if (clean.length === 6) {
      const res = selectZoneByPincode(clean);
      if (res?.found && res.pinInfo?.locality) {
        setLocality(res.pinInfo.locality);
      }
    }
  };

  const updateCartQty = (idx, delta) => {
    setCart((prev) =>
      prev
        .map((item, i) => (i === idx ? { ...item, qty: (Number(item.qty) || 1) + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setPaymentError('');
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (name.trim().length < 2) {
      setEditingAddress(true);
      notifyToast('Please enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setEditingAddress(true);
      notifyToast('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (street.trim().length < 4) {
      setEditingAddress(true);
      notifyToast('Please enter your Flat / House No. & street address.');
      return;
    }
    if (zones.length === 0) {
      notifyToast('Prices are still loading. Please try again in a moment.');
      return;
    }
    if (!pincodeZone) {
      setEditingAddress(true);
      notifyToast(`Sorry, we do not deliver to ${pincode || 'this PIN code'} yet.`);
      return;
    }
    if (subtotal < matchedZone.minOrder) {
      notifyToast(`Minimum order for ${matchedZone.name} is ₹${matchedZone.minOrder}.`);
      return;
    }

    setPlacing(true);
    selectZoneByPincode(pincode.trim());
    trackEvent('add_shipping_info', { pincode: pincode.trim(), zone: matchedZone.name });

    const checkoutLocality = locality.trim() || pinInfo?.locality || matchedZone.name;
    const fullAddress = `${street.trim()}, ${checkoutLocality}, Hyderabad ${pincode.trim()}`;

    // The server works out the final amount itself. `total` only tells it what the customer saw.
    const orderRequest = {
      customerName: name.trim(),
      customerPhone: cleanPhone,
      customerEmail: user?.email || undefined,
      address: fullAddress,
      pincode: pincode.trim(),
      location: pin || undefined,
      slotLabel: isSameDay ? sameDaySlot : seafoodSlot,
      customerNote: note.trim(),
      coupon: appliedCoupon,
      total: finalTotal,
      items: cart.map((item) => ({
        id: item.id,
        name: item.name,
        weight: item.weight,
        cut: item.cut,
        price: item.price,
        qty: item.qty,
      })),
    };
    const orderDetails = {
      address: fullAddress,
      note: note.trim(),
      sameDaySlot: isSameDay ? sameDaySlot : null,
      paymentMethod,
    };
    const apiBase = '/api/v1';
    const sendOrder = async (path, body) => {
      const resp = await customerFetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).catch((err) => {
        if (err.name === 'LoginRequiredError') showGuest(); // The page asks for the fingerprint again; the cart stays
        throw err;
      });
      const json = await resp.json().catch(() => ({}));
      if (resp.status === 409 && json?.data?.quote) applyServerQuote(json.data.quote);
      if (!resp.ok || !json?.success || !json?.data) {
        throw new Error(json?.message || 'Could not place your order. Your cart is safe — please try again.');
      }
      return json;
    };
    const showConfirmation = (order) => {
      // Next time the customer only has to press "Place Order".
      const used = { name: name.trim(), phone: cleanPhone, street: street.trim(), locality: checkoutLocality, pincode: pincode.trim(), lat: pin?.lat, lng: pin?.lng };
      setAddresses((prev) => {
        const same = prev.find((a) => a.pincode === used.pincode && compactText(a.street) === compactText(used.street));
        const saved = { id: `addr-${Date.now()}`, label: prev.length ? 'Other' : 'Home', ...same, ...used, isDefault: true };
        return [saved, ...prev.filter((a) => a !== same).map((a) => ({ ...a, isDefault: false }))];
      });
      try {
        localStorage.setItem(PAYMENT_KEY, paymentMethod);
      } catch {
        // Private window: the customer chooses again next time
      }
      setConfirmedOrder(order);
      setSelectedOrderId(order.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (paymentMethod === 'cod') {
      try {
        const { data, seafoodPolicy } = await sendOrder('/orders/storefront-sync', {
          ...orderRequest,
          paymentMethod: 'cod',
          clientRequestId,
        });
        showConfirmation(completeOrder(orderDetails, { ...data, seafoodPolicy }));
      } catch (err) {
        const msg =
          err instanceof TypeError
            ? 'Could not reach the server. Your cart is safe — please check your connection and try again.'
            : err.message;
        setPaymentError(msg);
        notifyToast(msg);
      } finally {
        setPlacing(false);
      }
      return;
    }

    // Online Payment via Razorpay Live/Test Checkout
    try {
      const [scriptLoaded, createJson] = await Promise.all([
        loadRazorpayCheckoutScript(),
        sendOrder('/payments/razorpay/create-order', orderRequest),
      ]);
      if (!createJson.data.razorpayOrderId) throw new Error('Unable to start Razorpay online checkout.');
      if (!scriptLoaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay checkout SDK. Check internet connection or switch to COD.');
      }

      const initData = createJson.data;
      const rzp = new window.Razorpay({
        key: initData.keyId,
        amount: initData.amountPaise,
        currency: initData.currency || 'INR',
        name: 'Elite Nonveg',
        description: `Order ${initData.orderNumber} • Fresh-Cut Meat & Seafood`,
        image: `${window.location.origin}/icon-192.png`,
        order_id: initData.razorpayOrderId,
        prefill: {
          name: name.trim(),
          contact: cleanPhone,
          email: user?.email || undefined,
        },
        notes: {
          orderNumber: initData.orderNumber,
          pincode: pincode.trim(),
          zone: matchedZone.name,
        },
        theme: { color: '#D32323' },
        modal: {
          ondismiss: () => {
            fetch(`${apiBase}/payments/razorpay/failure`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: initData.razorpayOrderId,
                reason: 'Customer closed payment popup',
              }),
            }).catch(() => {});
            setPlacing(false);
            setPaymentError('Payment window was closed. Your cart is safe — retry online payment or choose Cash on Delivery.');
            notifyToast('Payment cancelled. Your cart is still intact.');
          },
        },
        handler: async (rzpResponse) => {
          try {
            const verifyResp = await fetch(`${apiBase}/payments/razorpay/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
              }),
            });
            const verifyJson = await verifyResp.json().catch(() => ({}));
            if (!verifyResp.ok || !verifyJson?.success) {
              throw new Error(verifyJson?.message || 'Payment verification failed on server.');
            }

            const backendOrder = verifyJson.data?.order || {};
            const policy = verifyJson.data?.seafoodPolicy || initData.seafoodPolicy || {};
            setPlacing(false);
            showConfirmation(
              completeOrder(
                { ...orderDetails, paymentId: rzpResponse.razorpay_payment_id },
                {
                  ...initData,
                  status: backendOrder.status,
                  seafoodPolicy: policy.hasSeafood ? { ...policy, holdReason: policy.holdReason || backendOrder.internalNotes } : null,
                }
              )
            );
          } catch (err) {
            setPlacing(false);
            const msg = err?.message || 'Could not verify payment. Contact support with your Payment ID.';
            setPaymentError(msg);
            notifyToast(msg);
          }
        },
      });

      rzp.on('payment.failed', (resp) => {
        const desc = resp?.error?.description || 'Payment failed at bank/UPI gateway.';
        fetch(`${apiBase}/payments/razorpay/failure`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            razorpay_order_id: initData.razorpayOrderId,
            reason: desc,
            code: resp?.error?.code,
          }),
        }).catch(() => {});
        setPlacing(false);
        setPaymentError(`Payment failed: ${desc}. Please try again or switch to Cash on Delivery.`);
        notifyToast(desc);
      });

      rzp.open();
    } catch (err) {
      setPlacing(false);
      const msg = err?.message || 'Unable to launch online payment. Try again or use Cash on Delivery.';
      setPaymentError(msg);
      notifyToast(msg);
    }
  };

  // Instant Order Confirmation Screen
  if (confirmedOrder) {
    const isOnHold = confirmedOrder.status === 'On Hold' || confirmedOrder.status === 'ON_HOLD';
    return (
      <div className="min-h-[75vh] bg-[#F6F7F9] py-10 px-4">
        <div className="max-w-lg mx-auto bg-white rounded-3xl border border-stone-200 shadow-xl p-6 sm:p-8 text-center space-y-5">
          <div className={`w-16 h-16 rounded-full mx-auto inline-flex items-center justify-center text-2xl ${isOnHold ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
            <i className={`fa-solid ${isOnHold ? 'fa-clock' : 'fa-check'}`} />
          </div>
          <div>
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${isOnHold ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
              <i className={`fa-solid ${isOnHold ? 'fa-pause-circle' : 'fa-circle-check'}`} />
              {isOnHold ? 'Order Placed · On Hold' : 'Order Received'}
            </span>
            <h1 className="text-2xl font-black text-[#0d263a] mt-2">
              {isOnHold ? 'Seafood Order On Hold' : 'Order Confirmed!'}
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 mt-1">
              {isOnHold
                ? confirmedOrder.holdReason || 'Your seafood order is currently on hold pending stock / next morning 8:00 AM – 12:00 PM confirmation.'
                : confirmedOrder.seafoodSlotLabel
                  ? 'Your seafood order is accepted for tomorrow morning delivery between 8:00 AM – 12:00 PM.'
                  : 'Your fresh cuts are now queued with our Hyderabad butcher station.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-left">
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Order ID</div>
              <div className="text-sm font-black text-[#0d263a] mt-0.5">{confirmedOrder.id}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FFF1F1] border border-[#D32323]/20">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#D32323]">Delivery OTP</div>
              <div className="text-lg font-black text-[#D32323] tracking-widest mt-0.5">{confirmedOrder.deliveryOtp}</div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-left text-xs space-y-2 text-stone-700">
            <div className="flex items-start gap-2">
              <i className="fa-solid fa-location-dot text-[#D32323] mt-0.5" />
              <span>{confirmedOrder.address}</span>
            </div>
            {confirmedOrder.slotLabel && (
              <div className="flex items-center gap-2">
                <i className="fa-regular fa-clock text-[#D32323]" />
                <span>{confirmedOrder.slotLabel}</span>
              </div>
            )}
            {confirmedOrder.seafoodSlotLabel && (
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-fish text-sky-600" />
                <span>{confirmedOrder.seafoodSlotLabel}</span>
              </div>
            )}
            <div className="flex items-center justify-between pt-2 border-t border-stone-200 font-extrabold text-[#0d263a]">
              <span>{confirmedOrder.paymentStatus}</span>
              <span className="text-sm">₹{confirmedOrder.total}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="sm:flex-1 h-12 shrink-0 rounded-2xl bg-[#D32323] hover:bg-[#A91818] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md transition"
            >
              <i className="fa-solid fa-truck-fast" />
              <span>Track Live Order</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="h-12 px-5 rounded-2xl bg-stone-100 hover:bg-stone-200 text-[#0d263a] font-bold text-sm transition"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] pb-28 lg:pb-12">
      {/* Compact Clean Checkout Header Bar */}
      <div className="bg-white border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="w-9 h-9 rounded-full bg-stone-100 hover:bg-stone-200 text-[#0d263a] inline-flex items-center justify-center transition"
              aria-label="Back to cart"
            >
              <i className="fa-solid fa-arrow-left text-xs" />
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#0d263a] leading-tight">{ckSec.title || 'Fast Checkout'}</h1>
              <p className="text-[11px] sm:text-xs text-stone-500">
                {ckSec.subtitle || '100% Fresh-Cut After Order • 0–4°C Chilled Delivery'}
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
            <i className="fa-solid fa-shield-halved" />
            <span>100% Safe &amp; Secure</span>
          </div>
        </div>
      </div>
      <CustomCmsSections pageSlug="checkout" className="pt-4" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
        {cart.length === 0 ? (
          <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center max-w-md mx-auto space-y-4 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-[#FFF1F1] text-[#D32323] mx-auto inline-flex items-center justify-center text-2xl">
              <i className="fa-solid fa-bag-shopping" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#0d263a]">Your cart is empty</h2>
              <p className="text-xs text-stone-500 mt-1">Meat, fish and grocery can go in one order.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="h-11 px-6 rounded-full bg-[#D32323] hover:bg-[#A91818] text-white font-extrabold text-sm transition"
            >
              Browse Fresh Cuts
            </button>
          </div>
        ) : authStatus === 'checking' ? (
          <p className="py-16 text-center text-sm font-bold text-stone-500">Checking your sign-in...</p>
        ) : !user.isLoggedIn ? (
          <FingerprintLogin
            title="Sign in to place your order"
            subtitle={`${cart.length} item${cart.length === 1 ? '' : 's'} in your cart • ₹${finalTotal}. Use the fingerprint, face or screen lock of your phone.`}
          />
        ) : (
          <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN: 3 Clean Steps */}
            <div className="lg:col-span-7 space-y-5">
              {/* STEP 1: DELIVERY ADDRESS */}
              <section className="bg-white rounded-3xl border border-stone-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-[#D32323] text-white text-xs font-black inline-flex items-center justify-center">
                      1
                    </span>
                    <h2 className="font-black text-base sm:text-lg text-[#0d263a]">Delivery Address</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAddress(true);
                        setShowMapPin((v) => !v);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-[#0d263a] text-[11px] font-extrabold transition"
                    >
                      <i className="fa-solid fa-map-pin text-[#D32323]" />
                      <span>{showMapPin ? 'Hide Map' : pin ? '✓ Pin set' : 'Pin on Map'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await detectLiveLocation?.();
                        if (res?.ok && res?.pincode) {
                          setPincode(res.pincode);
                          if (res.pinInfo?.locality) setLocality(res.pinInfo.locality);
                          setEditingAddress(true);
                          if (res.accuracy <= 100) setPin({ lat: res.lat, lng: res.lng });
                          setShowMapPin(true);
                          notifyToast(
                            res.accuracy <= 100
                              ? 'Location found. Move the pin if it is not exactly at your door.'
                              : 'Your GPS is not exact here. Please tap your house on the map.'
                          );
                        } else if (res?.reason) notifyToast(res.reason);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFF1F1] hover:bg-rose-100 text-[#D32323] text-[11px] font-extrabold transition"
                    >
                      <i className="fa-solid fa-location-crosshairs" />
                      <span>Use GPS</span>
                    </button>
                    {addresses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEditingAddress((v) => !v)}
                        className="text-xs font-extrabold text-stone-600 hover:text-[#D32323]"
                      >
                        {editingAddress ? 'Done' : '+ New / Edit'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Saved Address Quick Cards */}
                {addresses.length > 0 && !editingAddress && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {addresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => handleSelectAddress(addr)}
                          className={`p-3.5 rounded-2xl border text-left transition ${
                            active
                              ? 'border-[#D32323] bg-[#FFF1F1]/60 ring-1 ring-[#D32323]'
                              : 'border-stone-200 hover:border-stone-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0d263a]">
                              <i className={`fa-solid ${addr.label === 'Work' ? 'fa-briefcase' : 'fa-house'} text-[#D32323] text-[11px]`} />
                              {addr.label}
                            </span>
                            {active && (
                              <span className="w-5 h-5 rounded-full bg-[#D32323] text-white inline-flex items-center justify-center text-[10px]">
                                <i className="fa-solid fa-check" />
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-stone-800 mt-1.5">{addr.name} · {addr.phone}</div>
                          <div className="text-[11px] text-stone-500 mt-0.5 line-clamp-2">
                            {addr.street}, {addr.locality} - {addr.pincode}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Minimal 4-Field Address Form (only shown when adding/editing or no saved address) */}
                {(editingAddress || showMapPin) && (
                  <div className="space-y-3 pt-1">
                    {showMapPin && (
                      <div className="rounded-2xl border border-stone-200 p-3 bg-stone-50">
                        <GoogleMapWidget
                          center={mapCenter}
                          zoom={pin ? 17 : 14}
                          heightClass="h-64"
                          searchable
                          markers={pin ? [{ id: 'dest', ...pin, title: 'Deliver here', draggable: true }] : []}
                          onPickLocation={(loc) => {
                            if (loc.formattedAddress && !street) setStreet(loc.formattedAddress);
                            if (loc.locality) setLocality(loc.locality);
                            if (loc.pincode && /^\d{6}$/.test(loc.pincode)) {
                              setPincode(loc.pincode);
                              selectZoneByPincode(loc.pincode);
                            }
                            setPin({ lat: loc.lat, lng: loc.lng });
                            notifyToast(`Map pin updated${loc.pincode ? ` (${loc.pincode})` : ''}`);
                          }}
                        />
                        <p className="mt-2 text-xs font-semibold text-stone-600">
                          {pin ? 'The rider comes to this pin. Drag it exactly to your door.' : 'Tap your house on the map, so the rider finds it without calling.'}
                        </p>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-stone-500 mb-1">Full Name *</label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Rahul Sharma"
                          className="w-full h-11 px-3.5 rounded-xl border border-stone-300 focus:border-[#D32323] text-sm outline-none bg-white"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-stone-500 mb-1">Mobile Number *</label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="10-digit mobile for OTP"
                          className="w-full h-11 px-3.5 rounded-xl border border-stone-300 focus:border-[#D32323] text-sm outline-none bg-white"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-500 mb-1">Flat / House No., Building &amp; Street *</label>
                      <input
                        type="text"
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="e.g. Flat 402, Green Park Residency, Road 12"
                        className="w-full h-11 px-3.5 rounded-xl border border-stone-300 focus:border-[#D32323] text-sm outline-none bg-white"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-stone-500 mb-1">Hyderabad PIN Code *</label>
                        <input
                          type="text"
                          maxLength={6}
                          value={pincode}
                          onChange={(e) => handlePincodeChange(e.target.value)}
                          placeholder="e.g. 500033"
                          className="w-full h-11 px-3.5 rounded-xl border border-stone-300 focus:border-[#D32323] text-sm font-bold outline-none bg-white"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-stone-500 mb-1">Area / Locality</label>
                        <input
                          type="text"
                          value={locality}
                          onChange={(e) => setLocality(e.target.value)}
                          placeholder="Auto-filled from PIN"
                          className="w-full h-11 px-3.5 rounded-xl border border-stone-300 focus:border-[#D32323] text-sm outline-none bg-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Serviceability Pill + Optional Note */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold ${
                      pincodeZone ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    <i className={`fa-solid ${pincodeZone ? 'fa-circle-check' : 'fa-triangle-exclamation'}`} />
                    {pincodeZone ? (
                      <span>
                        Delivering to <strong>{pinInfo?.locality || pincodeZone.name} ({pincode})</strong> • {pincodeZone.eta}
                      </span>
                    ) : pincode.length === 6 && zones.length > 0 ? (
                      <span>Sorry, we do not deliver to {pincode} yet. Please try another address.</span>
                    ) : (
                      <span>Enter your 6-digit PIN code (e.g. 500033)</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowNoteInput((v) => !v)}
                    className="text-xs font-bold text-stone-500 hover:text-[#D32323] inline-flex items-center gap-1"
                  >
                    <i className="fa-regular fa-note-sticky" />
                    <span>{showNoteInput ? 'Hide note' : 'Add cutting / delivery note'}</span>
                  </button>
                </div>

                {showNoteInput && (
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional: e.g. Pack in two 250g pouches, medium curry pieces..."
                    className="w-full h-10 px-3.5 rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:border-[#D32323] text-xs outline-none"
                  />
                )}
              </section>

              {/* STEP 2: DELIVERY SLOT */}
              <section className="bg-white rounded-3xl border border-stone-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-[#D32323] text-white text-xs font-black inline-flex items-center justify-center">
                    2
                  </span>
                  <h2 className="font-black text-base sm:text-lg text-[#0d263a]">Choose Delivery Time</h2>
                </div>

                {isSameDay && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-stone-500">
                      Meat, Ready-to-Cook &amp; Grocery
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {[
                        { val: 'Same-Day Express (Within 180 mins)', title: 'Express Delivery', sub: 'Within 90–180 mins', icon: 'fa-bolt' },
                        { val: 'Evening Dinner Slot (05:00 PM - 08:00 PM)', title: 'Evening Slot', sub: '5:00 PM – 8:00 PM', icon: 'fa-clock' },
                      ]
                        .filter((slot) => slot.icon !== 'fa-clock' || new Date().getHours() < 19)
                        .map((slot) => {
                        const active = sameDaySlot === slot.val;
                        return (
                          <button
                            key={slot.val}
                            type="button"
                            onClick={() => setSameDaySlot(slot.val)}
                            className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition ${
                              active
                                ? 'border-[#D32323] bg-[#FFF1F1]/70 ring-1 ring-[#D32323]'
                                : 'border-stone-200 hover:border-stone-300 bg-white'
                            }`}
                          >
                            <span className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${active ? 'bg-[#D32323] text-white' : 'bg-stone-100 text-stone-600'}`}>
                              <i className={`fa-solid ${slot.icon} text-xs`} />
                            </span>
                            <div>
                              <div className="text-xs font-extrabold text-[#0d263a]">{slot.title}</div>
                              <div className="text-[11px] text-stone-500">{slot.sub}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {hasSeafood && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700">
                        Fresh Fish &amp; Seafood Pre-Book Slot (Daily Cutoff: 10:00 PM)
                      </div>
                      <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${isAfterTenPm ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                        {isAfterTenPm ? 'Past 10 PM · Will Hold for Next Cycle' : 'Open Until 10:00 PM Today'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5">
                      {[
                        {
                          val: 'Tomorrow Morning (8:00 AM – 12:00 PM)',
                          title: 'Tomorrow Morning Coastal Catch',
                          sub: 'Your whole order comes between 8:00 AM – 12:00 PM · Available stock accepted instantly (otherwise placed on hold)',
                          icon: 'fa-sun',
                        },
                      ].map((slot) => {
                        const active = seafoodSlot === slot.val;
                        return (
                          <button
                            key={slot.val}
                            type="button"
                            onClick={() => setSeafoodSlot(slot.val)}
                            className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition ${
                              active
                                ? 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-600'
                                : 'border-stone-200 hover:border-stone-300 bg-white'
                            }`}
                          >
                            <span className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${active ? 'bg-sky-600 text-white' : 'bg-stone-100 text-stone-600'}`}>
                              <i className={`fa-solid ${slot.icon} text-xs`} />
                            </span>
                            <div>
                              <div className="text-xs font-extrabold text-[#0d263a]">{slot.title}</div>
                              <div className="text-[11px] text-stone-500">{slot.sub}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* STEP 3: PAYMENT METHOD */}
              <section className="bg-white rounded-3xl border border-stone-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-[#D32323] text-white text-xs font-black inline-flex items-center justify-center">
                      3
                    </span>
                    <h2 className="font-black text-base sm:text-lg text-[#0d263a]">Payment Method</h2>
                  </div>
                  <span className="text-[11px] font-bold text-stone-400">Razorpay Secured</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: 'online',
                      title: 'Online Payment',
                      sub: 'UPI (GPay, PhonePe, Paytm), Cards & Netbanking',
                      icon: 'fa-credit-card',
                      badge: 'Instant',
                    },
                    {
                      id: 'cod',
                      title: 'Cash on Delivery',
                      sub: 'Pay cash at your doorstep on delivery',
                      icon: 'fa-money-bill-wave',
                    },
                  ].map((pm) => {
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`p-4 rounded-2xl border text-left transition relative flex items-start gap-3 ${
                          active
                            ? 'border-[#D32323] bg-[#FFF1F1]/70 ring-1 ring-[#D32323]'
                            : 'border-stone-200 hover:border-stone-300 bg-white'
                        }`}
                      >
                        {pm.badge && (
                          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-extrabold uppercase">
                            {pm.badge}
                          </span>
                        )}
                        <span className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${active ? 'bg-[#D32323] text-white' : 'bg-stone-100 text-stone-600'}`}>
                          <i className={`fa-solid ${pm.icon} text-sm`} />
                        </span>
                        <div className="min-w-0 pr-10">
                          <div className="text-sm font-extrabold text-[#0d263a]">{pm.title}</div>
                          <div className="text-[11px] text-stone-500 mt-0.5 leading-snug">{pm.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {paymentError && (
                  <div className="p-3.5 rounded-2xl bg-red-50 border border-[#D32323]/30 text-xs text-[#D32323] font-bold flex items-start gap-2.5">
                    <i className="fa-solid fa-circle-exclamation mt-0.5 shrink-0" />
                    <span>{paymentError}</span>
                  </div>
                )}
              </section>
            </div>

            {/* RIGHT COLUMN: CLEAN STICKY ORDER SUMMARY */}
            <aside className="lg:col-span-5">
              <div className="bg-white rounded-3xl border border-stone-200 shadow-lg overflow-hidden lg:sticky lg:top-24">
                <div className="px-5 py-4 bg-[#0d263a] text-white flex items-center justify-between">
                  <span className="font-black text-sm flex items-center gap-2">
                    <i className="fa-solid fa-bag-shopping text-[#ffb703]" />
                    <span>Order Summary ({cart.reduce((s, i) => s + Number(i.qty || 1), 0)} items)</span>
                  </span>
                  {totalSavings > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">
                      Saving ₹{totalSavings}
                    </span>
                  )}
                </div>

                {/* Items List with Inline Qty Controls */}
                <div className="p-4 max-h-60 overflow-y-auto divide-y divide-stone-100">
                  {cart.map((item, idx) => (
                    <div key={`${item.name}-${idx}`} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-[#0d263a] truncate">{item.name}</div>
                        <div className="text-[11px] text-stone-500 truncate">
                          {item.weight || '500g'}{item.cut ? ` • ${item.cut}` : ''}
                        </div>
                      </div>
                      <div className="inline-flex items-center border border-stone-200 rounded-lg overflow-hidden text-xs shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCartQty(idx, -1)}
                          className="w-7 h-7 font-bold hover:bg-stone-100"
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="w-6 text-center font-extrabold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(idx, 1)}
                          className="w-7 h-7 font-bold hover:bg-stone-100"
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                      <div className="text-xs font-black text-[#0d263a] w-14 text-right shrink-0">
                        ₹{Number(item.price) * Number(item.qty || 1)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 1-Tap Coupons */}
                <div className="px-4 py-3 bg-stone-50 border-y border-stone-200/80 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Have a coupon?"
                      className="flex-1 h-9 px-3 rounded-xl border border-stone-200 bg-white text-xs font-semibold uppercase outline-none focus:border-[#D32323]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (applyCoupon(couponInput)) setCouponInput('');
                      }}
                      className="h-9 px-4 rounded-xl bg-[#0d263a] hover:bg-[#D32323] text-white text-xs font-extrabold transition"
                    >
                      Apply
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {coupons.slice(0, 3).map((c) => {
                      const active = appliedCoupon === c.code;
                      return (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => (active ? clearCoupon() : applyCoupon(c.code))}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border transition ${
                            active
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-stone-700 border-stone-200 hover:border-[#D32323] hover:text-[#D32323]'
                          }`}
                        >
                          {active ? `✓ ${c.code}` : c.code}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bill Breakdown */}
                <div className="p-5 space-y-2 text-xs">
                  {subtotal < matchedZone.minOrder && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold">
                      Add ₹{matchedZone.minOrder - subtotal} more to order. The smallest order here is ₹{matchedZone.minOrder}.
                    </div>
                  )}
                  <div className="flex justify-between text-stone-600">
                    <span>Item Subtotal</span>
                    <span className="font-bold text-[#0d263a]">₹{subtotal}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>Coupon ({appliedCoupon})</span>
                      <span>-₹{discount}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-stone-600">
                    <span>Delivery Fee</span>
                    <span className={`font-bold ${deliveryFee === 0 ? 'text-emerald-600' : 'text-[#0d263a]'}`}>
                      {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>0–4°C Hygiene Pack</span>
                    <span className="font-bold text-emerald-600">FREE</span>
                  </div>

                  <div className="pt-3 mt-2 border-t border-stone-200 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-stone-500 font-semibold">Total Payable</div>
                      <div className="text-xl font-black text-[#0d263a]">₹{finalTotal}</div>
                    </div>
                    <button
                      type="submit"
                      disabled={placing}
                      className="hidden lg:inline-flex h-12 px-6 rounded-2xl bg-[#D32323] hover:bg-[#A91818] disabled:opacity-60 text-white font-extrabold text-sm items-center gap-2 shadow-lg shadow-red-600/25 transition active:scale-95"
                    >
                      <span>
                        {placing
                          ? paymentMethod === 'online' && finalTotal > 0
                            ? 'Opening Razorpay...'
                            : 'Placing...'
                          : paymentMethod === 'online' && finalTotal > 0
                            ? `Pay ₹${finalTotal}`
                            : 'Place Order'}
                      </span>
                      <i className="fa-solid fa-arrow-right text-xs" />
                    </button>
                  </div>
                </div>
              </div>
            </aside>

            {/* MOBILE STICKY BOTTOM CHECKOUT BAR */}
            <div className="lg:hidden fixed bottom-[64px] inset-x-0 z-[1340] bg-white border-t border-stone-200 shadow-[0_-4px_16px_rgba(20,21,24,0.1)] px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase text-stone-500">To Pay</div>
                <div className="text-lg font-black text-[#0d263a] leading-none">₹{finalTotal}</div>
              </div>
              <button
                type="submit"
                disabled={placing}
                className="flex-1 max-w-[230px] h-11 rounded-full bg-[#D32323] hover:bg-[#A91818] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md active:scale-95"
              >
                <span>
                  {placing
                    ? paymentMethod === 'online' && finalTotal > 0
                      ? 'Opening Razorpay...'
                      : 'Placing...'
                    : paymentMethod === 'online' && finalTotal > 0
                      ? `Pay ₹${finalTotal}`
                      : 'Place Order'}
                </span>
                <i className="fa-solid fa-arrow-right text-xs" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
