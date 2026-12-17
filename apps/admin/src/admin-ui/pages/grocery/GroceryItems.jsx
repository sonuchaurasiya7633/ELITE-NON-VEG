'use client';
import React, { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { Badge, Button, Card, Chips, Empty, IconButton, inputClass, refreshWebsite, SearchBox, Toggle, useSave } from '../../components/ui';
import { chargedPaise, isGroceryCategoryName, useAdmin } from '../../context/AdminContext';
import ProductEditor from '../cms/ProductEditor';

const hasLowPack = (p) => p.rawVariants.some((v) => (v.stockQty || 0) <= (v.lowStockThreshold ?? 10));

/** Every pack of the grocery items with its price and stock, changed right in the list. */
export default function GroceryItems() {
  const { groceryProducts, dbCategories, allowed, openModule, toggleProductStatus } = useAdmin();
  const [search, setSearch] = useState('');
  const [show, setShow] = useState('');
  const [editing, setEditing] = useState(null); // { id } or { id: null } for a new item
  const canEdit = allowed('products:edit');

  const mains = dbCategories.filter((c) => !c.parentId);
  const category = mains.find((c) => c.slug === 'grocery') || mains.find((c) => isGroceryCategoryName(`${c.name} ${c.slug}`));
  const real = groceryProducts.filter((p) => p._id);
  const query = search.trim().toLowerCase();
  const shown = real.filter(
    (p) =>
      (!query || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(query)) &&
      (show !== 'low' || hasLowPack(p)) &&
      (show !== 'hidden' || p.status !== 'Active')
  );

  return (
    <Card
      title="Price and stock"
      hint="Type a new number and press Enter. The website uses it right away."
      action={
        allowed('products:create') &&
        (category ? (
          <Button kind="primary" icon={Plus} onClick={() => setEditing({ id: null })}>
            Add grocery item
          </Button>
        ) : (
          <Button onClick={() => openModule('cms', 'categories')}>Create a Grocery category first</Button>
        ))
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Find a grocery item" />
        <Chips
          label="Show"
          value={show}
          onChange={setShow}
          options={[
            ['', 'All', real.length],
            ['low', 'Low stock', real.filter(hasLowPack).length],
            ['hidden', 'Hidden', real.filter((p) => p.status !== 'Active').length],
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <Empty>{real.length === 0 ? 'No grocery items yet. Items of the categories Grocery, Pickles, Eggs, Spices, Oil and Rice show up here.' : 'No item matches.'}</Empty>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,43,64,0.04)]">
          {shown.map((p) => (
            <li key={p._id} className="grid gap-3 px-4 py-3.5 transition-colors hover:bg-[#0F2B40]/[0.025] md:grid-cols-[minmax(0,1fr)_auto_9rem] md:items-center">
              <div className="flex min-w-0 items-center gap-3.5">
                <img src={p.image || '/icon-192.png'} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-xl border border-slate-200/90 bg-slate-50 object-cover shadow-[0_1px_2px_rgba(15,43,64,0.06)]" />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-bold text-[#0F2B40]">{p.name}</div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span className="inline-flex rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 font-semibold text-[#0F2B40]/80">{p.category}</span>
                    {hasLowPack(p) && <Badge tone="red">Low stock</Badge>}
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                {p.rawVariants.map((v) => (
                  <PackRow key={v.sku} product={p} pack={v} canEdit={canEdit} />
                ))}
              </div>
              <div className="flex items-center justify-end gap-2.5">
                <Toggle label={p.status === 'Active' ? 'On sale' : 'Hidden'} checked={p.status === 'Active'} disabled={!canEdit} onChange={() => toggleProductStatus(p)} />
                {canEdit && <IconButton icon={Pencil} label={`Edit ${p.name}`} onClick={() => setEditing({ id: p._id })} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <ProductEditor productId={editing.id} categoryId={category?._id} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function PackRow({ product, pack, canEdit }) {
  const { refreshLiveData, notify } = useAdmin();
  const [run, busy] = useSave();

  const save = async (change, text) => {
    const variants = product.rawVariants.map((v) => (v.sku === pack.sku ? change(v) : v));
    const res = await run('PUT', `/products/${product._id}`, { variants });
    if (res) {
      notify(res.data?.approvalId ? res.message : `${product.name} ${pack.label}: ${text}`);
      refreshWebsite();
    }
    await refreshLiveData();
  };

  const savePrice = (price) => {
    const paise = Math.round(price * 100);
    // The typed price is what customers pay, so an old discount price must not stay behind.
    return save(({ discountPricePaise: _old, ...v }) => ({ ...v, sellingPricePaise: paise, mrpPaise: Math.max(paise, v.mrpPaise || 0) }), `price is ₹${price}`);
  };
  const saveStock = (stock) => save((v) => ({ ...v, stockQty: stock }), `stock is ${stock}`);

  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="w-20 shrink-0 truncate font-semibold text-slate-600" title={pack.label}>
        {pack.label}
      </span>
      <NumberCell label={`Price of ${product.name} ${pack.label}`} before="₹" value={chargedPaise(pack) / 100} min={1} disabled={!canEdit || busy} onSave={savePrice} />
      <NumberCell label={`Stock of ${product.name} ${pack.label}`} after="left" value={pack.stockQty || 0} min={0} whole disabled={!canEdit || busy} onSave={saveStock} />
    </div>
  );
}

/** Saves on Enter or when the field is left, and only when the number is new. */
function NumberCell({ label, before, after, value, min, whole, disabled, onSave }) {
  const [text, setText] = useState(null); // null: not being edited
  const commit = () => {
    const number = Number(text);
    const isValid = text && Number.isFinite(number) && number >= min && (!whole || Number.isInteger(number));
    setText(null);
    if (isValid && number !== value) onSave(number);
  };
  return (
    <span className="inline-flex items-center gap-1 text-slate-500">
      {before}
      <input
        type="number"
        aria-label={label}
        min={min}
        step={whole ? 1 : 'any'}
        disabled={disabled}
        value={text ?? value}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className={`${inputClass} !w-20 !px-2 !py-1 font-semibold`}
      />
      {after}
    </span>
  );
}
