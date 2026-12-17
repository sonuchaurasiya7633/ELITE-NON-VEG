'use client';
import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Badge, Button, Card, Drawer, Empty, LoadError, Loading, SelectField, TextField, Toggle, formatDate, refreshWebsite, useLoad, useSave } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';

const EMPTY = { code: '', title: '', discountType: 'PERCENTAGE', value: '', minOrder: '', cap: '', expiresAt: '' };
const rupeesOf = (paise) => Math.round((paise || 0) / 100);

function describe(coupon) {
  const gives =
    coupon.discountType === 'FREE_DELIVERY'
      ? 'Free delivery'
      : coupon.discountType === 'FIXED'
        ? `₹${coupon.discountValue} off`
        : `${coupon.discountValue}% off${coupon.maxDiscountPaise ? `, at most ₹${rupeesOf(coupon.maxDiscountPaise)}` : ''}`;
  return `${gives}${coupon.minOrderPaise ? ` on orders above ₹${rupeesOf(coupon.minOrderPaise)}` : ''}`;
}

export default function CouponsPanel() {
  const { data, error, loading, reload } = useLoad('/marketing/coupons');
  const { refreshLiveData } = useAdmin();
  const [form, setForm] = useState(null);
  const [run, busy] = useSave();
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const done = () => {
    refreshWebsite();
    refreshLiveData();
    reload();
  };

  const save = async (e) => {
    e.preventDefault();
    const { code, title, discountType, value, minOrder, cap, expiresAt } = form;
    const body = {
      code: code.trim().toUpperCase(),
      title: title.trim(),
      discountType,
      discountValue: discountType === 'FREE_DELIVERY' ? 0 : Number(value),
      minOrderPaise: Math.round(Number(minOrder || 0) * 100),
      ...(discountType === 'PERCENTAGE' && Number(cap) > 0 ? { maxDiscountPaise: Math.round(Number(cap) * 100) } : {}),
      ...(expiresAt ? { expiresAt: `${expiresAt}T23:59:59+05:30` } : {}),
      isActive: true,
    };
    if (!(await run('POST', '/marketing/coupons', body, `Coupon ${body.code} is live`))) return;
    setForm(null);
    done();
  };

  return (
    <Card
      title={`Coupons${data ? ` (${data.length})` : ''}`}
      hint="Customers see active coupons on the home page, the offers page and at checkout"
      action={
        <Button kind="primary" icon={Plus} onClick={() => setForm({ ...EMPTY })}>
          Add coupon
        </Button>
      }
    >
      {loading && <Loading />}
      {!loading && !data && <LoadError error={error} onRetry={reload} />}
      {data?.length === 0 && <Empty>No coupons yet.</Empty>}
      <ul className="divide-y divide-slate-100">
        {data?.map((coupon) => {
          const isOver = coupon.expiresAt && new Date(coupon.expiresAt) < new Date();
          return (
            <li key={coupon._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-[220px] flex-1">
                <div className="flex items-center gap-2">
                  <span className="rounded border border-dashed border-slate-400 px-2 py-0.5 font-mono text-[13px] font-bold text-[#0F2B40]">{coupon.code}</span>
                  {isOver ? <Badge tone="amber">Ended</Badge> : coupon.expiresAt && <Badge>Until {formatDate(coupon.expiresAt)}</Badge>}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {coupon.title} · {describe(coupon)}
                </div>
              </div>
              <Toggle
                label={coupon.isActive ? 'On' : 'Off'}
                checked={coupon.isActive}
                disabled={busy}
                onChange={async (isActive) => {
                  if (await run('PATCH', `/marketing/coupons/${coupon._id}`, { isActive }, `${coupon.code} is ${isActive ? 'on' : 'off'}`)) done();
                }}
              />
            </li>
          );
        })}
      </ul>
      {form && (
        <Drawer title="Add coupon" isDirty={Boolean(form.code)} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-4">
            <TextField label="Code" hint="What the customer types" required minLength={3} maxLength={32} value={form.code} onChange={(code) => set({ code: code.toUpperCase().replace(/\s/g, '') })} placeholder="DIWALI20" />
            <TextField label="Name" required minLength={2} value={form.title} onChange={(title) => set({ title })} placeholder="Diwali offer" />
            <SelectField
              label="Customer gets"
              value={form.discountType}
              onChange={(discountType) => set({ discountType })}
              options={[
                ['PERCENTAGE', 'Percent off'],
                ['FIXED', 'Rupees off'],
                ['FREE_DELIVERY', 'Free delivery'],
              ]}
            />
            {form.discountType !== 'FREE_DELIVERY' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label={form.discountType === 'PERCENTAGE' ? 'Percent' : 'Rupees'} type="number" min="1" max={form.discountType === 'PERCENTAGE' ? 100 : undefined} required value={form.value} onChange={(value) => set({ value })} />
                {form.discountType === 'PERCENTAGE' && <TextField label="At most ₹" hint="Protects you on large orders" type="number" min="0" value={form.cap} onChange={(cap) => set({ cap })} />}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Orders above ₹" type="number" min="0" value={form.minOrder} onChange={(minOrder) => set({ minOrder })} />
              <TextField label="Last day" hint="Empty: no end" type="date" value={form.expiresAt} onChange={(expiresAt) => set({ expiresAt })} />
            </div>
            <Button kind="primary" type="submit" busy={busy}>
              Add coupon
            </Button>
          </form>
        </Drawer>
      )}
    </Card>
  );
}
