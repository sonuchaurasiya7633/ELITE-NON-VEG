'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, Printer, Trash2 } from 'lucide-react';
import { COUNTER_OPTIONS } from '../../components/OrderBoard';
import { Badge, Button, Card, Chips, Empty, IconButton, inputClass, LoadError, Loading, rupees, SearchBox, TextField, useLoad, useSave } from '../../components/ui';
import { apiRequest, isGroceryCategoryName, mapDbOrderToUi, useAdmin } from '../../context/AdminContext';
import { printThermalOrderSlip } from '../../utils/thermalPrint';

const CHANNELS = [
  ['PHONE', 'Phone call'],
  ['WHATSAPP', 'WhatsApp'],
  ['POS', 'Shop counter'],
];
const DELIVERY_PAYMENTS = [
  ['COD', 'Cash on delivery'],
  ['UPI', 'Already paid by UPI'],
];
const COUNTER_PAYMENTS = [
  ['CASH', 'Cash'],
  ['UPI', 'UPI'],
];
const EMPTY_CUSTOMER = { name: '', phone: '', address: '', pincode: '', note: '', coupon: '' };
const newRequestId = () => `${Date.now()}-${Array.from(window.crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('')}`;
const compact = (text) => String(text).replace(/\s/g, '').toLowerCase();

