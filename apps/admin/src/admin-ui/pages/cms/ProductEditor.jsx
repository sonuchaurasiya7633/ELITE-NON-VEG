'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Plus, X } from 'lucide-react';
import { Button, Chips, Drawer, Field, IconButton, inputClass, LoadError, Loading, SelectField, TextField, Toggle, refreshWebsite, useSave } from '../../components/ui';
import { apiRequest, chargedPaise, mainVariantIndex, packSku, toVariant, useAdmin } from '../../context/AdminContext';
import SeoEditor from '../seo/SeoEditor';
import ProductPhotos from './ProductPhotos';

const TABS = [
  ['basic', 'Basic'],
  ['price', 'Price & Stock'],
  ['photos', 'Photos'],
  ['cuts', 'Cutting'],
  ['text', 'Description'],
  ['seo', 'Google & AI'],
];

// A new product is filled in step by step. The Google tab needs a saved product.
const STEPS = TABS.map(([id]) => id).filter((id) => id !== 'seo');

const NEW_PACK = { sku: '', weight: '', price: '', mrp: '', stock: 0, threshold: 5 };
const toPack = (v) => ({
  sku: v.sku,
  weight: v.label,
  price: chargedPaise(v) / 100,
  mrp: (Number(v.mrpPaise) || 0) / 100,
  stock: v.stockQty ?? 0,
  threshold: v.lowStockThreshold ?? 5,
});

const EMPTY = {
  name: '',
  sku: '',
  slug: '',
  categoryId: '',
  subcategoryId: '',
  status: 'ACTIVE',
  isBestSeller: false,
  isNewArrival: false,
  isFreshCatch: false,
  isFishPrebookEligible: false,
  shortDescription: '',
  description: '',
  nutrition: [],
  provenance: '',
  preparation: '',
  photos: [],
  detailPhoto: '',
  packs: [{ ...NEW_PACK, weight: '500g', stock: 25 }],
  mainPack: 0,
  cuts: [],
};

function toForm(product) {
  const idOf = (ref) => (ref && typeof ref === 'object' ? ref._id : ref) || '';
  return {
    ...EMPTY,
    ...Object.fromEntries(Object.keys(EMPTY).filter((key) => product[key] !== undefined && product[key] !== null).map((key) => [key, product[key]])),
    categoryId: idOf(product.categoryId),
    subcategoryId: idOf(product.subcategoryId),
    photos: [...new Set([product.primaryImage?.url, ...(product.gallery || []).map((g) => g.url)].filter(Boolean))],
    packs: product.variants.map(toPack),
    mainPack: mainVariantIndex(product.variants),
    cuts: product.cuttingRules || [],
  };
}

const autoSku = (name) =>
  `${name.toUpperCase().replace(/[^A-Z0-9 ]/g, '').split(' ').filter(Boolean).slice(0, 3).map((w) => w.slice(0, 4)).join('-') || 'ITEM'}-${Date.now().toString(36).slice(-4).toUpperCase()}`;

