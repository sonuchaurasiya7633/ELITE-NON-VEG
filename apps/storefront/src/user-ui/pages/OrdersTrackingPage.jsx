'use client';
import React, { useCallback, useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { ORDER_KANBAN_STAGES } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';
import { sendEnquiry } from '../utils/enquiry';
import LiveDelivery from '../components/LiveDelivery';
import { useOrderTracking } from '../utils/useOrderTracking';

const API_STATUS_TO_STAGE = {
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
  REFUND_INITIATED: 'Cancelled',
  REFUNDED: 'Cancelled',
};

export default function OrdersTrackingPage() {
  const {
    orders,
    setOrders,
    selectedOrderId,
    setSelectedOrderId,
    addToCart,
    navigate,
    notifyToast,
    user,
  } = useStore();

  const [supportText, setSupportText] = useState('');
  const [showInvoice, setShowInvoice] = useState(false);

  const activeOrder = orders.find((o) => o.id === selectedOrderId) || orders[0];

  const saveUpdate = useCallback(
    (id, remote) => {
      const status = API_STATUS_TO_STAGE[remote.status];
      const person = remote.tracking?.rider;
      const rider = person ? { name: person.fullName, phone: person.phone, vehicle: person.vehicleNumber } : null;
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== id) return o;
          const next = { ...o, status: status || o.status, rider, deliveryOtp: remote.deliveryOtp || o.deliveryOtp };
          const isSame = next.status === o.status && next.deliveryOtp === o.deliveryOtp && rider?.phone === o.rider?.phone;
          return isSame ? o : next;
        })
      );
    },
    [setOrders]
  );
  const tracking = useOrderTracking(activeOrder, saveUpdate);

  return (
    <div>
      <PageBanner
        cmsKey="orders_header"
        title="My Orders & Live Tracking"
        subtitle="Track real-time butcher preparation, cold-chain vacuum packing, rider dispatch, delivery OTP & tax invoices."
        crumbs={[{ label: 'Orders & Tracking' }]}
      />
      <CustomCmsSections pageSlug="orders" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Orders List */}
        <aside className="lg:col-span-4 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
            All Orders ({orders.length})
          </div>
          {orders.map((order) => {
            const selected = order.id === activeOrder?.id;
            return (
              <button
                key={order.id}
                type="button"
                onClick={() => setSelectedOrderId(order.id)}
                className={`w-full p-4 rounded-2xl border text-left transition ${
                  selected ? 'border-elite-red bg-red-50/70 ring-1 ring-elite-red' : 'bg-white border-stone-200 hover:border-stone-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-sm text-[#0d263a]">{order.id}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-elite-navy text-white text-[10px] font-bold">
                    {order.status}
                  </span>
                </div>
                <div className="text-xs text-stone-500 mt-1">
                  {order.items.length} item(s) • ₹{order.total} • {order.paymentStatus}
                </div>
              </button>
            );
          })}
        </aside>

        {/* Active Order Tracker */}
        <div className="lg:col-span-8">
          {!activeOrder ? (
            <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center">
              <p className="font-bold text-stone-700">No orders placed yet.</p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
                <div>
                  <h2 className="text-xl font-black text-[#0d263a]">Order {activeOrder.id}</h2>
                  <p className="text-xs text-stone-500">
                    {activeOrder.coldChainTemp} • {activeOrder.slotLabel || activeOrder.seafoodSlotLabel}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/support')}
                    className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-ticket" /> Need Help?
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeOrder.items.map((i) => addToCart(i)).some(Boolean)) navigate('/cart');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-elite-red text-white text-xs font-bold"
                  >
                    Order again
                  </button>
                </div>
              </div>

              {tracking && <LiveDelivery tracking={tracking} orderId={activeOrder.id} />}
              {['Cancelled', 'Delivery Attempted', 'On Hold'].includes(activeOrder.status) && (
                <p className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm font-bold text-amber-900">
                  {activeOrder.status === 'Cancelled' && 'This order was cancelled.'}
                  {activeOrder.status === 'Delivery Attempted' && 'We could not deliver this order. Our team will call you.'}
                  {activeOrder.status === 'On Hold' && (activeOrder.holdReason || 'This order is on hold. Our team is checking it.')}
                </p>
              )}

              {/* Kanban Progress */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ORDER_KANBAN_STAGES.map((stage, idx) => {
                  const curr = Math.max(0, ORDER_KANBAN_STAGES.findIndex((s) => s.key === activeOrder.status));
                  const done = idx < curr;
                  const active = idx === curr;
                  return (
                    <div
                      key={stage.key}
                      className={`p-3 rounded-2xl border flex items-center gap-3 text-xs ${
                        active
                          ? 'border-elite-red bg-red-50/70'
                          : done
                          ? 'border-emerald-200 bg-emerald-50/50'
                          : 'border-stone-200 bg-stone-50 text-stone-400'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          done ? 'bg-emerald-600 text-white' : active ? 'bg-elite-red text-white' : 'bg-stone-200 text-stone-500'
                        }`}
                      >
                        <i className={`fa-solid ${stage.icon}`} />
                      </div>
                      <div>
                        <div className="font-extrabold text-[#0d263a]">{stage.label}</div>
                        <div className="text-[11px]">{done ? 'Completed' : active ? 'In Progress' : 'Pending'}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="text-xs">
                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-1">
                  <div className="font-extrabold uppercase text-stone-500">Delivery OTP &amp; Address</div>
                  <div className="text-2xl font-black text-elite-red tracking-widest">{activeOrder.deliveryOtp}</div>
                  <div className="text-stone-600">{activeOrder.address}</div>
                </div>
              </div>

              {/* Items + Invoice */}
              <div className="border border-stone-200 rounded-2xl p-4 space-y-2 text-xs">
                <div className="flex justify-between font-black text-[#0d263a]">
                  <span>Items Summary</span>
                  <button type="button" onClick={() => setShowInvoice((v) => !v)} className="text-elite-red hover:underline">
                    {showInvoice ? 'Hide Invoice' : 'View Tax Invoice'}
                  </button>
                </div>
                {activeOrder.items.map((item, idx) => (
                  <div key={`${item.name}-${idx}`} className="flex justify-between text-stone-600">
                    <span>{item.qty}× {item.name} ({item.weight || '500g'}{item.cut ? `, ${item.cut}` : ''})</span>
                    <span className="font-bold text-[#0d263a]">₹{item.price * item.qty}</span>
                  </div>
                ))}
                {showInvoice && (
                  <div className="mt-3 pt-3 border-t border-stone-200 text-stone-600 space-y-1">
                    <div className="font-bold text-[#0d263a]">TAX INVOICE INV-{activeOrder.id}</div>
                    <div>Subtotal: ₹{activeOrder.subtotal} • Discount: -₹{activeOrder.discount} • Delivery: ₹{activeOrder.deliveryFee} • Paid: ₹{activeOrder.total}</div>
                  </div>
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!supportText.trim()) return;
                  try {
                    await sendEnquiry({ kind: 'CONTACT', name: user.name || 'Customer', phone: user.phone, topic: `Order ${activeOrder.id}`, message: supportText });
                    notifyToast('Thank you! Our team will call you soon.');
                    setSupportText('');
                  } catch (err) {
                    notifyToast(err.message);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={supportText}
                  onChange={(e) => setSupportText(e.target.value)}
                  placeholder="Need help, substitution approval, or refund support?"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-stone-300 text-xs"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-elite-navy text-white text-xs font-bold">
                  Request Support
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
