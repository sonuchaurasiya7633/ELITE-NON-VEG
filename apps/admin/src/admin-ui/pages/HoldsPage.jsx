'use client';
import React from 'react';
import { Globe, PauseCircle, ShieldCheck } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

const HOLD_STATES = [
  'Active',
  'Temporarily Unavailable',
  'Pre-book Only',
  'Scheduled Hold',
  'Maintenance',
  'Hidden',
];

export default function HoldsPage() {
  const { holds, updateHoldState, can } = useAdmin();
  const canEdit = can('holds', 'edit');

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <div className="flex items-center gap-2 font-bold">
          <ShieldCheck className="h-4 w-4" />
          <span>Safe Outage & Paid-Order Protection Rules Active</span>
        </div>
        <p className="mt-1 leading-relaxed">
          Temporary holds preserve SEO landing pages, disable Add-to-Cart/Checkout with suggested alternatives, and{' '}
          <strong>never silently cancel existing paid orders</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {holds.map((h) => (
          <div key={h.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                    {h.scope}
                  </span>
                  <h3 className="text-sm font-bold text-[#0F2B40]">{h.target}</h3>
                </div>
                <p className="mt-1 text-xs text-slate-600">{h.reason}</p>
              </div>

              <div className="flex items-center gap-2">
                <PauseCircle className="h-4 w-4 text-slate-400" />
                <select
                  disabled={!canEdit}
                  value={h.state}
                  onChange={(e) => updateHoldState(h.id, e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0F2B40]"
                >
                  {HOLD_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-600 sm:grid-cols-4">
              <div>
                <span className="font-semibold text-slate-800">Expected Return:</span> {h.expectedReturn}
              </div>
              <div className="flex items-center gap-1">
                <Globe className="h-3.5 w-3.5 text-emerald-600" />
                <span>SEO Landing Preserved: {h.seoPreserved ? 'Yes' : 'No'}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-800">Paid Orders Protected:</span> {h.paidOrdersProtected}
              </div>
              <div>
                <span className="font-semibold text-slate-800">Auto-Resume:</span> {h.autoResume ? 'Enabled' : 'Manual'}
              </div>
            </div>

            {h.customerMsg && (
              <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <span className="font-semibold">Storefront Notice:</span> {h.customerMsg}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
