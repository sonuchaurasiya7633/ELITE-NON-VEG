'use client';
import React from 'react';
import { Timer } from 'lucide-react';
import { formatCountdown, useNow } from '../utils/useNow';

/** Time left until an accepted order should be packed. Hidden once it is packed. */
export default function ReadyCountdown({ order }) {
  const isRunning = Boolean(order.readyBy) && ['Confirmed', 'Cutting/Preparing'].includes(order.status);
  const now = useNow(isRunning);
  if (!isRunning) return null;

  const left = new Date(order.readyBy).getTime() - now;
  return (
    <div
      className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
        left > 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-red-600 text-white'
      }`}
    >
      <Timer className="h-3.5 w-3.5 shrink-0" />
      <span>{left > 0 ? `Ready in ${formatCountdown(left)}` : `Late by ${formatCountdown(left)}`}</span>
    </div>
  );
}
