'use client';

import React, { useEffect, useState } from 'react';
import { formatINR } from '@elite/constants';
import { Badge, Button, Card } from '@elite/ui';
import { adminApi } from '../services/api';

export const ProductsAdminPage: React.FC = () => {
  const [products, setProducts] = useState<Array<{ _id: string; name: string; sku: string; status: string; categoryId?: { name: string }; variants: Array<{ sku: string; label: string; sellingPricePaise: number; stockQty: number }> }>>([]);
  const [q, setQ] = useState('');

  async function load() {
    const res = await adminApi.get<typeof products>(`/products?includeAll=true&limit=100${q ? `&q=${encodeURIComponent(q)}` : ''}`);
    setProducts(res.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleStatus(id: string, current: string) {
    await adminApi.put(`/products/${id}`, { status: current === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' });
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Products & Product Studio</h1>
          <p className="text-xs text-[#64748B]">Database-synchronized pricing, weights, cutting rules & availability across Website and POS</p>
        </div>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search SKU or name..." className="rounded-lg border border-[#E2E6EC] bg-white px-3 py-1.5 text-xs" />
          <Button size="sm" onClick={load}>Search</Button>
        </div>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E2E6EC] bg-[#F6F7F9] text-[#64748B]">
            <tr><th className="p-3">Product</th><th className="p-3">SKU</th><th className="p-3">Category</th><th className="p-3">Variants & Price</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E2E6EC]">
            {products.map((p) => (
              <tr key={p._id}>
                <td className="p-3 font-bold">{p.name}</td>
                <td className="p-3 font-mono">{p.sku}</td>
                <td className="p-3">{p.categoryId?.name || '—'}</td>
                <td className="p-3">{p.variants.map((v) => `${v.label}: ${formatINR(v.sellingPricePaise)}`).join(' | ')}</td>
                <td className="p-3 font-semibold">{p.variants.reduce((s, v) => s + v.stockQty, 0)}</td>
                <td className="p-3"><Badge tone={p.status === 'ACTIVE' ? 'green' : 'slate'}>{p.status}</Badge></td>
                <td className="p-3">
                  <Button size="sm" variant="outline" onClick={() => toggleStatus(p._id, p.status)}>
                    {p.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
};

export const CategoriesCuttingPage: React.FC = () => {
  const [cats, setCats] = useState<Array<{ _id: string; name: string; slug: string; parentId?: string | null }>>([]);
  const [cuts, setCuts] = useState<Array<{ _id: string; name: string; defaultExtraChargePaise: number; defaultPrepMinutes: number }>>([]);

  useEffect(() => {
    adminApi.get<typeof cats>('/categories?includeHidden=true').then((r) => setCats(r.data || []));
    adminApi.get<typeof cuts>('/categories/cutting-styles').then((r) => setCuts(r.data || []));
  }, []);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5 space-y-3">
        <h2 className="font-bold text-base">Categories & Subcategories ({cats.length})</h2>
        <div className="space-y-2 max-h-[520px] overflow-y-auto text-xs">
          {cats.map((c) => (
            <div key={c._id} className="flex items-center justify-between rounded-lg border border-[#E2E6EC] p-2.5">
              <span className="font-semibold">{c.parentId ? '↳ ' : ''}{c.name}</span>
              <span className="font-mono text-[#64748B]">/{c.slug}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="font-bold text-base">Cutting Styles Master ({cuts.length})</h2>
        <div className="space-y-2 text-xs">
          {cuts.map((c) => (
            <div key={c._id} className="flex items-center justify-between rounded-lg border border-[#E2E6EC] p-2.5">
              <span className="font-semibold">{c.name}</span>
              <div className="flex gap-2">
                <Badge tone="slate">+{formatINR(c.defaultExtraChargePaise)}</Badge>
                <Badge tone="blue">{c.defaultPrepMinutes} min prep</Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export const InventoryAdminPage: React.FC = () => {
  const [data, setData] = useState<{ lowStock: Array<{ productId: string; name: string; sku: string; label: string; stockQty: number; threshold: number }>; expiringBatches: Array<{ _id: string; batchNumber: string; remainingQty: number; expiresAt: string; freshnessStatus: string }>; recentMovements: Array<{ _id: string; variantSku: string; type: string; deltaQty: number; balanceAfter: number; reason?: string }> } | null>(null);

  async function load() {
    const r = await adminApi.get<typeof data>('/inventory/overview');
    setData(r.data || null);
  }
  useEffect(() => {
    load();
  }, []);

  async function restock(productId: string, variantSku: string) {
    await adminApi.post('/inventory/adjust', { productId, variantSku, deltaQty: 20, type: 'INCOMING', reason: 'Quick restock +20' });
    load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Inventory, Batches & Freshness Control</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-3">
          <h2 className="font-bold text-sm">Low Stock Alerts ({data?.lowStock.length || 0})</h2>
          {(data?.lowStock || []).map((item) => (
            <div key={item.sku} className="flex items-center justify-between rounded-lg border border-[#FECACA] bg-[#FFF1F1] p-3 text-xs">
              <div>
                <div className="font-bold">{item.name} ({item.label})</div>
                <div className="text-[#64748B]">SKU: {item.sku} · Stock: <strong>{item.stockQty}</strong> / Threshold {item.threshold}</div>
              </div>
              <Button size="sm" onClick={() => restock(item.productId, item.sku)}>+20 Restock</Button>
            </div>
          ))}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-bold text-sm">Recent Stock Movements</h2>
          <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
            {(data?.recentMovements || []).map((m) => (
              <div key={m._id} className="flex items-center justify-between border-b border-[#E2E6EC] pb-2">
                <div><span className="font-mono font-bold">{m.variantSku}</span> · {m.type} ({m.reason})</div>
                <Badge tone={m.deltaQty > 0 ? 'green' : 'red'}>{m.deltaQty > 0 ? `+${m.deltaQty}` : m.deltaQty} → {m.balanceAfter}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export const ReviewsAdminPage: React.FC = () => {
  const [reviews, setReviews] = useState<Array<{ _id: string; productName: string; customerName: string; rating: number; comment: string; status: string }>>([]);
  async function load() {
    const r = await adminApi.get<typeof reviews>('/customers/reviews');
    setReviews(r.data || []);
  }
  useEffect(() => {
    load();
  }, []);

  async function moderate(id: string, status: 'APPROVED' | 'REJECTED') {
    await adminApi.patch(`/customers/reviews/${id}/moderate`, { status });
    load();
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Customer Reviews Moderation</h1>
      <div className="space-y-3">
        {reviews.map((r) => (
          <Card key={r._id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-sm">{r.productName} · {r.rating} ★ by {r.customerName}</div>
              <p className="text-[#64748B]">{r.comment}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={r.status === 'APPROVED' ? 'green' : r.status === 'REJECTED' ? 'red' : 'amber'}>{r.status}</Badge>
              <Button size="sm" variant="outline" onClick={() => moderate(r._id, 'APPROVED')}>Approve</Button>
              <Button size="sm" variant="danger" onClick={() => moderate(r._id, 'REJECTED')}>Reject</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