/** An order that staff type in. It uses the prices, stock and delivery areas of the website. */
export default function NewOrder() {
  const { refreshLiveData, openModule, notify } = useAdmin();
  const { data: catalog, error, loading, reload } = useLoad('/storefront/catalog');
  const [channel, setChannel] = useState('PHONE');
  const [search, setSearch] = useState('');
  const [counter, setCounter] = useState('');
  const [lines, setLines] = useState([]); // { product, pack, cut, qty }
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
  const [known, setKnown] = useState(null);
  const [payment, setPayment] = useState('COD');
  const [quote, setQuote] = useState(null); // The bill from the server, or { error }
  const [saved, setSaved] = useState(null);
  const requestId = useRef(null);
  requestId.current ??= newRequestId();
  const [run, busy] = useSave();

  const isCounter = channel === 'POS';
  const set = (patch) => setCustomer((prev) => ({ ...prev, ...patch }));

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (catalog?.products || []).filter((p) => {
      const isGrocery = isGroceryCategoryName(p.categorySlug);
      return (!counter || (counter === 'GROCERY') === isGrocery) && (!query || `${p.name} ${p.category} ${p.aliases.join(' ')}`.toLowerCase().includes(query));
    });
  }, [catalog, search, counter]);

  const addLine = (product, pack, cut = '', qty = 1) =>
    setLines((prev) => {
      const at = prev.findIndex((l) => l.pack.sku === pack.sku && l.cut === cut);
      return at < 0 ? [...prev, { product, pack, cut, qty }] : prev.map((l, i) => (i === at ? { ...l, qty: l.qty + qty } : l));
    });
  const changeLine = (index, patch) => setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)).filter((l) => l.qty > 0));

  const items = useMemo(() => lines.map((l) => ({ id: l.product.productId, weight: l.pack.label, cut: l.cut || null, qty: l.qty })), [lines]);

  // The server works out the bill, so it is always the same as on the website.
  useEffect(() => {
    setQuote(null);
    if (items.length === 0 || (!isCounter && customer.pincode.length !== 6)) return undefined;
    let isCurrent = true;
    const timer = window.setTimeout(() => {
      apiRequest('/orders/manual/quote', {
        method: 'POST',
        body: JSON.stringify({ channel, items, pincode: customer.pincode, coupon: customer.coupon }),
      })
        .then((res) => isCurrent && setQuote(res.data))
        .catch((err) => isCurrent && setQuote({ error: err.message }));
    }, 250);
    return () => {
      isCurrent = false;
      window.clearTimeout(timer);
    };
  }, [items, channel, isCounter, customer.pincode, customer.coupon]);

  // A customer who ordered before does not have to say the address again.
  useEffect(() => {
    setKnown(null);
    if (customer.phone.length !== 10) return undefined;
    let isCurrent = true;
    apiRequest(`/orders/manual/customer/${customer.phone}`)
      .then(({ data }) => {
        if (!isCurrent || !data) return;
        setKnown(data);
        setCustomer((prev) => ({
          ...prev,
          name: prev.name || data.name,
          address: prev.address || data.address,
          pincode: prev.pincode || data.pincode,
        }));
      })
      .catch(() => {}); // Only a help for typing
    return () => {
      isCurrent = false;
    };
  }, [customer.phone]);

  const repeatLast = () => {
    const missing = [];
    for (const item of known.lastItems) {
      const product = catalog.products.find((p) => p.productId === item.productId);
      const pack = product?.packs.find((p) => compact(p.label) === compact(item.weight));
      if (pack) addLine(product, pack, product.cuts.some((c) => c.label === item.cut) ? item.cut : '', item.qty);
      else missing.push(item.name);
    }
    if (missing.length) notify(`Not in the shop any more: ${missing.join(', ')}`, 'error');
  };

  const problem =
    lines.length === 0
      ? 'Add an item'
      : customer.phone.length !== 10
        ? 'Enter the mobile number'
        : customer.name.trim().length < 2
          ? 'Enter the customer name'
          : !isCounter && customer.address.trim().length < 4
            ? 'Enter the address'
            : !isCounter && customer.pincode.length !== 6
              ? 'Enter the PIN code'
              : quote?.error || (quote ? '' : 'Working out the total...');

  const startAgain = () => {
    setLines([]);
    setCustomer(EMPTY_CUSTOMER);
    setSearch('');
    setSaved(null);
    requestId.current = newRequestId();
    reload();
  };

  const save = async (e) => {
    e.preventDefault();
    if (problem) return;
    const res = await run('POST', '/orders/manual', {
      channel,
      items,
      pincode: customer.pincode,
      coupon: customer.coupon,
      customerName: customer.name,
      customerPhone: customer.phone,
      address: customer.address,
      note: customer.note,
      payment,
      total: quote.total,
      clientRequestId: requestId.current,
    });
    if (!res) return;
    setSaved(mapDbOrderToUi(res.data));
    refreshLiveData();
  };

  if (saved) {
    return (
      <Card className="mx-auto max-w-md text-center">
        <h2 className="text-lg font-bold text-[#0F2B40]">Order {saved.id} is saved</h2>
        <p className="mt-1 text-sm text-slate-600">
          {saved.customer} · {rupees(saved.amount)} ·{' '}
          {saved.channel === 'POS' ? 'sold at the counter' : saved.status === 'On Hold' ? 'on hold, read the note on the order' : 'now under Preparing'}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button icon={Printer} onClick={() => printThermalOrderSlip(saved, 'RECEIPT')}>
            Print bill
          </Button>
          <Button onClick={() => openModule('orders', 'kanban')}>Show all orders</Button>
          <Button kind="primary" icon={Plus} onClick={startAgain}>
            Next order
          </Button>
        </div>
      </Card>
    );
  }
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (loading) return <Loading />;

  return (
    <form onSubmit={save} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-5">
      <Card title="1. Items" hint="Meat and grocery can be in one order" className="lg:col-span-3">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <SearchBox value={search} onChange={setSearch} placeholder="Find an item" />
          <Chips label="Counter" value={counter} onChange={setCounter} options={COUNTER_OPTIONS} />
        </div>
        {shown.length === 0 ? (
          <Empty>No item matches.</Empty>
        ) : (
          <ul className="max-h-[65vh] divide-y divide-slate-100 overflow-y-auto pr-1">
            {shown.map((p) => (
              <li key={p.productId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="flex min-w-0 items-center gap-2.5">
                  <img src={p.img} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover" />
                  <span className="text-[13px] font-semibold text-[#0F2B40]">{p.name}</span>
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {p.packs.map((pack) => {
                    const isSoldOut = pack.available < 1 && p.fulfilmentType !== 'seafood_prebook';
                    return (
                      <Button key={pack.sku} small disabled={isSoldOut} onClick={() => addLine(p, pack)} aria-label={`Add ${p.name} ${pack.label}`}>
                        {pack.label} · {isSoldOut ? 'sold out' : rupees(pack.price)}
                      </Button>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="2. Customer and bill" className="lg:col-span-2">
        <div className="space-y-4">
          <Chips
            label="How did the order come"
            value={channel}
            onChange={(next) => {
              setChannel(next);
              setPayment(next === 'POS' ? 'CASH' : 'COD');
            }}
            options={CHANNELS}
          />

          {lines.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 py-5 text-center text-xs text-slate-500">Press a weight in the list to add it</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {lines.map((l, i) => {
                const extra = l.product.cuts.find((c) => c.label === l.cut)?.surcharge || 0;
                return (
                  <li key={i} className="space-y-1.5 px-3 py-2">
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="min-w-0 font-semibold text-[#0F2B40]">
                        {l.product.name} <span className="font-normal text-slate-500">{l.pack.label}</span>
                      </span>
                      <span className="font-semibold">{rupees((l.pack.price + extra) * l.qty)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {l.product.cuts.length > 0 && (
                        <select
                          value={l.cut}
                          onChange={(e) => changeLine(i, { cut: e.target.value })}
                          aria-label={`Cutting of ${l.product.name}`}
                          className={`${inputClass} min-w-0 flex-1 !py-1 text-xs`}
                        >
                          <option value="">Normal cut</option>
                          {l.product.cuts.map((c) => (
                            <option key={c.label} value={c.label}>
                              {c.label}
                              {c.surcharge > 0 ? ` (+${rupees(c.surcharge)})` : ''}
                            </option>
                          ))}
                        </select>
                      )}
                      <span className="ml-auto flex shrink-0 items-center">
                        <IconButton icon={l.qty === 1 ? Trash2 : Minus} label={`One less ${l.product.name}`} onClick={() => changeLine(i, { qty: l.qty - 1 })} />
                        <span className="min-w-6 text-center text-[13px] font-bold">{l.qty}</span>
                        <IconButton icon={Plus} label={`One more ${l.product.name}`} onClick={() => changeLine(i, { qty: l.qty + 1 })} />
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <TextField
            label="Mobile number"
            type="tel"
            value={customer.phone}
            onChange={(v) => set({ phone: v.replace(/\D/g, '').slice(-10) })}
            placeholder="10 digits"
          />
          {known && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              <span>
                Known customer, {known.orderCount === 20 ? '20 or more' : known.orderCount} order{known.orderCount > 1 ? 's' : ''}
              </span>
              <Button small onClick={repeatLast}>
                Same as last time
              </Button>
            </div>
          )}
          <TextField label="Name" value={customer.name} onChange={(name) => set({ name })} />
          {!isCounter && (
            <>
              <TextField label="Address" rows={2} value={customer.address} onChange={(address) => set({ address })} placeholder="Flat, building, street, area" />
              <TextField
                label="PIN code"
                inputMode="numeric"
                value={customer.pincode}
                onChange={(v) => set({ pincode: v.replace(/\D/g, '').slice(0, 6) })}
                placeholder="500033"
              />
            </>
          )}
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Coupon (optional)" value={customer.coupon} onChange={(v) => set({ coupon: v.toUpperCase() })} />
            <TextField label="Note (optional)" value={customer.note} onChange={(note) => set({ note })} />
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold text-slate-700">Payment</div>
            <Chips label="Payment" value={payment} onChange={setPayment} options={isCounter ? COUNTER_PAYMENTS : DELIVERY_PAYMENTS} />
          </div>

          <div className="space-y-1 border-t border-slate-200 pt-3 text-[13px]" aria-live="polite">
            {quote?.error && <p className="text-[#D32323]">{quote.error}</p>}
            {quote && !quote.error && (
              <>
                <div className="flex justify-between text-slate-600">
                  <span>Items</span>
                  <span>{rupees(quote.subtotal)}</span>
                </div>
                {quote.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon {quote.couponCode}</span>
                    <span>−{rupees(quote.discount)}</span>
                  </div>
                )}
                {customer.coupon && !quote.couponCode && <Badge tone="amber">This coupon does not work for this order</Badge>}
                {!isCounter && (
                  <div className="flex justify-between gap-3 text-slate-600">
                    <span>Delivery, {quote.zone}</span>
                    <span>{quote.deliveryFee ? rupees(quote.deliveryFee) : 'Free'}</span>
                  </div>
                )}
                <div className="flex justify-between pt-1 text-lg font-bold text-[#0F2B40]">
                  <span>Total</span>
                  <span>{rupees(quote.total)}</span>
                </div>
              </>
            )}
          </div>
          <Button kind="primary" type="submit" busy={busy} disabled={Boolean(problem)} className="w-full !py-3">
            {problem && !quote?.error ? problem : isCounter ? 'Save sale' : 'Save order'}
          </Button>
        </div>
      </Card>
    </form>
  );
}
