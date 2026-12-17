'use client';
import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Button, Card, Chips, Empty, inputClass, LoadError, Loading, rupees, useLoad } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';

// Categorical colours in a fixed order that was checked for colour blindness. "Other" is always grey.
const COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17'];
const OTHER_COLOR = '#94a3b8';
const GRID = '#e2e8f0';
const AXIS = { fontSize: 12, fill: '#64748b' };
const MAX_SLICES = 6;

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_MS = 86_400_000;

// Dates are plain texts like "2026-01-31" (Indian days), so no time zone can move them.
const todayText = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const showDay = (day, options = { day: 'numeric', month: 'short' }) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { ...options, timeZone: 'UTC' });
const showRange = (from, to) => (from === to ? showDay(from) : `${showDay(from)} – ${showDay(to)}`);

function presetRange(id) {
  const today = todayText();
  const monthStart = `${today.slice(0, 7)}-01`;
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // 0: Monday
  switch (id) {
    case 'today':
      return [today, today];
    case 'yesterday':
      return [addDays(today, -1), addDays(today, -1)];
    case 'week':
      return [addDays(today, -weekday), today];
    case 'last30':
      return [addDays(today, -29), today];
    case 'month':
      return [monthStart, today];
    case 'lastMonth':
      return [`${addDays(monthStart, -1).slice(0, 7)}-01`, addDays(monthStart, -1)];
    case 'year':
      return [`${today.slice(0, 4)}-01-01`, today];
    default:
      return [addDays(today, -6), today];
  }
}
const PRESETS = [
  ['today', 'Today'],
  ['yesterday', 'Yesterday'],
  ['week', 'This week'],
  ['last7', 'Last 7 days'],
  ['month', 'This month'],
  ['lastMonth', 'Last month'],
  ['last30', 'Last 30 days'],
  ['year', 'This year'],
  ['custom', 'Own dates'],
];

