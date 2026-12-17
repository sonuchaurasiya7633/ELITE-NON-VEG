'use client';
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import ImageUploadField from '../../components/ImageUploadField';
import { Badge, Button, Empty, Field, ListEditor, LoadError, Loading, TextField, Toggle, refreshWebsite, useLoad, useSave } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';

export const scoreTone = (score) => (score >= 80 ? 'green' : score >= 55 ? 'amber' : 'red');

/** The search texts of one page. An empty field means that the website writes the text itself from live shop data. */
export default function SeoEditor({ type, id, onSaved }) {
  const { data, meta, error, loading, reload } = useLoad('/seo/items');
  const item = data?.find((entry) => entry.type === type && entry.id === String(id));

  if (loading) return <Loading />;
  if (error && !data) return <LoadError error={error} onRetry={reload} />;
  if (!item) return <Empty>This is not on the website now. Show it on the website first, then write its Google texts.</Empty>;
  return (
    <SeoForm
      key={item.id}
      item={item}
      website={meta?.website || ''}
      onSaved={() => {
        reload();
        onSaved?.();
      }}
    />
  );
}

const toForm = ({ custom, imageAlt }) => ({
  title: custom.title,
  description: custom.description,
  keyword: custom.keyword,
  answer: custom.answer,
  faqs: custom.faqs,
  image: custom.image,
  noindex: custom.noindex,
  imageAlt,
});

export function SeoForm({ item, website, onSaved }) {
  const { notify } = useAdmin();
  const [form, setForm] = useState(() => toForm(item));
  const [run, busy] = useSave();
  const [suggest, isSuggesting] = useSave();
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  // After saving, the server answers with cleaned texts and a new score.
  useEffect(() => {
    setForm(toForm(item));
  }, [item]);

  const title = form.title || item.live.title;
  const description = form.description || item.live.description;

  const askForTexts = async () => {
    const res = await suggest('POST', `/seo/items/${item.type}/${item.id}/suggest`);
    if (!res) return;
    const { source, ...texts } = res.data;
    if (source === 'ai') set(texts);
    // The automatic texts follow prices and packs by themselves, so only the search words are worth saving.
    else set({ keyword: form.keyword || texts.keyword });
    notify(source === 'ai' ? 'AI wrote a suggestion. Read it, correct it, then save.' : 'Search words are filled in. Title, description and answers are written automatically.');
  };

  const save = async (e) => {
    e.preventDefault();
    const faqs = form.faqs.filter((faq) => faq.question?.trim() || faq.answer?.trim());
    if (await run('PUT', `/seo/items/${item.type}/${item.id}`, { ...form, faqs }, 'Saved. Google sees it on its next visit')) {
      refreshWebsite();
      onSaved?.();
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone={scoreTone(item.score)}>Score {item.score} / 100</Badge>
        <Button icon={Sparkles} busy={isSuggesting} onClick={askForTexts}>
          Suggest texts
        </Button>
      </div>

      {item.todo.length > 0 ? (
        <ul className="space-y-1 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">
          {item.todo.map((check) => (
            <li key={check.id}>
              • {check.fix} <span className="opacity-60">(+{check.points})</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4" /> Nothing is missing on this page.
        </p>
      )}

      <div>
        <div className="mb-1 text-xs font-semibold text-slate-700">How it looks in Google</div>
        <div className="rounded-lg border border-slate-200 p-3">
          <div className="truncate text-xs text-slate-500">
            {website}
            {item.path}
          </div>
          <div className="truncate text-lg text-[#1a0dab]">{title}</div>
          <div className="line-clamp-2 text-[13px] text-slate-600">{description}</div>
        </div>
      </div>

      <TextField label="Search words" hint="What customers type in Google, for example: chicken curry cut online hyderabad" value={form.keyword} onChange={(keyword) => set({ keyword })} />
      <TextField label="Title in Google" hint="Leave empty to use the automatic title" max={60} value={form.title} onChange={(next) => set({ title: next })} placeholder={item.live.title} />
      <TextField
        label="Description in Google"
        hint="Leave empty to use the automatic description"
        rows={3}
        max={160}
        value={form.description}
        onChange={(next) => set({ description: next })}
        placeholder={item.live.description}
      />

      <div className="space-y-4 rounded-lg border border-slate-200 p-3">
        <div>
          <h3 className="text-[13px] font-bold text-[#0F2B40]">Answers for ChatGPT, Gemini and Google AI</h3>
          <p className="text-xs text-slate-500">Shown on the page under "Quick answers". When this is empty, the website answers with your live prices, packs and cuts.</p>
        </div>
        <TextField label="Quick answer" hint="What is it, in 40 to 60 words" rows={3} value={form.answer} onChange={(answer) => set({ answer })} placeholder={item.live.answer} />
        <Field label={`Questions (${form.faqs.length || `${item.live.faqs.length} automatic`})`}>
          <ListEditor
            items={form.faqs}
            onChange={(faqs) => set({ faqs })}
            empty={{ question: '', answer: '' }}
            addLabel="Add your own question"
            titleOf={(faq) => faq.question}
            render={(faq, change) => (
              <>
                <TextField label="Question" value={faq.question} onChange={(question) => change({ question })} />
                <TextField label="Answer" rows={3} value={faq.answer} onChange={(answer) => change({ answer })} />
              </>
            )}
          />
        </Field>
      </div>

      <details className="rounded-lg border border-slate-200">
        <summary className="cursor-pointer px-3 py-2.5 text-[13px] font-semibold">More settings</summary>
        <div className="space-y-4 border-t border-slate-200 p-3">
          <ImageUploadField compact label="Photo when shared on WhatsApp or Facebook" folder="cms" value={form.image} onChange={(image) => set({ image })} />
          {item.type !== 'page' && <TextField label="What is on the photo" hint="For Google Images and for people who cannot see" value={form.imageAlt} onChange={(imageAlt) => set({ imageAlt })} />}
          <Toggle label="Hide this page from Google" checked={form.noindex} onChange={(noindex) => set({ noindex })} />
        </div>
      </details>

      <div className="flex justify-end">
        <Button kind="primary" type="submit" busy={busy}>
          Save Google & AI texts
        </Button>
      </div>
    </form>
  );
}
