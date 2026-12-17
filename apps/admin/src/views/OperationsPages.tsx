'use client';

import React, { useEffect, useState } from 'react';
import { ORDER_BOARD_COLUMNS, formatINR } from '@elite/constants';
import type { OrderStatus } from '@elite/types';
import { Badge, Button, Card, Modal } from '@elite/ui';
import { Printer } from 'lucide-react';
import { adminApi } from '../services/api';

interface AdminOrder {
  _id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  channel: string;
  status: OrderStatus;
  paymentStatus: string;
  paymentMethod: string;
  deliverySlotLabel: string;
  deliveryOtp?: string;
  riderId?: string;
  riderName?: string;
  totalPaise: number;
  customerNotes?: string;
  items: Array<{ productName: string; variantSku: string; weightLabel: string; cuttingStyleName?: string; quantity: number; lineTotalPaise: number }>;
}

interface RiderOption {
  _id: string;
  fullName: string;
  vehicleNumber: string;
  isAvailable: boolean;
}

const NEXT_STAGE: Partial<Record<OrderStatus, OrderStatus>> = {
  NEW: 'ACCEPTED',
  PRE_BOOKED: 'ACCEPTED',
  ACCEPTED: 'PREPARING',
  PREPARING: 'PACKING',
  PACKING: 'READY_FOR_DISPATCH',
  READY_FOR_DISPATCH: 'RIDER_ASSIGNED',
  RIDER_ASSIGNED: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
};