const compact = (n) => (n >= 1e7 ? `${+(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `${+(n / 1e5).toFixed(1)}L` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : n.toLocaleString('en-IN'));
const money = (paise) => rupees(Math.round((paise || 0) / 100));
const hourLabel = (hour) => `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;

const METRICS = {
  sales: { label: 'Sales', value: (row) => row.salesPaise / 100, show: (n) => rupees(Math.round(n)), axis: (n) => `₹${compact(n)}` },
  orders: { label: 'Orders', value: (row) => row.orders, show: (n) => n.toLocaleString('en-IN'), axis: compact },
  average: {
    label: 'Average order',
    value: (row) => (row.orders ? row.salesPaise / row.orders / 100 : 0),
    show: (n) => rupees(Math.round(n)),
    axis: (n) => `₹${compact(n)}`,
  },
};

/** Sales of any period with graphs, compared with the same number of days before. */
export default function SalesReport() {
  const { notify } = useAdmin();
  const [preset, setPreset] = useState('last7');
  const [range, setRange] = useState(() => presetRange('last7'));
  const [group, setGroup] = useState('');
  const [metric, setMetric] = useState('sales');
  const [from, to] = range;
  const { data, error, loading, reload } = useLoad(`/analytics/business?from=${from}&to=${to}${group ? `&group=${group}` : ''}`);

  const choosePreset = (id) => {
    setPreset(id);
    setGroup('');
    if (id !== 'custom') setRange(presetRange(id));
  };
  const setDate = (index, value) => {
    if (!value) return;
    const next = [...range];
    next[index] = value;
    if (next[0] > next[1]) next[1 - index] = value;
    setGroup('');
    setRange(next);
  };

  // While a new period loads, the old graphs stay and fade
  const isStale = Boolean(data) && (data.from !== from || data.to !== to);

  const exportCsv = () => {
    const rows = [
      ['From', 'To', 'Sales (Rs)', 'Orders'],
      ...data.series.map((r) => [r.start, r.end, r.salesPaise / 100, r.orders]),
      [],
      ['Item', 'Sales (Rs)', 'Packs sold'],
      ...data.products.map((r) => [r.name, r.salesPaise / 100, r.count]),
      [],
      ['Category', 'Sales (Rs)', 'Packs sold'],
      ...data.categories.map((r) => [r.name, r.salesPaise / 100, r.count]),
      [],
      ['Area', 'Sales (Rs)', 'Orders'],
      ...data.areas.map((r) => [r.name, r.salesPaise / 100, r.count]),
    ];
    // A leading = + - @ would run as a formula in Excel
    const cell = (value) => `"${String(value ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const url = URL.createObjectURL(new Blob(['﻿', rows.map((row) => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-${data.from}-to-${data.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('The report is downloaded');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Chips label="Period" value={preset} onChange={choosePreset} options={PRESETS} />
        {preset === 'custom' && (
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <input type="date" aria-label="From" value={from} max={todayText()} onChange={(e) => setDate(0, e.target.value)} className={`${inputClass} !w-auto !py-1.5`} />
            to
            <input type="date" aria-label="To" value={to} max={todayText()} onChange={(e) => setDate(1, e.target.value)} className={`${inputClass} !w-auto !py-1.5`} />
          </div>
        )}
        {data && (
          <Button small icon={Download} onClick={exportCsv} className="ml-auto">
            Download
          </Button>
        )}
      </div>

      {error && <LoadError error={error} onRetry={reload} />}
      {!data && loading && <Loading />}
      {data && !error && (
        <div className={`space-y-4 transition-opacity ${isStale ? 'opacity-50' : ''}`} aria-busy={isStale}>
          <Headline data={data} />
          {data.sampleOrders > 0 && <Badge tone="gray">{data.sampleOrders} sample orders are not counted</Badge>}
          {data.kpis.orders === 0 ? (
            <Empty>No sales from {showRange(data.from, data.to)}. Choose another period.</Empty>
          ) : (
            <>
              <Trend data={data} metric={metric} setMetric={setMetric} setGroup={setGroup} />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Donut title="Meat or grocery" hint="Items, without delivery fee" rows={[...data.departments].sort((a, b) => b.name.localeCompare(a.name))} unit="packs" />
                <Donut title="Category" hint="Items, without delivery fee" rows={data.categories} unit="packs" />
                <Donut title="How customers pay" rows={data.payments} unit="orders" />
                <Donut title="Where orders come from" rows={data.channels} unit="orders" />
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <RankedBars title="Best selling items" hint="Items, without delivery fee" rows={data.products} unit="packs" />
                <RankedBars title="Best delivery areas" hint="PIN code and area" rows={data.areas} unit="orders" />
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <BusyTimes title="Busy hours" hint="When customers order" rows={data.hours.map((h) => ({ ...h, name: hourLabel(h.hour) }))} interval={2} />
                <BusyTimes title="Busy days" hint="Orders by day of the week" rows={data.weekdays.map((d) => ({ ...d, name: WEEKDAYS[d.weekday] }))} interval={0} />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Headline({ data }) {
  const { kpis, previous } = data;
  const cards = [
    { label: 'Sales', value: money(kpis.salesPaise), now: kpis.salesPaise, before: previous.salesPaise, was: money(previous.salesPaise) },
    { label: 'Orders', value: kpis.orders.toLocaleString('en-IN'), now: kpis.orders, before: previous.orders, was: previous.orders },
    { label: 'Average order', value: money(kpis.averagePaise), now: kpis.averagePaise, before: previous.averagePaise, was: money(previous.averagePaise) },
    {
      label: 'Customers',
      value: kpis.customers.toLocaleString('en-IN'),
      now: kpis.customers,
      before: previous.customers,
      was: previous.customers,
      extra: `${kpis.newCustomers} new, ${kpis.customers - kpis.newCustomers} came back`,
    },
  ];
  const small = [
    ['Delivery fees earned', money(kpis.deliveryFeePaise)],
    ['Coupon discounts', money(kpis.discountPaise)],
    ['Refunds', money(kpis.refundPaise)],
    ['Cancelled or not delivered', kpis.cancelled],
    ['Online payment not finished', kpis.notPaid],
  ];
  return (
    <section className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-600">{card.label}</div>
            <div className="mt-1 text-2xl font-bold text-[#0F2B40]">{card.value}</div>
            <Change now={card.now} before={card.before} />
            <div className="text-[11px] text-slate-500">
              {card.was} in the {data.days === 1 ? 'day' : `${data.days} days`} before
            </div>
            {card.extra && <div className="mt-1 text-xs text-slate-600">{card.extra}</div>}
          </div>
        ))}
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] shadow-sm sm:grid-cols-3 lg:grid-cols-5">
        {small.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="font-semibold text-[#0F2B40]">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Change({ now, before }) {
  if (!before) return <div className="mt-1 text-xs text-slate-500">{now ? 'Nothing to compare with' : ' '}</div>;
  const percent = Math.round(((now - before) / before) * 100);
  if (percent === 0) return <div className="mt-1 text-xs font-semibold text-slate-600">Same as before</div>;
  const isUp = percent > 0;
  const Icon = isUp ? ArrowUpRight : ArrowDownRight;
  return (
    <div className={`mt-1 inline-flex items-center gap-0.5 text-xs font-semibold ${isUp ? 'text-emerald-700' : 'text-[#A91818]'}`}>
      <Icon className="h-3.5 w-3.5" /> {Math.abs(percent)}% {isUp ? 'more' : 'less'}
    </div>
  );
}

function TipBox({ title, lines }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 text-slate-500">{title}</div>
      {lines.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-5">
          <strong className="text-[#0F2B40]">{value}</strong>
          <span className="text-slate-500">{label}</span>
        </div>
      ))}
    </div>
  );
}

function Trend({ data, metric, setMetric, setGroup }) {
  const { label, value, show, axis } = METRICS[metric];
  const isMonth = data.group === 'month';
  const rows = data.series.map((row) => ({
    ...row,
    name: isMonth ? showDay(row.start, { month: 'short', year: '2-digit' }) : showDay(row.start),
    value: value(row),
  }));
  const groups = [['day', 'Days'], ...(data.days > 7 ? [['week', 'Weeks']] : []), ...(data.days > 31 ? [['month', 'Months']] : [])].filter(([id]) => id !== 'day' || data.days <= 92);

  return (
    <Card
      title={`${label} by ${data.group}`}
      hint={showRange(data.from, data.to)}
      action={
        <div className="flex flex-wrap gap-4">
          <Chips label="What to show" value={metric} onChange={setMetric} options={Object.entries(METRICS).map(([id, m]) => [id, m.label])} />
          {groups.length > 1 && <Chips label="Bars" value={data.group} onChange={setGroup} options={groups} />}
        </div>
      }
    >
      <div className="h-72" role="img" aria-label={`${label} by ${data.group}. The numbers are in the table below.`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={12} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={56} tickFormatter={axis} allowDecimals={false} />
            <Tooltip
              cursor={{ fill: '#f1f5f9' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const row = active && payload?.[0]?.payload;
                return row ? (
                  <TipBox
                    title={showRange(row.start, row.end)}
                    lines={[
                      ['sales', money(row.salesPaise)],
                      ['orders', row.orders],
                      ['average order', METRICS.average.show(METRICS.average.value(row))],
                    ]}
                  />
                ) : null;
              }}
            />
            <Bar dataKey="value" name={label} fill={COLORS[0]} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-[13px]">
        <summary className="cursor-pointer text-xs font-semibold text-slate-600">Show as a table</summary>
        <div className="mt-2 max-h-72 overflow-auto rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,43,64,0.04)]">
          <table className="admin-table w-full text-left text-[13px]">
            <thead>
              <tr>
                <th>Date</th>
                <th className="text-right">Sales</th>
                <th className="text-right">Orders</th>
                <th className="text-right">Average order</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map((row) => (
                <tr key={row.start}>
                  <td className="py-1.5 pr-3">{showRange(row.start, row.end)}</td>
                  <td className="px-3 py-1.5 text-right">{money(row.salesPaise)}</td>
                  <td className="px-3 py-1.5 text-right">{row.orders}</td>
                  <td className="py-1.5 pl-3 text-right">{METRICS.average.show(METRICS.average.value(row))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}

/** Pie chart with the name, amount and share of every slice beside it. Small slices are put together. */
function Donut({ title, hint, rows, unit }) {
  const shown = rows.length > MAX_SLICES ? rows.slice(0, MAX_SLICES - 1) : rows;
  const rest = rows.slice(shown.length);
  const slices = [
    ...shown.map((row, i) => ({ ...row, color: row.name === 'Other' ? OTHER_COLOR : COLORS[i] })),
    ...(rest.length
      ? [
          {
            name: `${rest.length} others`,
            salesPaise: rest.reduce((sum, r) => sum + r.salesPaise, 0),
            count: rest.reduce((sum, r) => sum + r.count, 0),
            color: OTHER_COLOR,
          },
        ]
      : []),
  ];
  const total = slices.reduce((sum, r) => sum + r.salesPaise, 0);
  const share = (row) => (total ? Math.round((row.salesPaise / total) * 100) : 0);

  return (
    <Card title={title} hint={hint}>
      <div className="relative mx-auto h-40 w-40" role="img" aria-label={slices.map((r) => `${r.name} ${share(r)}%`).join(', ')}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={slices} dataKey="salesPaise" nameKey="name" innerRadius={48} outerRadius={76} startAngle={90} endAngle={-270} stroke="#ffffff" strokeWidth={2} isAnimationActive={false}>
              {slices.map((row) => (
                <Cell key={row.name} fill={row.color} />
              ))}
            </Pie>
            <Tooltip
              isAnimationActive={false}
              wrapperStyle={{ zIndex: 10 }}
              content={({ active, payload }) => {
                const row = active && payload?.[0]?.payload;
                return row ? (
                  <TipBox
                    title={row.name}
                    lines={[
                      ['sales', money(row.salesPaise)],
                      [unit, row.count],
                    ]}
                  />
                ) : null;
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-4 space-y-1.5 text-[13px]">
        {slices.map((row) => (
          <li key={row.name} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: row.color }} />
            <span className="min-w-0 flex-1 truncate text-slate-700" title={row.name}>
              {row.name}
            </span>
            <span className="text-xs text-slate-500">{money(row.salesPaise)}</span>
            <strong className="w-9 text-right text-[#0F2B40]">{share(row)}%</strong>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function RankedBars({ title, hint, rows, unit }) {
  const max = Math.max(1, ...rows.map((r) => r.salesPaise));
  return (
    <Card title={title} hint={hint}>
      {rows.length === 0 ? (
        <Empty>Nothing in this period.</Empty>
      ) : (
        <ol className="space-y-2.5 text-[13px]">
          {rows.map((row) => (
            <li key={row.name} title={`${row.count} ${unit}`}>
              <div className="flex justify-between gap-3">
                <span className="min-w-0 truncate text-slate-700">{row.name}</span>
                <span className="shrink-0">
                  <strong className="text-[#0F2B40]">{money(row.salesPaise)}</strong> <span className="text-xs text-slate-500">{row.count} {unit}</span>
                </span>
              </div>
              <div className="mt-1 h-2 rounded-r bg-slate-100">
                <div className="h-2 rounded-r" style={{ width: `${Math.max(1, (row.salesPaise / max) * 100)}%`, background: COLORS[0] }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function BusyTimes({ title, hint, rows, interval }) {
  const best = rows.reduce((top, row) => (row.orders > top.orders ? row : top), rows[0]);
  return (
    <Card title={title} hint={`${hint}. Most orders: ${best.name} (${best.orders})`}>
      <div className="h-52" role="img" aria-label={`${title}: ${rows.filter((r) => r.orders).map((r) => `${r.name} ${r.orders}`).join(', ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval={interval} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} width={36} allowDecimals={false} />
            <Tooltip
              cursor={{ fill: '#f1f5f9' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const row = active && payload?.[0]?.payload;
                return row ? (
                  <TipBox
                    title={row.name}
                    lines={[
                      ['orders', row.orders],
                      ['sales', money(row.salesPaise)],
                    ]}
                  />
                ) : null;
              }}
            />
            <Bar dataKey="orders" fill={COLORS[0]} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
