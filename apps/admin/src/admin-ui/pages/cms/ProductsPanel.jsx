'use client';
import React, { useState } from 'react';
import { Download, ExternalLink, Minus, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { Badge, Button, Card, Drawer, Empty, IconButton, SearchBox, SelectField, WEBSITE_URL, refreshWebsite, rupees } from '../../components/ui';
import { apiRequest, packSku, toVariant, useAdmin } from '../../context/AdminContext';
import ProductEditor from './ProductEditor';

const COLUMNS = ['sku', 'name', 'category', 'subcategory', 'weight', 'price', 'mrp', 'stock', 'description', 'photo', 'status'];
const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

function download(name, rows) {
  // The first character tells Excel that the file is UTF-8
  const url = URL.createObjectURL(new Blob(['﻿', rows.map((row) => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Reads CSV with quoted cells, commas and line breaks inside quotes. */
function parseCsv(text) {
  const rows = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') {
      rows[rows.length - 1].push(cell.trim());
      cell = '';
      if (c === '\n') rows.push([]);
    } else if (c !== '\r' && c !== '﻿') cell += c;
  }
  rows[rows.length - 1].push(cell.trim());
  const [head, ...body] = rows.filter((row) => row.some(Boolean));
  const keys = (head || []).map((h) => h.toLowerCase());
  return body.map((row) => Object.fromEntries(keys.map((key, i) => [key, row[i] || ''])));
}

export default function ProductsPanel() {
  const { products, dbCategories, refreshLiveData, quickAdjustProductStock, toggleProductStatus, deleteProductOnBackend, allowed, liveConnected } = useAdmin();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [show, setShow] = useState('');
  const [editing, setEditing] = useState(null); // { id } or { id: null } for a new product
  const [isImporting, setImporting] = useState(false);
  const canEdit = allowed('products:edit');

  // Products without an id are samples that the panel shows before the first answer of the server.
  const real = products.filter((p) => p._id);
  const query = search.trim().toLowerCase();
  const shown = real.filter(
    (p) =>
      (!query || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(query)) &&
      (!category || String(p.categoryId) === category) &&
      (show !== 'low' || p.stock <= p.threshold) &&
      (show !== 'hidden' || p.status !== 'Active')
  );
  const mains = dbCategories.filter((c) => !c.parentId);

  const exportCsv = () =>
    download('products.csv', [
      COLUMNS,
      ...real.flatMap((p) => {
        const row = (pack) => [pack.sku, p.name, p.category, p.subcategory === 'Fresh Cuts' ? '' : p.subcategory, pack.weight, pack.price, pack.mrp, pack.stock, p.shortDescription, p.image, p.apiStatus];
        return [row(p), ...p.otherPacks.map(row)];
      }),
    ]);

  return (
    <div className="space-y-4">
      <Card
        title={`Products (${real.length})`}
        hint="A change here shows on the website right away"
        action={
          <div className="flex flex-wrap gap-2">
            <Button icon={Download} onClick={exportCsv}>
              Download list
            </Button>
            {allowed('products:create') && (
              <>
                <Button icon={Upload} onClick={() => setImporting(true)}>
                  Upload list
                </Button>
                <Button kind="primary" icon={Plus} onClick={() => setEditing({ id: null })}>
                  Add product
                </Button>
              </>
            )}
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <SearchBox value={search} onChange={setSearch} placeholder="Find a product" />
          <SelectField label="Category" value={category} onChange={setCategory} options={[['', 'All'], ...mains.map((c) => [c._id, c.name])]} className="w-44" />
          <SelectField label="Show" value={show} onChange={setShow} options={[['', 'All'], ['low', 'Low stock'], ['hidden', 'Hidden']]} className="w-36" />
        </div>

        {shown.length === 0 ? (
          <Empty>{real.length === 0 && !liveConnected ? 'Products could not be loaded. Is the API running?' : 'No product matches.'}</Empty>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,43,64,0.04)]">
            <table className="admin-table w-full min-w-[780px] text-left text-[13px]">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p._id} className="group">
                    <td>
                      <button type="button" disabled={!canEdit} onClick={() => setEditing({ id: p._id })} className="flex items-center gap-3.5 text-left">
                        <img
                          src={p.image || '/icon-192.png'}
                          alt=""
                          className="h-12 w-12 shrink-0 rounded-xl border border-slate-200/90 bg-slate-50 object-cover shadow-[0_1px_2px_rgba(15,43,64,0.06)]"
                          loading="lazy"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-[#0F2B40] group-hover:text-[#D32323] transition-colors">{p.name}</span>
                          <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
                            {p.weight}
                            {p.otherPacks.length > 0 && ` + ${p.otherPacks.length} more pack${p.otherPacks.length > 1 ? 's' : ''}`}
                          </span>
                        </span>
                      </button>
                    </td>
                    <td>
                      <span className="inline-flex rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-[#0F2B40]/85">
                        {p.category}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      <span className="font-extrabold text-[#0F2B40] tabular-nums">{rupees(p.price)}</span>
                      {p.mrp > p.price && <span className="ml-1.5 text-xs text-slate-400 line-through tabular-nums">{rupees(p.mrp)}</span>}
                    </td>
                    <td>
                      <div className="inline-flex items-center rounded-xl border border-slate-200/90 bg-slate-50/80 p-0.5 shadow-[0_1px_2px_rgba(15,43,64,0.03)]">
                        {canEdit && (
                          <button
                            type="button"
                            aria-label={`One less ${p.name}`}
                            disabled={p.stock < 1}
                            onClick={() => quickAdjustProductStock(p, -1)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-600 shadow-2xs transition hover:bg-rose-50 hover:text-[#D32323] disabled:opacity-35"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <span className={`min-w-10 px-2 text-center text-xs font-extrabold tabular-nums ${p.stock <= p.threshold ? 'text-[#D32323]' : 'text-[#0F2B40]'}`}>
                          {p.stock}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            aria-label={`One more ${p.name}`}
                            onClick={() => quickAdjustProductStock(p, 1)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-600 shadow-2xs transition hover:bg-emerald-50 hover:text-emerald-700"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <button type="button" disabled={!canEdit} onClick={() => toggleProductStatus(p)} title="Show or hide on the website">
                        <Badge tone={p.status === 'Active' ? 'green' : p.apiStatus === 'OUT_OF_STOCK' ? 'amber' : 'gray'}>
                          {p.status === 'Active' ? 'Shown' : p.apiStatus === 'OUT_OF_STOCK' ? 'Sold out' : 'Hidden'}
                        </Badge>
                      </button>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={`${WEBSITE_URL}/product/${p.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Open on the website"
                          aria-label={`Open ${p.name} on the website`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 shadow-[0_1px_2px_rgba(15,43,64,0.04)] transition hover:border-[#0F2B40]/30 hover:bg-slate-50 hover:text-[#0F2B40]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        {canEdit && <IconButton icon={Pencil} label={`Edit ${p.name}`} onClick={() => setEditing({ id: p._id })} />}
                        {allowed('products:delete') && (
                          <IconButton icon={Trash2} label={`Delete ${p.name}`} danger onClick={() => window.confirm(`Delete "${p.name}" from the shop?`) && deleteProductOnBackend(p)} />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && <ProductEditor productId={editing.id} onClose={() => setEditing(null)} />}
      {isImporting && <ImportProducts categories={dbCategories} products={real} onClose={() => setImporting(false)} onDone={refreshLiveData} />}
    </div>
  );
}

/** Adds products from a CSV file. Rows with the same name become pack sizes of one product. */
function ImportProducts({ categories, products, onClose, onDone }) {
  const [rows, setRows] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const { notify } = useAdmin();

  const findCategory = (name, parentId) =>
    categories.find((c) => c.name.toLowerCase() === String(name || '').trim().toLowerCase() && (parentId ? String(c.parentId) === String(parentId) : !c.parentId));

  const groups = [...rows.reduce((map, row) => map.set(row.name.toLowerCase(), [...(map.get(row.name.toLowerCase()) || []), row]), new Map()).values()].map((packs) => {
    const first = packs[0];
    const category = findCategory(first.category);
    const problem = !first.name
      ? 'No name'
      : !category
        ? `Category "${first.category}" does not exist`
        : packs.some((p) => !p.weight || !(Number(p.price) > 0))
          ? 'Weight or price is missing'
          : products.some((p) => p.name.toLowerCase() === first.name.toLowerCase())
            ? 'A product with this name exists already'
            : '';
    return { packs, category, problem };
  });
  const ready = groups.filter((g) => !g.problem);

  const readFile = async (file) => {
    setResult(null);
    const parsed = parseCsv(await file.text()).filter((row) => row.name);
    if (parsed.length === 0) notify('This file has no products. Please use the sample file.', 'error');
    setRows(parsed);
  };

  const start = async () => {
    setBusy(true);
    const failed = [];
    let added = 0;
    for (const { packs, category } of ready) {
      const first = packs[0];
      const sku = first.sku || `${first.name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 18)}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
      const used = new Set();
      const variants = packs.map((p, i) => {
        const own = p.sku && !used.has(p.sku) ? p.sku : i === 0 ? sku : packSku(sku, p.weight);
        used.add(own);
        return { ...toVariant({ weight: p.weight, price: p.price, mrp: p.mrp, stock: p.stock }, null, own), isDefault: i === 0 };
      });
      try {
        await apiRequest('/products', {
          method: 'POST',
          body: JSON.stringify({
            name: first.name,
            sku,
            categoryId: category._id,
            subcategoryId: findCategory(first.subcategory, category._id)?._id || null,
            shortDescription: first.description || '',
            description: first.description || '',
            status: ['ACTIVE', 'INACTIVE', 'DRAFT', 'OUT_OF_STOCK'].includes(first.status?.toUpperCase()) ? first.status.toUpperCase() : 'ACTIVE',
            primaryImage: { url: first.photo || category.imageUrl || '/icon-192.png', alt: first.name },
            variants,
          }),
        });
        added += 1;
      } catch (err) {
        failed.push(`${first.name}: ${err.message}`);
      }
    }
    setBusy(false);
    setRows([]);
    setResult({ added, failed });
    refreshWebsite();
    onDone();
  };

  return (
    <Drawer
      title="Upload a product list"
      subtitle="Adds new products. Products that exist already are not changed."
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Close</Button>
          <Button kind="primary" busy={busy} disabled={ready.length === 0} onClick={start}>
            Add {ready.length} product{ready.length === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <ol className="space-y-5 text-[13px] text-slate-700">
        <li>
          <div className="mb-2 font-semibold">1. Download the sample and fill it in with Excel</div>
          <Button
            small
            icon={Download}
            onClick={() =>
              download('product-list-sample.csv', [
                COLUMNS,
                ['', 'Chicken Wings', 'Chicken', '', '500g', 180, 200, 20, 'Cleaned wings for frying', '', 'ACTIVE'],
                ['', 'Chicken Wings', 'Chicken', '', '1kg', 340, 380, 10, '', '', 'ACTIVE'],
              ])
            }
          >
            Sample file
          </Button>
          <p className="mt-2 text-xs text-slate-500">Use one row for each pack size. Rows with the same name become one product.</p>
        </li>
        <li>
          <div className="mb-2 font-semibold">2. Choose your file (CSV)</div>
          <input
            type="file"
            accept=".csv,text/csv"
            aria-label="Product list file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) readFile(file);
            }}
          />
        </li>
      </ol>
      {groups.length > 0 && (
        <ul className="mt-5 divide-y divide-slate-100 rounded-lg border border-slate-200 text-[13px]">
          {groups.map(({ packs, problem }) => (
            <li key={packs[0].name} className="flex items-center justify-between gap-3 px-3 py-2">
              <span>
                <span className="font-semibold">{packs[0].name}</span> <span className="text-slate-500">{packs.map((p) => `${p.weight} ₹${p.price}`).join(', ')}</span>
              </span>
              <Badge tone={problem ? 'red' : 'green'}>{problem || 'Ready'}</Badge>
            </li>
          ))}
        </ul>
      )}
      {result && (
        <div className="mt-5 rounded-lg bg-slate-50 p-3 text-[13px]" role="status">
          <strong>{result.added} added.</strong>
          {result.failed.map((line) => (
            <div key={line} className="text-[#D32323]">
              {line}
            </div>
          ))}
        </div>
      )}
    </Drawer>
  );
}