export const OrderBoardPage: React.FC = () => {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [riders, setRiders] = useState<RiderOption[]>([]);
  const [selectedRiderByOrder, setSelectedRiderByOrder] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [printOrder, setPrintOrder] = useState<AdminOrder | null>(null);
  const [msg, setMsg] = useState('');

  async function load() {
    const [oRes, rRes] = await Promise.all([
      adminApi.get<AdminOrder[]>('/orders'),
      adminApi.get<RiderOption[]>('/riders').catch(() => ({ data: [] as RiderOption[] })),
    ]);
    setOrders(oRes.data || []);
    setRiders(rRes.data || []);
  }

  useEffect(() => {
    load();
    const t = window.setInterval(load, 15000);
    return () => window.clearInterval(t);
  }, []);

  async function moveStage(order: AdminOrder, nextStatus: OrderStatus, openPrint = false, riderId?: string) {
    try {
      await adminApi.patch(`/orders/${order._id}/status`, {
        status: nextStatus,
        ...(riderId ? { riderId } : {}),
      });
      setMsg(`Order #${order.orderNumber} moved to ${nextStatus.replace(/_/g, ' ')}`);
      await load();
      if (openPrint) setPrintOrder({ ...order, status: nextStatus });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Status update failed');
    }
  }

  const filteredOrders = search.trim()
    ? orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
          o.customerName.toLowerCase().includes(search.toLowerCase()) ||
          o.customerPhone.includes(search)
      )
    : orders;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Live Order Board (Kanban)</h1>
          <p className="text-xs text-[#64748B]">Real-time sync with Storefront Checkout &amp; Rider Partner PWA · Assign riders in 1 click</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, phone..."
            className="rounded-lg border border-[#E2E6EC] bg-white px-3 py-1.5 text-xs"
          />
          <Button size="sm" variant="outline" onClick={load}>Refresh</Button>
          {msg && <Badge tone="green">{msg}</Badge>}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ORDER_BOARD_COLUMNS.slice(0, 8).map((col) => {
          const colOrders = filteredOrders.filter((o) => o.status === col || (col === 'NEW' && o.status === 'PRE_BOOKED'));
          return (
            <div key={col} className="rounded-xl border border-[#E2E6EC] bg-white p-3 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E6EC] pb-2">
                <span className="text-xs font-extrabold uppercase">{col.replace(/_/g, ' ')}</span>
                <Badge tone="slate">{colOrders.length}</Badge>
              </div>
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                {colOrders.map((o) => {
                  const next = NEXT_STAGE[o.status];
                  const canAssignRider = ['PACKING', 'READY_FOR_DISPATCH', 'RIDER_ASSIGNED'].includes(o.status) && riders.length > 0;
                  const chosenRider = selectedRiderByOrder[o._id] || o.riderId || riders[0]?._id;
                  return (
                    <div key={o._id} className="rounded-xl border border-[#E2E6EC] bg-[#F6F7F9] p-3 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-[#0F2B40]">#{o.orderNumber}</span>
                        <div className="flex gap-1">
                          {o.deliveryOtp && <Badge tone="slate">OTP {o.deliveryOtp}</Badge>}
                          <Badge tone={o.paymentStatus === 'PAID' ? 'green' : 'amber'}>{o.paymentMethod}</Badge>
                        </div>
                      </div>
                      <div className="font-semibold">{o.customerName} · {o.customerPhone}</div>
                      <div className="text-[#64748B]">{o.deliverySlotLabel}</div>
                      {o.riderName && (
                        <div className="text-[11px] font-bold text-[#136F3A]">Rider: {o.riderName}</div>
                      )}
                      <div className="space-y-0.5 text-[11px]">
                        {o.items.map((i, idx) => (
                          <div key={idx}>• {i.productName} ({i.weightLabel}) {i.cuttingStyleName ? `— ${i.cuttingStyleName}` : ''} × {i.quantity}</div>
                        ))}
                      </div>
                      {canAssignRider && (
                        <div className="flex gap-1.5 pt-1">
                          <select
                            value={chosenRider}
                            onChange={(e) => setSelectedRiderByOrder((m) => ({ ...m, [o._id]: e.target.value }))}
                            className="flex-1 rounded-lg border border-[#E2E6EC] bg-white px-2 py-1 text-[11px] font-semibold"
                          >
                            {riders.map((r) => (
                              <option key={r._id} value={r._id}>
                                {r.fullName} ({r.isAvailable ? 'Online' : 'Busy'})
                              </option>
                            ))}
                          </select>
                          <Button size="sm" variant="outline" onClick={() => moveStage(o, 'RIDER_ASSIGNED', false, chosenRider)}>
                            Assign
                          </Button>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1 border-t border-[#E2E6EC]">
                        <span className="font-extrabold text-sm">{formatINR(o.totalPaise)}</span>
                        <div className="flex gap-1.5">
                          <button onClick={() => setPrintOrder(o)} title="Print Label" className="rounded border border-[#E2E6EC] bg-white p-1.5 hover:bg-[#FFF1F1] cursor-pointer">
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          {next && (
                            <Button
                              size="sm"
                              onClick={() => moveStage(o, next, o.status === 'NEW', next === 'RIDER_ASSIGNED' ? chosenRider : undefined)}
                            >
                              {o.status === 'NEW' ? 'Accept & Print' : `→ ${next.split('_')[0]}`}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Thermal Receipt & Packaging Label Modal */}
      <Modal open={Boolean(printOrder)} onClose={() => setPrintOrder(null)} title={`POS Receipt & Packaging Label — #${printOrder?.orderNumber}`} size="md">
        {printOrder && (
          <div className="space-y-4">
            <div className="rounded-xl border-2 border-dashed border-[#0F2B40] p-4 font-mono text-xs space-y-2">
              <div className="text-center font-bold text-sm">ELITE NONVEG · FRESH-CUT PACK</div>
              <div className="flex justify-between"><span>Order: #{printOrder.orderNumber}</span><span>{printOrder.channel}</span></div>
              <div>Customer: {printOrder.customerName} ({printOrder.customerPhone})</div>
              <div>Slot: {printOrder.deliverySlotLabel}</div>
              <hr className="border-dashed border-[#0F2B40]" />
              {printOrder.items.map((it, idx) => (
                <div key={idx} className="space-y-0.5">
                  <div className="font-bold">{it.productName} ({it.weightLabel}) × {it.quantity}</div>
                  <div>Cut: {it.cuttingStyleName || 'Standard'} · SKU: {it.variantSku}</div>
                </div>
              ))}
              <hr className="border-dashed border-[#0F2B40]" />
              <div className="flex justify-between font-bold text-sm"><span>TOTAL</span><span>{formatINR(printOrder.totalPaise)}</span></div>
              <div className="text-[10px]">Packed: {new Date().toLocaleString('en-IN')} · Keep Chilled 0–4°C</div>
            </div>
            <Button onClick={() => window.print()} className="w-full"><Printer className="h-4 w-4" /> Print 80mm Receipt / Label</Button>
          </div>
        )}
      </Modal>
    </div>
  );
};

export const PosPage: React.FC = () => {
  const [products, setProducts] = useState<Array<{ _id: string; name: string; sku: string; variants: Array<{ sku: string; label: string; sellingPricePaise: number; stockQty: number }> }>>([]);
  const [cart, setCart] = useState<Array<{ productId: string; productName: string; variantSku: string; label: string; pricePaise: number; quantity: number }>>([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD'>('CASH');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    adminApi.get<typeof products>('/products?includeAll=true&limit=50').then((r) => setProducts(r.data || []));
  }, []);

  function addPosItem(p: (typeof products)[number]) {
    const v = p.variants[0];
    if (!v) return;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.variantSku === v.sku);
      if (idx >= 0) return prev.map((i, k) => (k === idx ? { ...i, quantity: i.quantity + 1 } : i));
      return [...prev, { productId: p._id, productName: p.name, variantSku: v.sku, label: v.label, pricePaise: v.sellingPricePaise, quantity: 1 }];
    });
  }

  const totalPaise = cart.reduce((s, i) => s + i.pricePaise * i.quantity, 0);

  async function completePosSale() {
    if (cart.length === 0) return;
    try {
      const res = await adminApi.post<{ orderNumber: string }>('/pos/orders', {
        customerName,
        customerPhone: customerPhone || '0000000000',
        paymentMethod,
        items: cart.map((i) => ({ productId: i.productId, variantSku: i.variantSku, quantity: i.quantity })),
      });
      setStatusMsg(`POS Order #${res.data?.orderNumber} billed & synced with inventory!`);
      setCart([]);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'POS billing failed');
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">POS Billing & Counter Terminal</h1>
      {statusMsg && <Badge tone="green">{statusMsg}</Badge>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {products.map((p) => (
            <button key={p._id} onClick={() => addPosItem(p)} className="rounded-xl border border-[#E2E6EC] bg-white p-3 text-left hover:border-[#D32323] cursor-pointer">
              <div className="text-xs font-bold line-clamp-1">{p.name}</div>
              <div className="text-[11px] text-[#64748B]">{p.variants[0]?.label} · Stock: {p.variants[0]?.stockQty}</div>
              <div className="mt-2 font-extrabold text-sm text-[#D32323]">{formatINR(p.variants[0]?.sellingPricePaise || 0)}</div>
            </button>
          ))}
        </div>

        <Card className="p-5 space-y-4 h-fit">
          <h2 className="font-bold text-base">Current POS Bill</h2>
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer Name" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-1.5 text-xs" />
          <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Phone (optional)" className="w-full rounded-lg border border-[#E2E6EC] px-3 py-1.5 text-xs" />
          <div className="space-y-2 border-y border-[#E2E6EC] py-3 text-xs">
            {cart.length === 0 ? <p className="text-[#64748B]">Click products on left to add</p> : cart.map((i) => (
              <div key={i.variantSku} className="flex justify-between">
                <span>{i.productName} × {i.quantity}</span>
                <strong>{formatINR(i.pricePaise * i.quantity)}</strong>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            {(['CASH', 'UPI', 'CARD'] as const).map((m) => (
              <button key={m} onClick={() => setPaymentMethod(m)} className={`flex-1 rounded-lg border py-1.5 text-xs font-bold cursor-pointer ${paymentMethod === m ? 'border-[#D32323] bg-[#FFF1F1] text-[#D32323]' : 'border-[#E2E6EC]'}`}>{m}</button>
            ))}
          </div>
          <div className="flex justify-between text-lg font-black"><span>Total</span><span>{formatINR(totalPaise)}</span></div>
          <Button onClick={completePosSale} className="w-full">Complete POS Sale & Sync Stock</Button>
        </Card>
      </div>
    </div>
  );
};

export const FishPreBookingsPage: React.FC = () => {
  const [bookings, setBookings] = useState<Array<{ _id: string; orderNumber: string; productName: string; weightGrams: number; cuttingStyle?: string; deliveryDate: string; slotLabel: string; supplyStatus: string }>>([]);

  async function load() {
    const r = await adminApi.get<typeof bookings>('/orders/fish-prebookings');
    setBookings(r.data || []);
  }
  useEffect(() => {
    load();
  }, []);

  async function updateSupply(id: string, supplyStatus: string) {
    await adminApi.patch(`/orders/fish-prebookings/${id}`, { supplyStatus });
    load();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Coastal Fish & Seafood Pre-Bookings</h1>
        <p className="text-xs text-[#64748B]">Separate pre-booking capacity pool with supply confirmation and shortage notification workflow</p>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E2E6EC] bg-[#F6F7F9] text-[#64748B]">
            <tr><th className="p-3">Order #</th><th className="p-3">Fish / Seafood</th><th className="p-3">Weight & Cut</th><th className="p-3">Delivery Slot</th><th className="p-3">Supply Status</th><th className="p-3">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E2E6EC]">
            {bookings.map((b) => (
              <tr key={b._id}>
                <td className="p-3 font-bold">{b.orderNumber}</td>
                <td className="p-3">{b.productName}</td>
                <td className="p-3">{b.weightGrams} g · {b.cuttingStyle || 'Standard'}</td>
                <td className="p-3">{b.deliveryDate} ({b.slotLabel})</td>
                <td className="p-3"><Badge tone={b.supplyStatus === 'SUPPLY_SHORTAGE' ? 'red' : 'blue'}>{b.supplyStatus}</Badge></td>
                <td className="p-3 flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => updateSupply(b._id, 'PREPARED')}>Mark Prepared</Button>
                  <Button size="sm" variant="danger" onClick={() => updateSupply(b._id, 'SUPPLY_SHORTAGE')}>Flag Shortage</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
};
