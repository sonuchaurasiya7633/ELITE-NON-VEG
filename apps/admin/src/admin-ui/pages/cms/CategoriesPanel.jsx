'use client';
import React, { useState } from 'react';
import { ArrowDown, ArrowUp, CornerDownRight, FolderPlus, Pencil, Plus, Scissors, Trash2 } from 'lucide-react';
import ImageUploadField from '../../components/ImageUploadField';
import { Badge, Button, Card, Chips, Drawer, Empty, IconButton, SelectField, TextField, Toggle, refreshWebsite, useSave } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';
import SeoEditor from '../seo/SeoEditor';

const EMPTY = { name: '', parentId: '', description: '', imageUrl: '', isVisible: true, showOnHomepage: true };

export default function CategoriesPanel() {
  const { dbCategories, dbCuttingStyles, products, refreshLiveData } = useAdmin();
  const [editing, setEditing] = useState(null);
  const [cut, setCut] = useState({ name: '', charge: '' });
  const [run, busy] = useSave();

  const sorted = [...dbCategories].sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  const mains = sorted.filter((c) => !c.parentId);
  const totalSubs = sorted.length - mains.length;
  const childrenOf = (id) => sorted.filter((c) => String(c.parentId) === String(id));
  const count = (id) => products.filter((p) => p._id && String(p.categoryId) === String(id)).length;
  const subCount = (id) => products.filter((p) => p._id && String(p.subcategoryId) === String(id)).length;

  const done = async () => {
    refreshWebsite();
    await refreshLiveData();
  };
  const move = async (list, from, to) => {
    const ids = list.map((c) => c._id);
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    if (await run('POST', '/categories/reorder', { orderedIds: ids })) await done();
  };
  const remove = async (category) => {
    if (!window.confirm(`Delete "${category.name}"?`)) return;
    if (await run('DELETE', `/categories/${category._id}`, undefined, `"${category.name}" is deleted`)) await done();
  };

  const row = (category, i, list, isSub) => (
    <div
      key={category._id}
      className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[#0F2B40]/[0.025] ${isSub ? 'bg-slate-50/60 pl-10' : ''}`}
    >
      {isSub && <CornerDownRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />}
      {category.imageUrl ? (
        <img
          src={category.imageUrl}
          alt=""
          className={`${isSub ? 'h-9 w-9' : 'h-11 w-11'} shrink-0 rounded-xl border border-slate-200/90 bg-slate-50 object-cover shadow-[0_1px_2px_rgba(15,43,64,0.06)]`}
          loading="lazy"
        />
      ) : (
        <span className={`${isSub ? 'h-9 w-9' : 'h-11 w-11'} shrink-0 rounded-xl border border-slate-200/80 bg-slate-100`} />
      )}
      <button type="button" onClick={() => setEditing(category)} className="min-w-0 flex-1 text-left">
        <span className="flex items-center gap-2">
          <span className="truncate text-[13px] font-bold text-[#0F2B40]">{category.name}</span>
          {isSub && <Badge tone="blue">Subcategory</Badge>}
          {category.isVisible === false && <Badge>Hidden</Badge>}
        </span>
        <span className="mt-0.5 block truncate text-xs text-slate-500">
          {isSub
            ? `${subCount(category._id)} products`
            : `${count(category._id)} products · ${childrenOf(category._id).length} subcategories`}
          {category.description && ` · ${category.description}`}
        </span>
      </button>
      <div className="flex items-center gap-1.5">
        {!isSub && (
          <Button
            small
            icon={FolderPlus}
            onClick={() => setEditing({ ...EMPTY, parentId: category._id, _createAsSub: true })}
            title={`Add a subcategory under ${category.name}`}
          >
            <span className="hidden sm:inline">Add sub</span>
          </Button>
        )}
        <IconButton icon={ArrowUp} label={`Move ${category.name} up`} disabled={i === 0 || busy} onClick={() => move(list, i, i - 1)} />
        <IconButton icon={ArrowDown} label={`Move ${category.name} down`} disabled={i === list.length - 1 || busy} onClick={() => move(list, i, i + 1)} />
        <IconButton icon={Pencil} label={`Edit ${category.name}`} onClick={() => setEditing(category)} />
        <IconButton icon={Trash2} label={`Delete ${category.name}`} danger onClick={() => remove(category)} />
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1fr_320px]">
      <Card
        title={`Categories (${mains.length}) · Subcategories (${totalSubs})`}
        hint="Click 'Add subcategory' or 'Add sub' on any category row to create a subcategory"
        action={
          <div className="flex flex-wrap gap-2">
            {mains.length > 0 && (
              <Button
                kind="dark"
                icon={FolderPlus}
                onClick={() => setEditing({ ...EMPTY, parentId: mains[0]._id, _createAsSub: true })}
              >
                Add subcategory
              </Button>
            )}
            <Button kind="primary" icon={Plus} onClick={() => setEditing({ ...EMPTY })}>
              Add category
            </Button>
          </div>
        }
      >
        {mains.length === 0 ? (
          <Empty>No categories yet. Add a main category first, then you can add subcategories under it.</Empty>
        ) : (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,43,64,0.04)]">
            {mains.map((main, i) => {
              const subs = childrenOf(main._id);
              return (
                <div key={main._id} className="divide-y divide-slate-100">
                  {row(main, i, mains, false)}
                  {subs.map((sub, n) => row(sub, n, subs, true))}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="Cutting styles" hint="Choose them for a product under Products › Cutting">
        <ul className="mb-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 text-[13px]">
          {dbCuttingStyles.map((style) => (
            <li key={style._id} className="flex items-center justify-between px-3 py-2.5">
              <span className="flex items-center gap-2 font-semibold text-[#0F2B40]">
                <Scissors className="h-3.5 w-3.5 text-[#D32323]" /> {style.name}
              </span>
              <span className="text-xs font-semibold text-slate-500">{style.defaultExtraChargePaise ? `+₹${style.defaultExtraChargePaise / 100}` : 'Free'}</span>
            </li>
          ))}
        </ul>
        <form
          className="grid grid-cols-[1fr_5rem] items-end gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!cut.name.trim()) return;
            const body = { name: cut.name.trim(), defaultExtraChargePaise: Math.max(0, Math.round(Number(cut.charge) * 100) || 0) };
            if (await run('POST', '/categories/cutting-styles', body, `"${body.name}" is added`)) {
              setCut({ name: '', charge: '' });
              await refreshLiveData();
            }
          }}
        >
          <TextField label="New cutting style" value={cut.name} onChange={(name) => setCut({ ...cut, name })} />
          <TextField label="Extra ₹" type="number" min="0" value={cut.charge} onChange={(charge) => setCut({ ...cut, charge })} />
          <Button type="submit" busy={busy} className="col-span-2">
            Add cutting style
          </Button>
        </form>
      </Card>

      {editing && <CategoryEditor category={editing} mains={mains} hasChildren={editing._id && childrenOf(editing._id).length > 0} onClose={() => setEditing(null)} onSaved={done} />}
    </div>
  );
}

function CategoryEditor({ category, mains, hasChildren, onClose, onSaved }) {
  const { allowed, notify } = useAdmin();
  const initialIsSub = Boolean(category.parentId || category._createAsSub);
  const [kind, setKind] = useState(initialIsSub ? 'sub' : 'main');
  const [form, setForm] = useState({ ...EMPTY, ...category, parentId: category.parentId || '' });
  const [isDirty, setDirty] = useState(false);
  const [run, busy] = useSave();
  const set = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const parentChoices = mains.filter((c) => c._id !== category._id);

  const switchKind = (next) => {
    if (next === 'sub' && hasChildren) {
      return notify('This category already has subcategories, so it must stay a Main Category', 'error');
    }
    if (next === 'sub' && parentChoices.length === 0) {
      return notify('Create a Main Category first before adding a Subcategory', 'error');
    }
    setKind(next);
    if (next === 'main') {
      set({ parentId: '' });
    } else if (!form.parentId && parentChoices[0]) {
      set({ parentId: parentChoices[0]._id });
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (kind === 'sub' && !form.parentId) {
      return notify('Please select a Parent Category for this subcategory', 'error');
    }
    const { name, description, imageUrl, isVisible, showOnHomepage } = form;
    const body = {
      name: name.trim(),
      description,
      imageUrl,
      isVisible,
      showOnHomepage: kind === 'main' ? showOnHomepage : false,
      parentId: kind === 'sub' ? form.parentId : null,
    };
    const res = category._id
      ? await run('PUT', `/categories/${category._id}`, body, `"${body.name}" is saved`)
      : await run('POST', '/categories', { ...body, displayOrder: mains.length + 1 }, `"${body.name}" is added`);
    if (!res) return;
    await onSaved();
    onClose();
  };

  const isSub = kind === 'sub';
  const parentName = mains.find((m) => String(m._id) === String(form.parentId))?.name;

  return (
    <Drawer
      title={category._id ? category.name : isSub ? 'Add a subcategory' : 'Add a main category'}
      subtitle={isSub && parentName ? `Subcategory under ${parentName}` : 'Main store category'}
      isDirty={isDirty}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" type="submit" form="category-form" busy={busy}>
            {category._id ? 'Save changes' : isSub ? 'Add subcategory' : 'Add category'}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={save} className="space-y-4">
        {!hasChildren && (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700">Category type</div>
            <Chips
              label="Category type"
              value={kind}
              onChange={switchKind}
              options={[
                ['main', 'Main Category'],
                ['sub', 'Subcategory'],
              ]}
            />
          </div>
        )}

        {isSub && (
          <SelectField
            label="Parent Category"
            hint="Select which main category this subcategory belongs under"
            value={form.parentId}
            onChange={(parentId) => set({ parentId })}
            options={[['', 'Choose a main category...'], ...parentChoices.map((c) => [c._id, c.name])]}
          />
        )}

        <TextField
          label={isSub ? 'Subcategory name' : 'Category name'}
          required
          value={form.name}
          onChange={(name) => set({ name })}
          placeholder={isSub ? 'e.g. Boneless Chicken / Curry Cuts' : 'e.g. Chicken'}
        />
        <TextField label="Short description" hint="Shown in the menu and used for Google" rows={2} max={160} value={form.description} onChange={(description) => set({ description })} />
        <ImageUploadField compact label="Photo" folder="categories" value={form.imageUrl} onChange={(imageUrl) => set({ imageUrl })} />
        <Toggle label="Show on the website" checked={form.isVisible !== false} onChange={(isVisible) => set({ isVisible })} />
        {!isSub && <Toggle label="Show on the home page" checked={form.showOnHomepage !== false} onChange={(showOnHomepage) => set({ showOnHomepage })} />}
      </form>
      {category._id && allowed('seo:manage') && (
        <details className="mt-6 rounded-lg border border-slate-200">
          <summary className="cursor-pointer px-3 py-2.5 text-[13px] font-semibold">Google & AI texts</summary>
          <div className="border-t border-slate-200 p-3">
            <SeoEditor type="category" id={category._id} />
          </div>
        </details>
      )}
    </Drawer>
  );
}
