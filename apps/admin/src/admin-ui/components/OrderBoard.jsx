'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiRequest, mapDbOrderToUi, useAdmin } from '../context/AdminContext';
import { isForDepartment, isOpenOrder, OPEN_STEPS, stepOf } from '../data/orderSteps';
import OrderCard from './OrderCard';
import { Button, Chips, Empty, SearchBox } from './ui';

export const COUNTER_OPTIONS = [
  ['', 'Everything'],
  ['MEAT', 'Meat & fish'],
  ['GROCERY', 'Grocery'],
];

/** All orders by step. `department` fixes it to one counter of the shop, e.g. "GROCERY". */
export default function OrderBoard({ department: fixedDepartment }) {
  const { orders, allowed, openModule, notify } = useAdmin();
  const [view, setView] = useState('open');
  const [chosen, setChosen] = useState('');
  const [search, setSearch] = useState('');
  const [older, setOlder] = useState(null); // Found on the server, not in the list of this screen
  const department = fixedDepartment || chosen;

  const mine = useMemo(() => orders.filter((o) => isForDepartment(o, department)), [orders, department]);
  const query = search.trim().toLowerCase();
  useEffect(() => setOlder(null), [query]);

  const matches = query
    ? mine.filter((o) => `${o.id} ${o.customer} ${o.phone} ${o.address} ${o.items.map((i) => i.productName).join(' ')}`.toLowerCase().includes(query))
    : mine;
  const inStep = (step) => matches.filter((o) => stepOf(o) === step);
  const count = (step) => mine.filter((o) => stepOf(o) === step).length;

  const findOlder = async () => {
    try {
      const res = await apiRequest(`/orders?q=${encodeURIComponent(search.trim())}`);
      const known = new Set(matches.map((o) => o.id));
      setOlder(res.data.map(mapDbOrderToUi).filter((o) => !known.has(o.id) && isForDepartment(o, department)));
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // The four steps side by side, or one list
  const list = query ? [...matches, ...(older || [])] : view === 'open' ? null : inStep(view);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Chips
          label="Orders by step"
          value={query ? '' : view}
          onChange={(next) => {
            setSearch('');
            setView(next);
          }}
          options={[
            ['open', 'All open', mine.filter(isOpenOrder).length],
            ...OPEN_STEPS.map((step) => [step.id, step.title, count(step.id)]),
            ['unpaid', 'Not paid', count('unpaid')],
            ['done', 'Finished'],
          ]}
        />
        {!fixedDepartment && <Chips label="Counter" value={chosen} onChange={setChosen} options={COUNTER_OPTIONS} />}
        <div className="flex min-w-0 basis-full flex-wrap items-center gap-2 xl:flex-1 xl:basis-0 xl:justify-end">
          <SearchBox value={search} onChange={setSearch} placeholder="Order no., name or phone" />
          {allowed('orders:create') && (
            <Button kind="primary" icon={Plus} onClick={() => openModule('orders', 'new')}>
              New order
            </Button>
          )}
        </div>
      </div>

      {list ? (
        <>
          {list.length === 0 ? (
            <Empty>{query ? 'No order matches.' : 'No orders here.'}</Empty>
          ) : (
            <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {list.map((o) => (
                <OrderCard key={o.id} order={o} />
              ))}
            </div>
          )}
          {query.length > 2 && !older && (
            <div className="text-center">
              <Button onClick={findOlder}>Search in older orders too</Button>
            </div>
          )}
          {older?.length === 0 && <p className="text-center text-xs text-slate-500">Nothing more in older orders.</p>}
        </>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
          {OPEN_STEPS.map((step) => {
            const cards = inStep(step.id);
            return (
              <section key={step.id} aria-label={step.title} className="rounded-xl bg-slate-200/60 p-2.5">
                <header className="mb-2 flex items-baseline justify-between px-1">
                  <h3 className="text-sm font-bold text-[#0F2B40]">
                    {step.title} <span className="font-semibold text-slate-500">{cards.length}</span>
                  </h3>
                  <span className="text-[11px] text-slate-500">{step.hint}</span>
                </header>
                <div className="space-y-2.5">
                  {cards.map((o) => (
                    <OrderCard key={o.id} order={o} />
                  ))}
                  {cards.length === 0 && (
                    <p className="rounded-lg border border-dashed border-slate-300 py-5 text-center text-xs text-slate-500">Nothing here</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
