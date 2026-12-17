'use client';
import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Drawer, Empty, IconButton, LoadError, Loading, SelectField, TextField, Toggle, refreshWebsite, useLoad, useSave } from '../../components/ui';

export default function FaqPanel() {
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
      <FaqList />
      <Testimonials />
    </div>
  );
}

/** A list of small records with a form. `form(record, change)` draws the inputs. */
function RecordList({ title, hint, path, empty, addLabel, nameOf, detailOf, form, deleteText }) {
  const { data, error, loading, reload } = useLoad(path);
  const [editing, setEditing] = useState(null);
  const [isDirty, setDirty] = useState(false);
  const [run, busy] = useSave();

  const open = (record) => {
    setEditing(record);
    setDirty(false);
  };
  const save = async (e) => {
    e.preventDefault();
    const { _id, createdAt, updatedAt, __v, ...body } = editing;
    const res = _id ? await run('PATCH', `${path}/${_id}`, body, 'Saved') : await run('POST', path, { ...body, displayOrder: (data?.length || 0) + 1 }, 'Added');
    if (!res) return;
    setEditing(null);
    refreshWebsite();
    reload();
  };
  const remove = async (record) => {
    if (!window.confirm(deleteText)) return;
    if (await run('DELETE', `${path}/${record._id}`, undefined, 'Deleted')) {
      refreshWebsite();
      reload();
    }
  };

  return (
    <Card
      title={`${title}${data ? ` (${data.length})` : ''}`}
      hint={hint}
      action={
        <Button kind="primary" icon={Plus} onClick={() => open({ ...empty })}>
          {addLabel}
        </Button>
      }
    >
      {loading && <Loading />}
      {!loading && !data && <LoadError error={error} onRetry={reload} />}
      {data?.length === 0 && <Empty>Nothing here yet.</Empty>}
      {data?.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {data.map((record) => (
            <li key={record._id} className="flex items-start gap-2 py-2.5">
              <button type="button" onClick={() => open({ ...record })} className="min-w-0 flex-1 text-left">
                <span className="block text-[13px] font-semibold text-[#0F2B40]">{nameOf(record)}</span>
                <span className="line-clamp-2 text-xs text-slate-500">{detailOf(record)}</span>
              </button>
              {!record.isPublished && <Badge>Hidden</Badge>}
              <IconButton icon={Pencil} label={`Edit: ${nameOf(record)}`} onClick={() => open({ ...record })} />
              <IconButton icon={Trash2} label={`Delete: ${nameOf(record)}`} danger disabled={busy} onClick={() => remove(record)} />
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <Drawer
          title={editing._id ? `Edit ${title.toLowerCase()}` : addLabel}
          isDirty={isDirty}
          onClose={() => setEditing(null)}
          footer={
            <>
              <Button onClick={() => setEditing(null)}>Cancel</Button>
              <Button kind="primary" type="submit" form="record-form" busy={busy}>
                Save
              </Button>
            </>
          }
        >
          <form id="record-form" onSubmit={save} className="space-y-4">
            {form(editing, (patch) => {
              setEditing((prev) => ({ ...prev, ...patch }));
              setDirty(true);
            })}
            <Toggle label="Show on the website" checked={editing.isPublished} onChange={(isPublished) => setEditing((prev) => ({ ...prev, isPublished }))} />
          </form>
        </Drawer>
      )}
    </Card>
  );
}

export const FaqList = () => (
  <RecordList
    title="Questions & answers"
    hint="On your FAQ page. Google and AI assistants read them too"
    path="/cms/faqs"
    addLabel="Add question"
    deleteText="Delete this question?"
    empty={{ question: '', answer: '', category: 'General', isPublished: true }}
    nameOf={(faq) => faq.question}
    detailOf={(faq) => faq.answer}
    form={(record, change) => (
      <>
        <TextField label="Question" hint="Write it the way a customer asks it" required minLength={5} value={record.question} onChange={(question) => change({ question })} placeholder="Do you deliver on Sunday?" />
        <TextField label="Answer" hint="Start with the direct answer. 2 or 3 sentences are enough" rows={5} required minLength={5} value={record.answer} onChange={(answer) => change({ answer })} />
      </>
    )}
  />
);

const Testimonials = () => (
  <RecordList
    title="Testimonials"
    hint="Customer words on the home page. Use only what real customers said"
    path="/cms/testimonials"
    addLabel="Add testimonial"
    deleteText="Delete this testimonial?"
    empty={{ customerName: '', location: 'Hyderabad', rating: 5, quote: '', isPublished: true }}
    nameOf={(t) => `${t.customerName} ${'★'.repeat(t.rating)}`}
    detailOf={(t) => t.quote}
    form={(record, change) => (
      <>
        <TextField label="Customer name" required minLength={2} value={record.customerName} onChange={(customerName) => change({ customerName })} />
        <TextField label="Area" value={record.location} onChange={(location) => change({ location })} placeholder="Madhapur, Hyderabad" />
        <SelectField label="Stars" value={record.rating} onChange={(rating) => change({ rating: Number(rating) })} options={[5, 4, 3, 2, 1].map((n) => [n, '★'.repeat(n)])} />
        <TextField label="What they said" rows={4} required minLength={5} value={record.quote} onChange={(quote) => change({ quote })} />
      </>
    )}
  />
);
