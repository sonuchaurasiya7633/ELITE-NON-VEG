'use client';
import React from 'react';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Eye,
  KeyRound,
  MapPin,
  Phone,
  Printer,
  Scissors,
  ShoppingBasket,
  Utensils,
} from 'lucide-react';
import ReadyCountdown from './ReadyCountdown';

const FLOW_STAGES = [
  'New Order',
  'Confirmed',
  'Cutting/Preparing',
  'Packed',
  'Rider Assigned',
  'Out for Delivery',
  'Delivered',
];

export function canPrintOrder(status) {
  return !['Cancelled', 'Refunded'].includes(status);
}

export function getTwoColorStatusStyle(status) {
  if (status === 'New Order' || status === 'New') {
    return 'bg-[#D32323] text-white';
  }
  if (status === 'On Hold' || status === 'Awaiting Payment') {
    return 'bg-amber-100 text-amber-900 ring-1 ring-amber-300';
  }
  if (status === 'Delivered') {
    return 'bg-[#0F2B40] text-white';
  }
  if (status === 'Cancelled' || status === 'Refunded' || status === 'Refund Pending') {
    return 'bg-slate-200 text-slate-700';
  }
  return 'bg-[#FFF1F1] text-[#D32323] ring-1 ring-[#D32323]/25';
}

