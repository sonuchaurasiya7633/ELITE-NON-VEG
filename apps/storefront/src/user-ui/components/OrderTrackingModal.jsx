'use client';
import React, { useState } from 'react';
import { ORDER_KANBAN_STAGES } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';

export default function OrderTrackingModal() {
  const {
    orders,
    selectedOrderId,
    setSelectedOrderId,
    activeModal,
    setActiveModal,
    addToCart,
    notifyToast,
  } = useStore();

  const [showInvoice, setShowInvoice] = useState(false);
  const [supportMessage, setSupportMessage] = useState('');

  if (activeModal !== 'tracking') return null;

  const order = orders.find((o) => o.id === selectedOrderId) || orders[0];
  if (!order) return null;

  const currentStageIndex = Math.max(
    0,
    ORDER_KANBAN_STAGES.findIndex((s) => s.key === order.status)
  );

  const handleReorder = () => {
    order.items.forEach((item) => addToCart(item));
    setActiveModal(null);
    if (typeof window.openCartDrawer === 'function') window.openCartDrawer();
  };

  const handleSupportSubmit = (e) => {
    e.preventDefault();
    if (!supportMessage.trim()) return;
    notifyToast(`Support ticket logged for ${order.id}. Hyderabad desk will respond in 5 mins.`);
    setSupportMessage('');
  };

  return (
    <div className="fixed inset-0 z-[1450] bg-[#0d263a]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="px-6 py-4 bg-elite-navy-gradient border-b-2 border-elite-red text-white flex items-center justify-between sticky top-0 z-10">
          <div>
            <div className="font-extrabold flex items-center gap-2">
              <i className="fa-solid fa-motorcycle text-elite-gold" />
              <span>Live Order Tracking • {order.id}</span>
            </div>
            <div className="text-xs text-stone-400">
              {order.coldChainTemp} • {order.paymentStatus}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="w-8 h-8 rounded-full bg-[#0d263a] hover:bg-elite-navyLight flex items-center justify-center"
            aria-label="Close order tracker"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {orders.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {orders.slice(0, 5).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setSelectedOrderId(o.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    o.id === order.id ? 'bg-elite-red text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {o.id} ({o.status})
                </button>
              ))}
            </div>
          )}

          {/* Kanban Progress Timeline */}
          <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                Real-Time Fulfilment Status
              </span>
            </div>

            <div className="space-y-2.5">
              {ORDER_KANBAN_STAGES.map((stage, idx) => {
                const done = idx < currentStageIndex;
                const active = idx === currentStageIndex;
                return (
                  <div key={stage.key} className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs shrink-0 ${
                        done
                          ? 'bg-emerald-600 text-white'
                          : active
                          ? 'bg-elite-red text-white ring-4 ring-red-100'
                          : 'bg-stone-200 text-stone-400'
                      }`}
                    >
                      <i className={`fa-solid ${stage.icon}`} />
                    </div>
                    <div className="flex-1 flex items-center justify-between text-xs">
                      <span className={active || done ? 'font-extrabold text-[#0d263a]' : 'text-stone-400'}>
                        {stage.label}
                      </span>
                      {active && <span className="px-2 py-0.5 rounded-full bg-red-50 text-elite-red font-bold">In Progress</span>}
                      {done && <span className="text-emerald-600 font-bold">Completed</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rider & Delivery OTP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl border border-stone-200 text-xs space-y-1">
              <div className="font-extrabold text-stone-500 uppercase">Assigned Rider</div>
              <div className="text-sm font-black text-[#0d263a]">{order.rider?.name || 'Not assigned yet'}</div>
              <div className="text-stone-600">{order.rider?.vehicle}</div>
              <div className="text-elite-red font-bold">{order.rider?.phone}</div>
            </div>
            <div className="p-4 rounded-2xl border border-stone-200 text-xs space-y-1">
              <div className="font-extrabold text-stone-500 uppercase">Doorstep Verification OTP</div>
              <div className="text-2xl font-black tracking-widest text-elite-red">{order.deliveryOtp}</div>
              <div className="text-stone-600">Share with rider on cold-chain delivery</div>
            </div>
          </div>

          {/* Items & Actions */}
          <div className="border border-stone-200 rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between font-extrabold text-[#0d263a]">
              <span>Order Items ({order.items.length})</span>
              <span>Total: ₹{order.total}</span>
            </div>
            {order.items.map((item, idx) => (
              <div key={`${item.name}-${idx}`} className="flex justify-between text-stone-600">
                <span>
                  {item.qty}× {item.name} ({item.weight || '500g'}
                  {item.cut ? `, ${item.cut}` : ''})
                </span>
                <span className="font-bold text-[#0d263a]">₹{item.price * item.qty}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setShowInvoice((v) => !v)}
              className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-bold hover:bg-stone-50"
            >
              <i className="fa-solid fa-file-invoice mr-1.5" />
              {showInvoice ? 'Hide Tax Invoice' : 'View Tax Invoice'}
            </button>
            <button
              type="button"
              onClick={handleReorder}
              className="px-4 py-2 rounded-xl bg-elite-red text-white text-xs font-bold hover:bg-red-700"
            >
              <i className="fa-solid fa-rotate-right mr-1.5" /> Reorder All Items
            </button>
          </div>

          {showInvoice && (
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-300 text-xs space-y-1.5">
              <div className="font-black text-sm text-[#0d263a]">TAX INVOICE — ELITE NONVEG HYDERABAD</div>
              <div>Invoice Ref: INV-{order.id} • Date: {new Date(order.createdAt).toLocaleString()}</div>
              <div>Billed To: {order.address}</div>
              <div className="border-t border-stone-200 pt-1.5 flex justify-between font-bold">
                <span>Subtotal: ₹{order.subtotal} | Discount: -₹{order.discount} | Delivery: ₹{order.deliveryFee}</span>
                <span>Grand Total: ₹{order.total}</span>
              </div>
            </div>
          )}

          {/* Support / Substitution Note */}
          <form onSubmit={handleSupportSubmit} className="flex gap-2">
            <input
              type="text"
              value={supportMessage}
              onChange={(e) => setSupportMessage(e.target.value)}
              placeholder="Need help, substitution approval, or return request?"
              className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-xs"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-elite-navy text-white text-xs font-bold">
              Ask Support
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
