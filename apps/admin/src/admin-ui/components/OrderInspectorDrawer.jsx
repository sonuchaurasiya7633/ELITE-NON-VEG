'use client';
import React, { useMemo } from 'react';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  KeyRound,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Printer,
  ShoppingBag,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { canPrintOrder } from './OrderGridCard';
import { printThermalOrderSlip } from '../utils/thermalPrint';

const FLOW_STAGES = [
  'New Order',
  'Confirmed',
  'Cutting/Preparing',
  'Packed',
  'Rider Assigned',
  'Out for Delivery',
  'Delivered',
];

export default function OrderInspectorDrawer() {
  const {
    inspectedOrderId,
    closeOrderInspector,
    orders,
    riders,
    tickets,
    updateOrderStatus,
    advanceOrderStage,
    assignRiderToOrder,
    initiateOrderRefund,
    setActiveModule,
    can,
  } = useAdmin();

  const order = useMemo(
    () => (orders || []).find((o) => o.id === inspectedOrderId || o._id === inspectedOrderId) || null,
    [orders, inspectedOrderId]
  );

  // Customer 360 aggregation across all orders from same phone/name
  const customer360 = useMemo(() => {
    if (!order) return null;
    const cleanPhone = String(order.phone || '').replace(/\D/g, '').slice(-10);
    const matching = (orders || []).filter((o) => {
      const p = String(o.phone || '').replace(/\D/g, '').slice(-10);
      if (cleanPhone && p) return p === cleanPhone;
      return o.customer === order.customer;
    });
    const ltv = matching.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
    return {
      orderCount: matching.length,
      lifetimeSpend: ltv,
      isRepeat: matching.length > 1,
      recentIds: matching.slice(0, 4).map((o) => o.id),
    };
  }, [order, orders]);

  // Linked support tickets for this order or customer phone
  const linkedTickets = useMemo(() => {
    if (!order) return [];
    const cleanPhone = String(order.phone || '').replace(/\D/g, '').slice(-10);
    return (tickets || []).filter((t) => {
      const tPhone = String(t.customerPhone || '').replace(/\D/g, '').slice(-10);
      return (
        (t.orderNumber && t.orderNumber === order.id) ||
        (cleanPhone && tPhone && tPhone === cleanPhone)
      );
    });
  }, [order, tickets]);

  if (!inspectedOrderId || !order) return null;

  const canEdit = can('orders', 'edit');
  const stageIdx = FLOW_STAGES.indexOf(order.status);
  const isClosed = ['Delivered', 'Cancelled', 'Refund Pending', 'Refunded'].includes(order.status);
  const nextStage = stageIdx >= 0 && stageIdx < FLOW_STAGES.length - 1 ? FLOW_STAGES[stageIdx + 1] : null;
  const cleanPhone10 = String(order.phone || '').replace(/\D/g, '').slice(-10);
  const waText = encodeURIComponent(
    `Hi ${order.customer}, update on your Elite Nonveg Order ${order.id}: Current status is "${order.status}".${
      order.deliveryOtp ? ` Your delivery OTP is ${order.deliveryOtp}.` : ''
    } Thank you for ordering fresh with us!`
  );

  const printThermalSlip = (mode = 'RECEIPT') => {
    printThermalOrderSlip(order, mode);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-[#0F2B40]/50 backdrop-blur-[2px]" onClick={closeOrderInspector} />

      <div className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        {/* Top Drawer Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-[#0F2B40] px-5 py-4 text-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-extrabold tracking-tight">{order.id}</span>
              <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10.5px] font-semibold text-slate-200">
                {order.source}
              </span>
              {order.deliveryOtp && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 font-mono text-[10.5px] font-extrabold text-[#0F2B40]">
                  <KeyRound className="h-3 w-3" />
                  OTP {order.deliveryOtp}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {order.slot} · ₹{Number(order.amount).toLocaleString('en-IN')} ({order.paymentStatus})
            </p>
          </div>
          <button
            type="button"
            onClick={closeOrderInspector}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close order inspector"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Inspector Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Lifecycle Stepper & 1-Click Stage Advance */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Live Fulfilment Stage
                </div>
                <div className="text-sm font-extrabold text-[#0F2B40]">{order.status}</div>
              </div>
              {canEdit && nextStage && !isClosed && (
                <button
                  type="button"
                  onClick={() => advanceOrderStage(order.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#D32323] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#A91818] transition"
                >
                  <span>Move to {nextStage}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-7 gap-1 pt-1">
              {FLOW_STAGES.map((st, idx) => {
                const done = stageIdx >= idx;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => updateOrderStatus(order.id, st, order.riderId || undefined)}
                    title={`Set status: ${st}`}
                    className="group flex flex-col items-center gap-1 text-center disabled:cursor-default"
                  >
                    <div
                      className={`h-2 w-full rounded-full transition ${
                        done ? 'bg-[#D32323]' : 'bg-slate-200 group-hover:bg-slate-300'
                      }`}
                    />
                    <span
                      className={`text-[9px] leading-tight font-semibold truncate w-full ${
                        idx === stageIdx ? 'text-[#D32323] font-bold' : done ? 'text-slate-700' : 'text-slate-400'
                      }`}
                    >
                      {st.split('/')[0].split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1-Click Live Rider Dispatch */}
          <div className="rounded-2xl border border-cyan-200/80 bg-cyan-50/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-950">
                <Bike className="h-4 w-4 text-cyan-700" />
                <span>Rider</span>
              </div>
              {order.rider && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800">
                  {order.rider}
                </span>
              )}
            </div>

            {canEdit && !isClosed ? (
              <div className="flex flex-wrap items-center gap-2">
                {order.status === 'Rider Assigned' && (
                  <button
                    type="button"
                    onClick={() => updateOrderStatus(order.id, 'Packed')}
                    className="rounded-xl border border-cyan-300 bg-white px-3 py-2 text-xs font-bold text-cyan-900 hover:bg-cyan-100/50"
                  >
                    Take back from {order.rider || 'rider'}
                  </button>
                )}
                <select
                  value={order.riderId || ''}
                  onChange={(e) => {
                    if (e.target.value) assignRiderToOrder(order.id, e.target.value);
                  }}
                  className="flex-1 rounded-xl border border-cyan-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#D32323] focus:outline-none"
                >
                  <option value="">Select Rider to Dispatch...</option>
                  {(riders || []).filter((r) => r.isActive !== false).map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.fullName} ({r.isAvailable !== false ? 'Online' : 'Offline'}) · {r.vehicleNumber || 'EV'}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    closeOrderInspector();
                    setActiveModule('delivery');
                  }}
                  className="rounded-xl border border-cyan-300 bg-white px-3 py-2 text-xs font-bold text-cyan-900 hover:bg-cyan-100/50"
                >
                  Fleet
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                {order.rider ? `Handled by ${order.rider}` : 'No rider assigned.'}
              </p>
            )}
          </div>

          {/* Order Items & Cutting Instructions */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F2B40]">
                <ShoppingBag className="h-4 w-4 text-[#D32323]" />
                <span>Items &amp; Butcher Cut Instructions</span>
              </div>
              <span className="text-xs font-extrabold text-[#0F2B40]">
                ₹{Number(order.amount).toLocaleString('en-IN')}
              </span>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {Array.isArray(order.items) && order.items.length > 0 ? (
                order.items.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <div className="font-semibold text-[#0F2B40]">{it.productName || it.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {it.weightLabel || it.weight || '500g'} · Cut:{' '}
                        <span className="font-semibold text-slate-700">
                          {it.cuttingStyleName || it.cut || 'Standard'}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold text-[#0F2B40]">×{it.quantity || it.qty || 1}</div>
                      {it.lineTotalPaise ? (
                        <div className="text-[11px] text-slate-500">
                          ₹{Math.round(it.lineTotalPaise / 100)}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex items-center justify-between py-2">
                  <div>
                    <div className="font-semibold text-[#0F2B40]">{order.item}</div>
                    <div className="text-[11px] text-slate-500">
                      {order.weight} · Cut: <span className="font-semibold text-slate-700">{order.cut}</span>
                    </div>
                  </div>
                  <div className="font-bold text-[#0F2B40]">×{order.qty}</div>
                </div>
              )}
            </div>

            {order.note && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                <strong>Customer Note:</strong> {order.note}
              </div>
            )}
          </div>

          {/* Customer 360° Connected Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F2B40]">
                <User className="h-4 w-4 text-slate-700" />
                <span>Customer 360° Profile</span>
              </div>
              {customer360?.isRepeat && (
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200">
                  Repeat Buyer ({customer360.orderCount} orders)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-slate-50 p-2.5">
                <div className="text-[10.5px] text-slate-500">Customer Name</div>
                <div className="font-bold text-[#0F2B40]">{order.customer}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5">
                <div className="text-[10.5px] text-slate-500">Lifetime Value</div>
                <div className="font-bold text-emerald-700">
                  ₹{(customer360?.lifetimeSpend || order.amount).toLocaleString('en-IN')} ({customer360?.orderCount || 1}{' '}
                  orders)
                </div>
              </div>
            </div>

            <div className="flex items-start justify-between gap-2 text-xs text-slate-600">
              <div className="flex items-start gap-2 min-w-0">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>{order.address}</span>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.address || 'Hyderabad')}`}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-bold text-[#0F2B40] hover:border-[#D32323] hover:text-[#D32323]"
              >
                Google Maps ↗
              </a>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {cleanPhone10 && (
                <a
                  href={`tel:+91${cleanPhone10}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Phone className="h-3.5 w-3.5 text-slate-500" />
                  Call {cleanPhone10}
                </a>
              )}
              {cleanPhone10 && (
                <a
                  href={`https://wa.me/91${cleanPhone10}?text=${waText}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp Update
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  closeOrderInspector();
                  setActiveModule('crm');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Open CRM →
              </button>
            </div>
          </div>

          {/* Linked Support Tickets */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F2B40]">
                <MessageSquare className="h-4 w-4 text-[#D32323]" />
                <span>Linked Support Tickets ({linkedTickets.length})</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  closeOrderInspector();
                  setActiveModule('tickets');
                }}
                className="text-xs font-bold text-[#D32323] hover:underline"
              >
                Open Support Desk →
              </button>
            </div>

            {linkedTickets.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>No complaints or open tickets linked to this order.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {linkedTickets.map((t) => (
                  <div
                    key={t._id || t.ticketNumber}
                    className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#0F2B40] truncate">
                        {t.ticketNumber} · {t.subject}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">{t.category}</div>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200">
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {canPrintOrder(order.status) && (
              <>
                <button
                  type="button"
                  onClick={() => printThermalSlip('RECEIPT')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Order Receipt
                </button>
                <button
                  type="button"
                  onClick={() => printThermalSlip('KOT')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Kitchen KOT
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit && !isClosed && order.status !== 'On Hold' && (
              <button
                type="button"
                onClick={() => updateOrderStatus(order.id, 'On Hold')}
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                Hold
              </button>
            )}
            {canEdit && order.rawPaymentStatus === 'PAID' && order._id && (
              <button
                type="button"
                onClick={() => {
                  const reason = window.prompt(`Refund ₹${order.amount} for ${order.id}? Enter reason:`, 'Customer requested cancellation');
                  if (reason) initiateOrderRefund?.(order._id, order.amount, reason);
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Refund
              </button>
            )}
            {canEdit && !isClosed && (
              <button
                type="button"
                onClick={() =>
                  window.confirm(`Cancel order ${order.id} of ${order.customer}?${order.rawPaymentStatus === 'PAID' ? ' It is already paid, so refund it as well.' : ''}`) &&
                  updateOrderStatus(order.id, 'Cancelled')
                }
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel
              </button>
            )}
            <button
              type="button"
              onClick={closeOrderInspector}
              className="rounded-xl bg-[#0F2B40] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