export default function OrderGridCard({
  order,
  riders = [],
  canEdit = true,
  onAccept,
  onNextStage,
  onAssignRider,
  onInspect,
  onPrint,
}) {
  const isNew = order.status === 'New Order' || order.status === 'New';
  const isHoldOrPending = order.status === 'On Hold' || order.status === 'Awaiting Payment';
  const isClosed = ['Delivered', 'Cancelled', 'Refunded'].includes(order.status);
  const isGrocery = order.orderCategory === 'Grocery';
  const stageIdx = FLOW_STAGES.indexOf(order.status);
  const nextStage =
    stageIdx >= 0 && stageIdx < FLOW_STAGES.length - 1 ? FLOW_STAGES[stageIdx + 1] : null;
  const progressPct =
    order.status === 'Delivered'
      ? 100
      : stageIdx >= 0
      ? Math.round(((stageIdx + 1) / FLOW_STAGES.length) * 100)
      : 15;

  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(20,21,24,0.06)] transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
      {/* Crisp 2-Color Top Accent Strip */}
      <div className={`h-1.5 w-full ${isGrocery ? 'bg-[#0F2B40]' : 'bg-[#D32323]'}`} />

      <div className="flex flex-1 flex-col p-4 space-y-3.5">
        {/* Header: Order ID + Category + Status */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onInspect?.(order.id)}
                className="text-sm font-extrabold tracking-tight text-[#0F2B40] hover:text-[#D32323] hover:underline"
              >
                {order.id}
              </button>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                  isGrocery
                    ? 'bg-[#0F2B40] text-white'
                    : 'bg-[#FFF1F1] text-[#D32323] ring-1 ring-[#D32323]/20'
                }`}
              >
                {isGrocery ? <ShoppingBasket className="h-2.5 w-2.5" /> : <Utensils className="h-2.5 w-2.5" />}
                {isGrocery ? 'Grocery' : 'Fresh Meat'}
              </span>
              {order.isFishPrebook && (
                <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                  Pre-Book
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              <span>{order.source}</span>
              <span>•</span>
              <span className="truncate max-w-[170px]">{order.slot}</span>
            </div>
          </div>

          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-bold tracking-tight ${getTwoColorStatusStyle(
              order.status
            )}`}
          >
            {order.status}
          </span>
        </div>

        {/* 2-Column Data Grid: Customer & Payment/OTP */}
        <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-[#F6F7F9] p-3 text-xs">
          <div className="min-w-0 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Customer</div>
            <div className="truncate font-bold text-[#0F2B40]">{order.customer}</div>
            {order.phone && (
              <div className="flex items-center gap-1 text-[11px] text-slate-600">
                <Phone className="h-3 w-3 shrink-0 text-slate-400" />
                <span className="truncate">{order.phone}</span>
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-1 border-l border-slate-200 pl-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bill &amp; OTP</div>
            <div className="text-base font-extrabold leading-tight text-[#0F2B40]">
              ₹{Number(order.amount || 0).toLocaleString('en-IN')}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10.5px] font-semibold text-slate-600">{order.paymentStatus}</span>
              {order.deliveryOtp && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[#0F2B40] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  <KeyRound className="h-2.5 w-2.5" />
                  {order.deliveryOtp}
                </span>
              )}
            </div>
          </div>
        </div>

        <ReadyCountdown order={order} />

        {/* Items & Cut Instructions */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-[#0F2B40] line-clamp-2">{order.item}</div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
            <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-[#0F2B40]">
              Qty: {order.qty} × {order.weight}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-[#FFF1F1] px-2 py-0.5 font-semibold text-[#D32323]">
              <Scissors className="h-3 w-3" />
              {order.cut}
            </span>
          </div>
          <div className="flex items-start gap-1.5 text-[11px] text-slate-500">
            <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
            <span className="line-clamp-1">{order.address}</span>
          </div>
          {order.note && (
            <div className="rounded-lg border border-[#D32323]/20 bg-[#FFF1F1] px-2.5 py-1.5 text-[11px] font-medium text-[#0F2B40]">
              <strong className="text-[#D32323]">Note:</strong> {order.note}
            </div>
          )}
        </div>

        {/* Clean 2-Color Progress Indicator */}
        {order.status !== 'Cancelled' && order.status !== 'Refunded' && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
              <span>Order Progress</span>
              <span className="font-bold text-[#0F2B40]">{progressPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  order.status === 'Delivered' ? 'bg-[#0F2B40]' : 'bg-[#D32323]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="border-t border-slate-100 bg-[#F9FAFB] px-4 py-3 space-y-2.5">
        {/* Live Rider Assignment Row */}
        {canEdit && !isClosed && riders.length > 0 ? (
          <div className="flex items-center gap-2">
            <Bike className="h-3.5 w-3.5 shrink-0 text-[#0F2B40]" />
            <select
              value={order.riderId || ''}
              onChange={(e) => {
                if (e.target.value) onAssignRider?.(order.id, e.target.value);
              }}
              aria-label={`Assign rider to ${order.id}`}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0F2B40] focus:border-[#D32323] focus:outline-none"
            >
              <option value="">{order.rider ? `Rider: ${order.rider}` : 'Assign Live Rider...'}</option>
              {riders.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.fullName} ({r.isAvailable !== false ? 'Online' : 'Offline'}) · {r.vehicleNumber || 'EV'}
                </option>
              ))}
            </select>
          </div>
        ) : order.rider ? (
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0F2B40]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#D32323]" />
            <span>Rider: {order.rider}</span>
          </div>
        ) : null}

        {/* Clear Action Buttons */}
        <div className="flex items-center gap-2">
          {canEdit && (isNew || isHoldOrPending) ? (
            <button
              type="button"
              onClick={() => onAccept?.(order.id)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D32323] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#A91818] transition"
            >
              {isHoldOrPending ? 'Approve & Confirm' : 'Accept Order'}
            </button>
          ) : canEdit && !isClosed && nextStage ? (
            <button
              type="button"
              onClick={() => onNextStage?.(order.id)}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#D32323] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#A91818] transition"
            >
              <span className="truncate">Next: {nextStage}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          ) : (
            <div className="flex-1 text-[11px] font-bold text-slate-500">
              {order.status === 'Delivered' ? '✓ Delivered & Verified' : order.status}
            </div>
          )}

          {onPrint && canPrintOrder(order.status) && (
            <button
              type="button"
              onClick={() => onPrint(order)}
              title="Print Order Slip"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-[#0F2B40] hover:bg-slate-100 transition"
            >
              <Printer className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onInspect?.(order.id)}
            title="Inspect Full Order & Customer 360"
            className="inline-flex items-center gap-1 rounded-xl bg-[#0F2B40] px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 transition"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Open</span>
          </button>
        </div>
      </div>
    </div>
  );
}
