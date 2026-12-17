'use client';
import React, { useEffect, useState } from 'react';
import { ExternalLink, Lightbulb, Pencil, Plus, Trash2 } from 'lucide-react';
import ImageUploadField from '../../components/ImageUploadField';
import { Badge, Button, Card, Drawer, Empty, Field, IconButton, ListEditor, LoadError, Loading, SelectField, TextField, WEBSITE_URL, formatDate, refreshWebsite, useLoad, useSave } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';

const STATUS = {
  DRAFT: ['gray', 'Draft'],
  PENDING_APPROVAL: ['amber', 'Check and publish'],
  SCHEDULED: ['blue', 'Scheduled'],
  PUBLISHED: ['green', 'Live'],
  ARCHIVED: ['gray', 'Hidden'],
};
const EMPTY = { title: '', slug: '', summary: '', content: '', category: 'Guides', featuredImage: '', imageAlt: '', relatedProductIds: [], faqs: [], seo: {}, status: 'DRAFT', scheduledAt: '' };
const countWords = (text) => String(text || '').split(/\s+/).filter(Boolean).length;

/** "2026-12-24T18:30" in the time zone of this computer, as a date-time input needs it. */
const toLocalInput = (date) => {
  if (!date) return '';
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function BlogPanel() {
  const { data, error, loading, reload } = useLoad('/blogs?includeAll=true');
  const { openModule, allowed } = useAdmin();
  const [editing, setEditing] = useState(null);
  const [run, busy] = useSave();

  // A draft that was just made under SEO > Article Ideas opens by itself.
  useEffect(() => {
    const id = window.sessionStorage.getItem('elite_open_blog');
    const post = id && data?.find((p) => p._id === id);
    if (!post) return;
    window.sessionStorage.removeItem('elite_open_blog');
    setEditing(post);
  }, [data]);

  const remove = async (post) => {
    if (!window.confirm(`Delete "${post.title}" for good?`)) return;
    if (await run('DELETE', `/blogs/${post._id}`, undefined, 'Article deleted')) {
      refreshWebsite();
      reload();
    }
  };

  return (
    <Card
      title={`Articles${data ? ` (${data.length})` : ''}`}
      hint="Good articles bring visitors from Google and AI search"
      action={
        <div className="flex flex-wrap gap-2">
          {allowed('seo:view', 'seo:manage') && (
            <Button icon={Lightbulb} onClick={() => openModule('seo', 'content')}>
              Get ideas
            </Button>
          )}
          <Button kind="primary" icon={Plus} onClick={() => setEditing({ ...EMPTY })}>
            Write article
          </Button>
        </div>
      }
    >
      {loading && <Loading />}
      {!loading && !data && <LoadError error={error} onRetry={reload} />}
      {data?.length === 0 && <Empty>No articles yet. Start with "Get ideas".</Empty>}
      <ul className="divide-y divide-slate-100">
        {data?.map((post) => {
          const [tone, text] = STATUS[post.status] || STATUS.DRAFT;
          return (
            <li key={post._id} className="flex items-center gap-3 py-2.5">
              {post.featuredImage ? <img src={post.featuredImage} alt="" className="h-12 w-16 shrink-0 rounded-md object-cover" loading="lazy" /> : <span className="h-12 w-16 shrink-0 rounded-md bg-slate-100" />}
              <button type="button" onClick={() => setEditing(post)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[13px] font-semibold text-[#0F2B40]">{post.title}</span>
                <span className="block truncate text-xs text-slate-500">
                  {countWords(post.content)} words · {formatDate(post.publishedAt || post.createdAt)}
                </span>
              </button>
              <Badge tone={tone}>{text}</Badge>
              <div className="flex">
                {post.status === 'PUBLISHED' && (
                  <a href={`${WEBSITE_URL}/blog/${post.slug}`} target="_blank" rel="noreferrer" aria-label={`Open ${post.title}`} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                <IconButton icon={Pencil} label={`Edit ${post.title}`} onClick={() => setEditing(post)} />
                <IconButton icon={Trash2} label={`Delete ${post.title}`} danger disabled={busy} onClick={() => remove(post)} />
              </div>
            </li>
          );
        })}
      </ul>
      {editing && (
        <ArticleEditor
          post={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refreshWebsite();
            reload();
          }}
        />
      )}
    </Card>
  );
}

function ArticleEditor({ post, onClose, onSaved }) {
  const { products } = useAdmin();
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(Object.keys(EMPTY).map((key) => [key, post[key] ?? EMPTY[key]])),
    scheduledAt: toLocalInput(post.scheduledAt),
  }));
  const [isDirty, setDirty] = useState(false);
  const [run, busy] = useSave();
  const set = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const setSeo = (patch) => set({ seo: { ...form.seo, ...patch } });
  const words = countWords(form.content);

  const save = async (status) => {
    const body = {
      ...form,
      status,
      slug: form.slug || undefined,
      scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
      faqs: form.faqs.filter((faq) => faq.question?.trim() && faq.answer?.trim()),
    };
    const text = { PUBLISHED: 'The article is live', SCHEDULED: 'The article is scheduled', DRAFT: 'Draft saved. Customers cannot see it' }[status];
    // New articles are created first; a date to publish is only checked on an existing one.
    const saved = post._id ? post : (await run('POST', '/blogs', { ...body, status: 'DRAFT' }))?.data;
    if (saved && (await run('PATCH', `/blogs/${saved._id}`, body, text))) onSaved();
  };

  return (
    <Drawer
      wide
      title={post._id ? 'Edit article' : 'Write article'}
      subtitle={post.slug ? `/blog/${post.slug}` : undefined}
      isDirty={isDirty}
      onClose={onClose}
      footer={
        <>
          <Button onClick={() => save('DRAFT')} busy={busy}>
            {post.status === 'PUBLISHED' ? 'Hide and save as draft' : 'Save draft'}
          </Button>
          {form.scheduledAt && new Date(form.scheduledAt) > new Date() ? (
            <Button kind="primary" onClick={() => save('SCHEDULED')} busy={busy}>
              Schedule
            </Button>
          ) : (
            <Button kind="primary" onClick={() => save('PUBLISHED')} busy={busy}>
              {post.status === 'PUBLISHED' ? 'Save changes' : 'Publish now'}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {post.isAiGenerated && post.status === 'PENDING_APPROVAL' && (
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-950">AI wrote this draft. Read it and check every fact before you publish it.</p>
        )}
        <TextField label="Title" value={form.title} onChange={(title) => set({ title })} placeholder="How to store fresh chicken at home" />
        <TextField label="Short answer" hint="Answer the title in 2 or 3 sentences. Google and AI assistants show this part" rows={3} value={form.summary} onChange={(summary) => set({ summary })} />
        <TextField
          label={`Article (${words} words)`}
          hint="Start a line with ## for a heading and with - for a list. Use **two stars** for bold. Leave an empty line between paragraphs"
          rows={16}
          value={form.content}
          onChange={(content) => set({ content })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <ImageUploadField compact label="Photo" folder="blogs" value={form.featuredImage} onChange={(featuredImage) => set({ featuredImage })} />
          <TextField label="What is on the photo" value={form.imageAlt} onChange={(imageAlt) => set({ imageAlt })} />
        </div>
        <Field label="Products under the article" hint="Readers can order them with one click">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {form.relatedProductIds.map((id) => (
              <button key={id} type="button" onClick={() => set({ relatedProductIds: form.relatedProductIds.filter((p) => p !== id) })} className="rounded-full bg-slate-100 px-3 py-1 text-xs hover:bg-rose-100" title="Remove">
                {products.find((p) => p._id === id)?.name || 'Deleted product'} ✕
              </button>
            ))}
          </div>
          <SelectField
            label="Add a product"
            value=""
            onChange={(id) => id && set({ relatedProductIds: [...form.relatedProductIds, id] })}
            options={[['', 'Choose...'], ...products.filter((p) => p._id && !form.relatedProductIds.includes(p._id)).map((p) => [p._id, p.name])]}
          />
        </Field>
        <Field label="Questions under the article">
          <ListEditor
            items={form.faqs}
            onChange={(faqs) => set({ faqs })}
            empty={{ question: '', answer: '' }}
            addLabel="Add question"
            titleOf={(faq) => faq.question}
            render={(faq, change) => (
              <>
                <TextField label="Question" value={faq.question} onChange={(question) => change({ question })} />
                <TextField label="Answer" rows={3} value={faq.answer} onChange={(answer) => change({ answer })} />
              </>
            )}
          />
        </Field>
        <details className="rounded-lg border border-slate-200">
          <summary className="cursor-pointer px-3 py-2.5 text-[13px] font-semibold">Google texts and publishing date</summary>
          <div className="space-y-4 border-t border-slate-200 p-3">
            <TextField label="Search words" value={form.seo?.primaryKeyword} onChange={(primaryKeyword) => setSeo({ primaryKeyword })} placeholder="how to store chicken" />
            <TextField label="Title in Google" hint="Leave empty to use the title of the article" max={60} value={form.seo?.title} onChange={(title) => setSeo({ title })} />
            <TextField label="Description in Google" hint="Leave empty to use the short answer" rows={2} max={160} value={form.seo?.description} onChange={(description) => setSeo({ description })} />
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField label="Topic" value={form.category} onChange={(category) => set({ category })} />
              <TextField label="Web address" hint="Old links keep working" value={form.slug} onChange={(slug) => set({ slug })} placeholder="Automatic" />
              <TextField type="datetime-local" label="Publish on" hint="Empty: right away" value={form.scheduledAt} onChange={(scheduledAt) => set({ scheduledAt })} />
            </div>
          </div>
        </details>
      </div>
    </Drawer>
  );
}
