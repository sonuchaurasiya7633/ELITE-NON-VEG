'use client';
import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import ImageUploadField from '../../components/ImageUploadField';
import { Button, Drawer, Field, ListEditor, SelectField, TextField, Toggle, useSave } from '../../components/ui';
import { formFor, ICONS } from './sectionForms';
import LinkField from './LinkField';

const ITEM_INPUTS = {
  badge: ['Small label'],
  title: ['Heading'],
  subtitle: ['Text', 2],
  desc: ['Text', 2],
  body: ['Text', 4],
  value: ['Number or short text'],
  label: ['What it means'],
  alt: ['What is on the photo'],
};
const COLOURS = [
  ['#FFF1F1', 'Light red'],
  ['#FFFFFF', 'White'],
  ['#F8FAFC', 'Light grey'],
  ['#EFF6FF', 'Light blue'],
  ['#ECFDF5', 'Light green'],
  ['#0D263A', 'Dark blue'],
  ['#D32323', 'Red'],
];
const isDark = (colour) => ['#0D263A', '#D32323'].includes(String(colour).toUpperCase());
const day = (date) => (date ? new Date(date).toISOString().slice(0, 10) : '');

/** Texts, photos and cards of one section of the website. */
export default function SectionEditor({ section, onClose, onSaved }) {
  const form = formFor(section);
  const [draft, setDraft] = useState(section);
  const [isDirty, setDirty] = useState(false);
  const [run, busy] = useSave();
  const config = draft.config || {};

  const set = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const setConfig = (patch) => set({ config: { ...config, ...patch } });
  const has = (name) => form.text.includes(name);

  const save = async (e) => {
    e.preventDefault();
    const { title, subtitle, ctaLabel, ctaUrl, isVisible, backgroundColor, startsAt, expiresAt } = draft;
    const res = await run(
      'PUT',
      `/cms/sections/${section._id}`,
      { title: title.trim() || section.title, subtitle, ctaLabel, ctaUrl, isVisible, backgroundColor, startsAt: startsAt || null, expiresAt: expiresAt || null, config: form.items ? { ...config, itemsLive: true } : config },
      'Saved. It is live on the website'
    );
    if (res) onSaved(res.data);
  };
  const undo = async () => {
    if (!window.confirm('Go back to the version before the last save?')) return;
    const res = await run('POST', `/cms/sections/${section._id}/undo`, undefined, 'The older version is back');
    if (res) onSaved(res.data);
  };

  return (
    <Drawer
      title={form.name || section.title}
      subtitle={form.name ? section.title : undefined}
      isDirty={isDirty}
      onClose={onClose}
      footer={
        <>
          <Button icon={RotateCcw} onClick={undo} disabled={busy} className="mr-auto">
            Undo last save
          </Button>
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" type="submit" form="section-form" busy={busy}>
            Save
          </Button>
        </>
      }
    >
      <form id="section-form" onSubmit={save} className="space-y-4">
        {form.note && <p className="rounded-lg bg-sky-50 p-3 text-xs text-sky-900">{form.note}</p>}
        {has('badge') && <TextField label="Small label above the heading" value={config.badge} onChange={(badge) => setConfig({ badge })} />}
        {has('title') && <TextField label="Heading" value={draft.title} onChange={(title) => set({ title })} />}
        {has('subtitle') && <TextField label="Text under the heading" rows={2} value={draft.subtitle} onChange={(subtitle) => set({ subtitle })} />}
        {has('description') && <TextField label="Longer text" rows={4} value={config.description} onChange={(description) => setConfig({ description })} />}
        {Object.entries(form.fields || {}).map(([key, label]) => (
          <TextField key={key} label={label} value={config.fields?.[key]} onChange={(value) => setConfig({ fields: { ...config.fields, [key]: value } })} />
        ))}
        {has('image') && <ImageUploadField compact label="Photo" folder="cms" value={config.imageUrl} onChange={(imageUrl) => setConfig({ imageUrl })} />}
        {(has('cta') || has('ctaLabel')) && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Button text" value={draft.ctaLabel} onChange={(ctaLabel) => set({ ctaLabel })} />
            {has('cta') && <LinkField label="Button opens" value={draft.ctaUrl} onChange={(ctaUrl) => set({ ctaUrl })} />}
          </div>
        )}
        {has('colour') && (
          <SelectField
            label="Background"
            value={String(draft.backgroundColor || '').toUpperCase()}
            onChange={(backgroundColor) => set({ backgroundColor, config: { ...config, textColor: isDark(backgroundColor) ? '#FFFFFF' : '#0D263A' } })}
            options={COLOURS}
          />
        )}
        {form.items && (
          <Field label={`${form.items.name[0].toUpperCase()}${form.items.name.slice(1)}s (${config.items?.length || 0})`}>
            <ListEditor
              items={config.items}
              onChange={(items) => setConfig({ items })}
              empty={Object.fromEntries(form.items.inputs.map((name) => [name, '']))}
              canAdd={!form.items.fixed}
              canRemove={!form.items.fixed}
              addLabel={`Add ${form.items.name}`}
              titleOf={(item) => item.title || item.value}
              render={(item, change) =>
                form.items.inputs.map((name) => {
                  if (name === 'image') return <ImageUploadField key={name} compact label="Photo" folder="cms" value={item.image} onChange={(image) => change({ image })} />;
                  if (name === 'url') return <LinkField key={name} label="Opens" value={item.url} onChange={(url) => change({ url })} />;
                  if (name === 'icon') {
                    const known = ICONS.some(([id]) => id === (item.icon || ''));
                    return <SelectField key={name} label="Icon" value={item.icon} onChange={(icon) => change({ icon })} options={known ? ICONS : [...ICONS, [item.icon, item.icon]]} />;
                  }
                  const [label, rows] = ITEM_INPUTS[name];
                  // Older items can hold their text under another name.
                  const value = item[name] ?? (name === 'body' ? item.subtitle || item.desc : undefined);
                  return <TextField key={name} label={label} rows={rows} value={value} onChange={(text) => change({ [name]: text })} />;
                })
              }
            />
          </Field>
        )}

        <div className="space-y-4 rounded-lg border border-slate-200 p-3">
          <Toggle label="Show this section" checked={draft.isVisible !== false} onChange={(isVisible) => set({ isVisible })} />
          {section.isCustom && (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField type="date" label="Show from" hint="Leave empty to show it now" value={day(draft.startsAt)} onChange={(date) => set({ startsAt: date ? `${date}T00:00:00+05:30` : null })} />
              <TextField type="date" label="Show until" hint="Good for festival offers" value={day(draft.expiresAt)} onChange={(date) => set({ expiresAt: date ? `${date}T23:59:59+05:30` : null })} />
            </div>
          )}
        </div>
      </form>
    </Drawer>
  );
}
