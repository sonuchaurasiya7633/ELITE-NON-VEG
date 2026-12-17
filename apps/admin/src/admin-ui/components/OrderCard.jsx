'use client';
import React, { useState } from 'react';
import { ArrowRight, Bike, Check, MapPin, Phone, Printer } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { DEPARTMENT_NAMES, stepOf, timeAgo } from '../data/orderSteps';
import { printThermalOrderSlip } from '../utils/thermalPrint';
import ReadyCountdown from './ReadyCountdown';
import { Badge, Button, inputClass, rupees } from './ui';

const MAX_ITEMS = 4;

function Payment({ order }) {
  if (['PAID', 'COD_COLLECTED'].includes(order.rawPaymentStatus)) return <Badge tone="green">Paid</Badge>;
  if (order.rawPaymentStatus === 'COD_PENDING') return <Badge tone="amber">Collect cash</Badge>;
  return <Badge tone="gray">{order.paymentStatus}</Badge>;
}

/** One order with everything the shop needs and one main button for the next step. */
export default function OrderCard({ order }) {
  const { riders, updateOrderStatus, answerOrder, assignRiderToOrder, openOrderInspector, allowed } = useAdmin();
  const [riderId, setRiderId] = useState('');
  const [busy, setBusy] = useState(false);
  const step = stepOf(order);

  const run = async (action) => {
    setBusy(true);
    await action();
    setBusy(false);
  };
  const moveTo = (status) => run(() => updateOrderStatus(order.id, status));
  const accept = () =>
    run(() => (order.needsAnswer ? answerOrder(order, { action: 'accept', prepMinutes: 30 }) : updateOrderStatus(order.id, 'Confirmed')));

  const nextButton = () => {
    if (step === 'new') {
      return (
        <Button kind="primary" busy={busy} icon={Check} onClick={accept} className="flex-1">
          {order.status === 'On Hold' ? 'Confirm order' : 'Accept'}
        </Button>
      );
    }
    if (step === 'prepare') {
      return (
        <Button kind="primary" busy={busy} icon={Check} onClick={() => moveTo('Packed')} className="flex-1">
          Packed, ready
        </Button>
      );
    }
    if (step === 'ready' || order.status === 'Delivery Failed') {
      return (
        <div className="flex min-w-0 flex-1 gap-1.5">
          <select
            value={riderId}
            onChange={(e) => setRiderId(e.target.value)}
            aria-label={`Rider for ${order.id}`}
            className={`${inputClass} min-w-0 flex-1 !px-2 !py-1.5`}
          >
            <option value="">Choose a rider</option>
            {riders
              .filter((r) => r.isActive !== false && r.kycStatus !== 'REJECTED')
              .map((r) => (
                <option key={r._id} value={r._id}>
                  {r.fullName}
                  {r.isAvailable === false ? ' (offline)' : ''}
                </option>
              ))}
          </select>
          <Button kind="primary" busy={busy} disabled={!riderId} onClick={() => run(() => assignRiderToOrder(order.id, riderId))}>
            Give
          </Button>
        </div>
      );
    }
    if (order.status === 'Rider Assigned') {
      return (
        <Button kind="primary" busy={busy} icon={ArrowRight} onClick={() => moveTo('Out for Delivery')} className="flex-1">
          Rider has left
        </Button>
      );
    }
    if (order.status === 'Out for Delivery') {
      const cash = order.rawPaymentStatus === 'COD_PENDING' ? `, and ${rupees(order.amount)} cash was collected` : '';
      return (
        <Button
          kind="green"
          busy={busy}
          icon={Check}
          onClick={() => window.confirm(`Order ${order.id}: the customer has received it${cash}?`) && moveTo('Delivered')}
          className="flex-1"
        >
          Delivered
        </Button>
      );
    }
    return <span className="flex-1 text-xs font-semibold text-slate-500">{step === 'unpaid' ? 'Customer has not paid yet' : order.status}</span>;
  };

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <button type="button" onClick={() => openOrderInspector(order.id)} className="text-sm font-bold text-[#0F2B40] hover:underline">
            {order.id}
          </button>
          <div className="text-[11px] text-slate-500">
            {order.source} · {timeAgo(order.createdAt)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm font-bold text-[#0F2B40]">{rupees(order.amount)}</div>
          <Payment order={order} />
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-1 empty:hidden">
        {order.department !== 'MEAT' && <Badge tone="blue">{DEPARTMENT_NAMES[order.department]}</Badge>}
        {order.status === 'On Hold' && <Badge tone="amber">On hold</Badge>}
        {order.isFishPrebook && <Badge tone="purple">Fish, next morning</Badge>}
        {order.status === 'Delivery Failed' && <Badge tone="red">Could not deliver</Badge>}
      </div>

      <ul className="mt-2 space-y-1 rounded-lg bg-slate-50 px-2.5 py-2 text-[13px] text-[#0F2B40]">
        {order.items.slice(0, MAX_ITEMS).map((item, i) => (
          <li key={i} className="flex gap-2">
            <strong className="shrink-0">{item.quantity} ×</strong>
            <span className="min-w-0">
              {item.productName} <span className="text-slate-500">{item.weightLabel}</span>
              {item.cuttingStyleName && item.cuttingStyleName !== 'Standard Cut' && (
                <span className="block text-xs font-semibold text-[#D32323]">{item.cuttingStyleName}</span>
              )}
            </span>
          </li>
        ))}
        {order.items.length > MAX_ITEMS && <li className="text-xs text-slate-500">+ {order.items.length - MAX_ITEMS} more, see Details</li>}
      </ul>
      {order.note && <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">Note: {order.note}</p>}
      {order.status === 'On Hold' && order.internalNotes && <p className="mt-2 text-xs text-slate-600">{order.internalNotes}</p>}

      <div className="mt-2 space-y-1 text-xs text-slate-600">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-semibold text-[#0F2B40]">{order.customer}</span>
          {order.phone && (
            <a href={`tel:${order.phone}`} className="inline-flex shrink-0 items-center gap-1 text-[#0F2B40] hover:underline">
              <Phone className="h-3.5 w-3.5" /> {order.phone}
            </a>
          )}
        </div>
        {order.channel !== 'POS' && (
          <div className="flex gap-1">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="line-clamp-2">{order.address}</span>
          </div>
        )}
        {order.rider && (
          <div className="flex items-center gap-1 font-semibold text-[#0F2B40]">
            <Bike className="h-3.5 w-3.5" /> {order.rider}
          </div>
        )}
      </div>
      <div className="mt-2 empty:hidden">
        <ReadyCountdown order={order} />
      </div>

      <div className="mt-3 flex">
        {allowed('orders:status') ? nextButton() : <span className="flex-1 text-xs font-semibold text-slate-500">{order.status}</span>}
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
        <Button small icon={Printer} disabled={order.status === 'Cancelled'} onClick={() => printThermalOrderSlip(order, 'RECEIPT')}>
          Print
        </Button>
        <Button small onClick={() => openOrderInspector(order.id)}>
          Details
        </Button>
      </div>
    </article>
  );
}