/** Adds a product (no `productId`, `categoryId` is chosen already) or changes one. */
export default function ProductEditor({ productId, categoryId = '', onClose, onSaved }) {
  const { dbCategories, dbCuttingStyles, refreshLiveData, notify, allowed } = useAdmin();
  const [saved, setSaved] = useState(null); // The product as it is in the database
  const [form, setForm] = useState(productId ? null : { ...EMPTY, categoryId });
  const [tab, setTab] = useState('basic');
  const [maxStep, setMaxStep] = useState(0);
  const [isDirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [newFact, setNewFact] = useState('');
  const [isUploading, setUploading] = useState(false);
  const [run, busy] = useSave();
  const top = useRef(null);
  const steppedAt = useRef(0);

  const step = productId ? -1 : STEPS.indexOf(tab); // -1: a saved product, all tabs are open
  const isLastStep = step < 0 || step === STEPS.length - 1;
  const goTo = (next) => {
    steppedAt.current = Date.now();
    const nextIdx = STEPS.indexOf(next);
    if (nextIdx > maxStep) setMaxStep(nextIdx);
    setTab(next);
    top.current?.scrollIntoView({ block: 'start' });
  };

  const load = () => {
    setError('');
    apiRequest(`/products/${productId}`)
      .then((res) => {
        setSaved(res.data.product);
        setForm(toForm(res.data.product));
      })
      .catch((err) => setError(err.message));
  };
  useEffect(() => {
    if (productId) load();
    // Only for another product
  }, [productId]);

  const set = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const setPack = (index, patch) => set({ packs: form.packs.map((p, i) => (i === index ? { ...p, ...patch } : p)) });

  const mains = useMemo(() => dbCategories.filter((c) => !c.parentId), [dbCategories]);
  const subs = dbCategories.filter((c) => c.parentId && String(c.parentId) === String(form?.categoryId));

  // All cutting styles of the shop, plus cuts that only this product has
  const cutRows = useMemo(() => {
    if (!form) return [];
    const names = new Set(dbCuttingStyles.map((style) => style.name));
    return [
      ...dbCuttingStyles.map((style) => ({
        cuttingStyleId: style._id,
        name: style.name,
        extraChargePaise: style.defaultExtraChargePaise || 0,
        prepMinutes: style.defaultPrepMinutes ?? 10,
      })),
      ...form.cuts.filter((cut) => !names.has(cut.name)),
    ];
  }, [dbCuttingStyles, form]);

  /** The first thing that is missing: [tab, text], or null. */
  const findProblem = () =>
    !form.name.trim()
      ? ['basic', 'Enter the product name']
      : !form.categoryId
        ? ['basic', 'Choose a category']
        : form.packs.some((p) => !String(p.weight).trim() || !(Number(p.price) > 0))
          ? ['price', 'Every pack needs a weight and a price']
          : new Set(form.packs.map((p) => String(p.weight).replace(/\s/g, '').toLowerCase())).size !== form.packs.length
            ? ['price', 'Two packs have the same weight']
            : !form.photos[0]
              ? ['photos', 'Add the main photo']
              : null;

  const save = async (e) => {
    e.preventDefault();
    if (isUploading) return notify('Please wait until the photos are uploaded', 'error');
    const problem = findProblem();
    // "Next" only looks at the steps up to here
    if (problem && (isLastStep || STEPS.indexOf(problem[0]) <= step)) {
      if (problem[0] !== tab) goTo(problem[0]);
      notify(problem[1], 'error');
      return;
    }
    if (!isLastStep) return goTo(STEPS[step + 1]);
    // A double click on the last "Next" must not add the product
    if (step >= 0 && Date.now() - steppedAt.current < 600) return;

    const name = form.name.trim();

    const sku = form.sku.trim() || autoSku(name);
    const before = saved?.variants || [];
    const variants = form.packs.map((pack, i) => {
      const old = before.find((v) => v.sku && v.sku === pack.sku);
      return { ...toVariant(pack, old, old?.sku || (i === 0 && !saved ? sku : packSku(sku, pack.weight))), isDefault: i === form.mainPack };
    });
    const { photos } = form;
    const body = {
      name,
      sku,
      slug: form.slug || undefined,
      categoryId: form.categoryId,
      subcategoryId: form.subcategoryId || null,
      status: form.status,
      isBestSeller: form.isBestSeller,
      isNewArrival: form.isNewArrival,
      isFreshCatch: form.isFreshCatch,
      isFishPrebookEligible: form.isFishPrebookEligible,
      shortDescription: form.shortDescription.trim(),
      description: form.description.trim(),
      nutrition: form.nutrition,
      provenance: form.provenance.trim(),
      preparation: form.preparation.trim(),
      primaryImage: { ...(saved?.primaryImage?.url === photos[0] ? saved.primaryImage : {}), url: photos[0], alt: saved?.primaryImage?.alt || name },
      gallery: photos.slice(1).map((url) => ({ url, alt: name })),
      detailPhoto: form.detailPhoto,
      variants,
      cuttingRules: form.cuts.map(({ _id, ...cut }) => cut),
    };
    const res = saved ? await run('PUT', `/products/${saved._id}`, body) : await run('POST', '/products', body);
    if (!res) return;
    notify(res.data?.approvalId ? res.message : `"${name}" is saved and live on the website`);
    refreshWebsite();
    await refreshLiveData();
    onSaved?.();
    onClose();
  };

  return (
    <Drawer
      wide
      title={saved ? saved.name : productId ? 'Product' : 'Add a product'}
      subtitle={saved ? `Address on the website: /product/${saved.slug}` : step < 0 ? '' : `Step ${step + 1} of ${STEPS.length}: ${TABS[step][1]}`}
      isDirty={isDirty}
      onClose={onClose}
      footer={
        form &&
        tab !== 'seo' && (
          <>
            {step > 0 ? (
              <Button icon={ArrowLeft} disabled={busy} onClick={() => goTo(STEPS[step - 1])} className="mr-auto">
                Back
              </Button>
            ) : (
              <Button onClick={onClose}>Cancel</Button>
            )}
            <Button kind="primary" type="submit" form="product-form" busy={busy} disabled={isUploading}>
              {isUploading ? (
                'Uploading photos...'
              ) : !isLastStep ? (
                <>
                  Next <ArrowRight className="h-4 w-4" />
                </>
              ) : saved ? (
                <>
                  <Check className="h-4 w-4" /> Save changes
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" /> Add product
                </>
              )}
            </Button>
          </>
        )
      }
    >
      {error && <LoadError error={error} onRetry={load} />}
      {!form && !error && <Loading />}
      {form && (
        <div ref={top} className="space-y-5">
          {step >= 0 && (
            <div className="space-y-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0F2B40] to-[#D32323] transition-all duration-300"
                  style={{ width: `${Math.round(((step + 1) / STEPS.length) * 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>
                  Step {step + 1} of {STEPS.length}: <strong className="text-[#0F2B40]">{TABS[step][1]}</strong>
                </span>
                <span>{isLastStep ? 'Ready to publish' : `Next: ${TABS[step + 1][1]}`}</span>
              </div>
            </div>
          )}
          <Chips
            label="Product details"
            value={tab}
            onChange={(next) => {
              if (next === 'seo' && isDirty) return notify('Save the product first, then open Google & AI', 'error');
              // Any reached step can be revisited; future steps unlock via Next
              if (step >= 0 && STEPS.indexOf(next) > maxStep) return notify('Click Next to continue to this step');
              setTab(next);
            }}
            options={
              step >= 0
                ? STEPS.map((id, i) => [id, i < step ? `✓ ${TABS[i][1]}` : `${i + 1}. ${TABS[i][1]}`])
                : TABS.filter(([id]) => id !== 'seo' || (saved && allowed('seo:manage')))
            }
          />
          {tab === 'seo' ? (
            <SeoEditor type="product" id={saved._id} />
          ) : (
            <form id="product-form" onSubmit={save} className="space-y-4">
              {tab === 'basic' && (
                <>
                  <TextField label="Product name" value={form.name} onChange={(name) => set({ name })} placeholder="Chicken Curry Cut" autoFocus={!saved} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <SelectField
                      label="Category"
                      value={form.categoryId}
                      onChange={(categoryId) => set({ categoryId, subcategoryId: '' })}
                      options={[['', 'Choose...'], ...mains.map((c) => [c._id, c.name])]}
                    />
                    <SelectField
                      label="Subcategory"
                      value={form.subcategoryId}
                      onChange={(subcategoryId) => set({ subcategoryId })}
                      options={[['', subs.length ? 'None' : 'This category has none'], ...subs.map((c) => [c._id, c.name])]}
                    />
                  </div>
                  <SelectField
                    label="Show on the website"
                    value={form.status}
                    onChange={(status) => set({ status })}
                    options={[
                      ['ACTIVE', 'Yes, customers can order it'],
                      ['OUT_OF_STOCK', 'Show it as sold out'],
                      ['INACTIVE', 'No, hide it'],
                      ...(['ACTIVE', 'OUT_OF_STOCK', 'INACTIVE'].includes(form.status) ? [] : [[form.status, form.status]]),
                    ]}
                  />
                  <div className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2">
                    <Toggle label="Best seller" hint="Shown first, with a label" checked={form.isBestSeller} onChange={(isBestSeller) => set({ isBestSeller })} />
                    <Toggle label="New" hint='Gets a "New" label' checked={form.isNewArrival} onChange={(isNewArrival) => set({ isNewArrival })} />
                    <Toggle
                      label="Pre-book only"
                      hint="Seafood: ordered before 10 PM, delivered next morning"
                      checked={form.isFishPrebookEligible}
                      onChange={(isFishPrebookEligible) => set({ isFishPrebookEligible })}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Item code (SKU)" hint="Leave empty to create one" value={form.sku} onChange={(sku) => set({ sku })} />
                    {saved && <TextField label="Web address" hint="Old links keep working" value={form.slug} onChange={(slug) => set({ slug })} />}
                  </div>
                </>
              )}

              {tab === 'price' && (
                <>
                  <p className="text-xs text-slate-500">
                    The website shows and charges these prices as soon as you save. MRP is the crossed-out price. Keep it the same as the price when there is no offer.
                  </p>
                  <div className="space-y-2">
                    {form.packs.map((pack, i) => (
                      <div key={i} className="rounded-lg border border-slate-200 p-3">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                          <TextField label="Weight / pack" value={pack.weight} onChange={(weight) => setPack(i, { weight })} placeholder="500g" />
                          {[
                            ['price', 'Price ₹'],
                            ['mrp', 'MRP ₹'],
                            ['stock', 'Stock'],
                            ['threshold', 'Warn below'],
                          ].map(([key, label]) => (
                            <TextField key={key} label={label} type="number" min="0" step={key === 'price' || key === 'mrp' ? 'any' : 1} value={pack[key]} onChange={(v) => setPack(i, { [key]: v })} />
                          ))}
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                            <input type="radio" name="main-pack" checked={form.mainPack === i} onChange={() => set({ mainPack: i })} /> Shown on the product card
                          </label>
                          {form.packs.length > 1 && (
                            <IconButton
                              icon={X}
                              label="Remove this pack"
                              danger
                              onClick={() =>
                                set({
                                  packs: form.packs.filter((_, n) => n !== i),
                                  mainPack: form.mainPack === i ? 0 : form.mainPack - (form.mainPack > i ? 1 : 0),
                                })
                              }
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <Button small icon={Plus} onClick={() => set({ packs: [...form.packs, { ...NEW_PACK }] })}>
                    Add a pack size
                  </Button>
                </>
              )}

              {tab === 'photos' && (
                <ProductPhotos
                  photos={form.photos}
                  detailPhoto={form.detailPhoto}
                  onUploading={setUploading}
                  onChange={(change) => {
                    setForm((prev) => ({ ...prev, ...change(prev) }));
                    setDirty(true);
                  }}
                />
              )}

              {tab === 'cuts' && (
                <>
                  <p className="text-xs text-slate-500">Tick the cuts a customer can choose, and what each one costs extra.</p>
                  {cutRows.length === 0 && <p className="text-[13px] text-slate-500">No cutting styles yet. Add them in Categories.</p>}
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {cutRows.map((row) => {
                      const own = form.cuts.find((cut) => cut.name === row.name);
                      const isOn = Boolean(own && own.isAvailable !== false);
                      const others = form.cuts.filter((cut) => cut.name !== row.name);
                      return (
                        <div key={row.name} className="flex items-center justify-between gap-3 px-3 py-2">
                          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[#0F2B40]">
                            <input type="checkbox" checked={isOn} onChange={() => set({ cuts: isOn ? others : [...others, { ...row, ...own, isAvailable: true }] })} />
                            {row.name}
                          </label>
                          {isOn && (
                            <label className="flex items-center gap-1 text-xs text-slate-500">
                              Extra ₹
                              <input
                                type="number"
                                min="0"
                                value={own.extraChargePaise / 100}
                                onChange={(e) => set({ cuts: form.cuts.map((cut) => (cut.name === row.name ? { ...cut, extraChargePaise: Math.max(0, Math.round(Number(e.target.value) * 100) || 0) } : cut)) })}
                                className="w-20 rounded-md border border-slate-300 px-2 py-1 text-right text-[13px]"
                              />
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {tab === 'text' && (
                <>
                  <TextField label="Short description" hint="One line. Shown on the product card and in Google" max={160} value={form.shortDescription} onChange={(shortDescription) => set({ shortDescription })} />
                  <TextField label="Full description" hint="What it is, how it is cut, what to cook with it" rows={5} value={form.description} onChange={(description) => set({ description })} />
                  <TextField label="Where it comes from" value={form.provenance} onChange={(provenance) => set({ provenance })} placeholder="Free-range farms in Telangana" />
                  <TextField label="How it is prepared" value={form.preparation} onChange={(preparation) => set({ preparation })} placeholder="Skin removed, cut into curry pieces after you order" />
                  <Field label="Nutrition facts" hint="Write only facts you can prove, for example from a lab report">
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {form.nutrition.map((fact) => (
                        <span key={fact} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1.5 text-xs">
                          {fact}
                          <button type="button" aria-label={`Remove ${fact}`} onClick={() => set({ nutrition: form.nutrition.filter((f) => f !== fact) })} className="rounded-full p-0.5 hover:bg-slate-200">
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <input
                      value={newFact}
                      onChange={(e) => setNewFact(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return;
                        e.preventDefault();
                        const fact = newFact.trim();
                        if (fact && !form.nutrition.includes(fact)) set({ nutrition: [...form.nutrition, fact] });
                        setNewFact('');
                      }}
                      placeholder="Protein: 21g / 100g, then press Enter"
                      aria-label="Add a nutrition fact"
                      className={inputClass}
                    />
                  </Field>
                </>
              )}
            </form>
          )}
        </div>
      )}
    </Drawer>
  );
}
