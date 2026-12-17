'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, ChevronLeft, ChevronRight, Minus, Plus, Printer, Volume2, VolumeX, X } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { isSoundBlocked, ringForOrder, stopVibration } from '../utils/orderRing';
import { printThermalOrderSlip } from '../utils/thermalPrint';
import { formatCountdown, useNow } from '../utils/useNow';

const ACCEPT_WINDOW_MS = 5 * 60 * 1000;
const RING_EVERY_MS = 3000;
const DEFAULT_PREP_MINUTES = 30;
const REJECT_REASONS = ['Item out of stock', 'Shop is closed', 'Too many orders right now', 'Cannot deliver to this address'];
const rupees = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
const linePrice = (item) => Math.round((Number(item.lineTotalPaise) || 0) / 100);

/** Rings and shows every new website order until somebody accepts or rejects it, on any admin page. */
export default function IncomingOrderPopup() {
  const { orders, can, soundEnabled, setSoundEnabled, answerOrder } = useAdmin();
  const canAnswer = can('orders', 'edit');
  const waiting = useMemo(
    () => (canAnswer ? orders.filter((o) => o.needsAnswer).sort((a, b) => new Date(a.acceptBy) - new Date(b.acceptBy)) : []),
    [orders, canAnswer]
  );

  const [selectedId, setSelectedId] = useState(null);
  const [isOpen, setIsOpen] = useState(true);
  const [prepMinutes, setPrepMinutes] = useState({});
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const knownIds = useRef(new Set());
  const now = useNow(waiting.length > 0);

  // A new order opens the popup again after it was closed.
  useEffect(() => {
    if (waiting.some((o) => !knownIds.current.has(o.id))) setIsOpen(true);
    knownIds.current = new Set(waiting.map((o) => o.id));
  }, [waiting]);

  const isRinging = waiting.length > 0 && soundEnabled;
  useEffect(() => {
    if (!isRinging) return undefined;
    const ring = () => ringForOrder().then(() => setSoundBlocked(isSoundBlocked()));
    ring();
    const timer = window.setInterval(ring, RING_EVERY_MS);
    return () => {
      window.clearInterval(timer);
      stopVibration();
    };
  }, [isRinging]);

  const index = Math.max(0, waiting.findIndex((o) => o.id === selectedId));
  const order = waiting[index];
  const orderId = order?.id;
  useEffect(() => {
    setRejecting(false);
    setReason('');
  }, [orderId]);

  if (!order) return null;

  const left = new Date(order.acceptBy).getTime() - now;
  const isLate = left <= 0;
  const timeText = isLate ? `late by ${formatCountdown(left)}` : formatCountdown(left);

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-20 left-1/2 z-[70] inline-flex -translate-x-1/2 items-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white shadow-2xl lg:bottom-6 ${
          isLate ? 'bg-red-600' : 'bg-emerald-600'
        }`}
      >
        <BellRing className="h-4 w-4 animate-bounce" />
        {waiting.length} new order{waiting.length > 1 ? 's' : ''} waiting • {timeText}
      </button>
    );
  }

  const isPaid = order.rawPaymentStatus === 'PAID';
  const prep = prepMinutes[order.id] ?? DEFAULT_PREP_MINUTES;
  const changePrep = (delta) =>
    setPrepMinutes((prev) => ({ ...prev, [order.id]: Math.min(180, Math.max(5, prep + delta)) }));
  const show = (next) => setSelectedId(waiting[(next + waiting.length) % waiting.length].id);
  const send = async (answer) => {
    setBusy(true);
    await answerOrder(order, answer);
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0F2B40]/70 p-3 backdrop-blur-[2px]">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="incoming-order-title"
        className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5">
          <h2 id="incoming-order-title" className="text-base font-extrabold text-[#0F2B40]">
            {waiting.length} new order{waiting.length > 1 ? 's' : ''}
          </h2>
          <div className="flex items-center gap-2">
            {waiting.length > 1 && (
              <div className="flex items-center gap-1 text-xs font-bold text-slate-600">
                <button type="button" onClick={() => show(index - 1)} aria-label="Previous order" className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span>{index + 1} / {waiting.length}</span>
                <button type="button" onClick={() => show(index + 1)} aria-label="Next order" className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50"
            >
              {soundEnabled ? 'Mute' : 'Unmute'}
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button type="button" onClick={() => setIsOpen(false)} aria-label="Close for now" className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {soundEnabled && soundBlocked && (
          <p className="bg-amber-100 px-5 py-2 text-xs font-bold text-amber-900">
            The browser is blocking the sound. Click anywhere on this page to turn it on.
          </p>
        )}

        <div className="overflow-y-auto px-5 pb-4">
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <div className="bg-[#FFE3E3] px-4 py-2 text-[11px] font-extrabold uppercase tracking-widest text-[#A91818]">
              {order.source} {order.isFishPrebook ? '• Seafood, next morning' : '• Same-day delivery'}
            </div>
            <div className="space-y-3.5 p-4 text-sm text-slate-800">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="font-bold">
                  {order.id}{' '}
                  <span className="font-semibold text-slate-500">
                    | {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                  </span>
                </div>
                <div className="text-right">
                  <div className="font-bold">{order.customer}</div>
                  <a href={`tel:${order.phone}`} className="text-xs font-semibold text-blue-700">{order.phone}</a>
                </div>
              </div>

              {order.apiStatus === 'ON_HOLD' && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                  On hold: {order.internalNotes || 'check the stock before you accept.'}
                </p>
              )}
              {order.note && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-800">Customer note: {order.note}</p>
              )}

              <ul className="space-y-2.5 border-t border-slate-100 pt-3">
                {order.items.map((item, i) => (
                  <li key={item._id || i} className="flex justify-between gap-3">
                    <div>
                      <div className="font-bold">{item.quantity} x {item.productName}</div>
                      <div className="text-xs text-slate-500">
                        {item.weightLabel} • Cut: <strong className="text-slate-800">{item.cuttingStyleName || 'Standard Cut'}</strong>
                      </div>
                    </div>
                    <span className="font-semibold">{rupees(linePrice(item))}</span>
                  </li>
                ))}
              </ul>

              <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                {order.discount > 0 && (
                  <div className="flex justify-between"><span>Discount</span><span>-{rupees(order.discount)}</span></div>
                )}
                <div className="flex justify-between">
                  <span>Delivery charge</span><span>{order.deliveryFee > 0 ? rupees(order.deliveryFee) : 'Free'}</span>
                </div>
              </div>
              <div className="flex items-center justify-between border-y border-slate-200 py-2.5 font-extrabold">
                <span className="flex items-center gap-2">
                  Total Bill
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] ${isPaid ? 'border-emerald-600 text-emerald-700' : 'border-amber-500 text-amber-700'}`}>
                    {isPaid ? 'PAID' : 'CASH ON DELIVERY'}
                  </span>
                </span>
                <span>{rupees(order.amount)}</span>
              </div>
              <p className="text-xs text-slate-600"><strong>Deliver to:</strong> {order.address}</p>
              <p className="text-xs text-slate-600"><strong>Slot:</strong> {order.slot}</p>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  {order.isFishPrebook ? 'Print' : 'Set preparation time'}
                </span>
                <div className="flex gap-2">
                  {['KOT', 'RECEIPT'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => printThermalOrderSlip(order, mode)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50"
                    >
                      <Printer className="h-3.5 w-3.5" /> {mode === 'KOT' ? 'KOT' : 'ORDER'}
                    </button>
                  ))}
                </div>
              </div>
              {!order.isFishPrebook && (
                <div className="flex items-stretch overflow-hidden rounded-xl border border-slate-400 text-sm font-bold">
                  <button type="button" onClick={() => changePrep(-5)} disabled={prep <= 5} aria-label="5 minutes less" className="flex flex-1 justify-center py-2.5 text-blue-700 hover:bg-blue-50 disabled:opacity-40">
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="flex flex-[3] items-center justify-center border-x border-slate-400">{prep} mins</span>
                  <button type="button" onClick={() => changePrep(5)} disabled={prep >= 180} aria-label="5 minutes more" className="flex flex-1 justify-center py-2.5 text-blue-700 hover:bg-blue-50 disabled:opacity-40">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 bg-white px-5 py-4">
          {rejecting ? (
            <div className="space-y-3">
              <div className="text-sm font-extrabold text-[#0F2B40]">Why are you rejecting this order?</div>
              <div className="flex flex-wrap gap-2">
                {REJECT_REASONS.map((text) => (
                  <button
                    key={text}
                    type="button"
                    onClick={() => setReason(text)}
                    aria-pressed={reason === text}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
                      reason === text ? 'border-red-600 bg-red-600 text-white' : 'border-slate-300 text-slate-700 hover:border-red-400'
                    }`}
                  >
                    {text}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-500">
                The customer sees this reason.{isPaid && ` ${rupees(order.amount)} will be refunded to the customer.`}
              </p>
              <div className="flex gap-3">
                <button type="button" onClick={() => setRejecting(false)} disabled={busy} className="flex-1 rounded-xl border border-slate-300 py-3 text-sm font-bold text-slate-700">
                  Back
                </button>
                <button
                  type="button"
                  disabled={!reason || busy}
                  onClick={() => send({ action: 'reject', reason })}
                  className="flex-[2] rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {isPaid ? `Reject & refund ${rupees(order.amount)}` : 'Reject order'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-3">
              <button type="button" onClick={() => setRejecting(true)} disabled={busy} className="flex-1 rounded-xl border border-red-500 py-3.5 text-sm font-bold text-red-600 hover:bg-red-50">
                Reject
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => send({ action: 'accept', ...(order.isFishPrebook ? {} : { prepMinutes: prep }) })}
                className={`relative flex-[2] overflow-hidden rounded-xl py-3.5 text-sm font-extrabold text-white disabled:opacity-60 ${
                  isLate ? 'animate-pulse bg-red-600' : 'bg-emerald-500'
                }`}
              >
                {!isLate && (
                  <span
                    className="absolute inset-y-0 left-0 bg-emerald-700 transition-[width] duration-1000 ease-linear"
                    style={{ width: `${Math.min(100, (left / ACCEPT_WINDOW_MS) * 100)}%` }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative">Accept order ({timeText})</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
