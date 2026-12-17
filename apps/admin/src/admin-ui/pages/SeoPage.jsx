'use client';
import React, { useState } from 'react';
import { Check, CheckCircle2, Circle, Copy, ExternalLink, PenLine, Trash2, Wand2 } from 'lucide-react';
import ImageUploadField from '../components/ImageUploadField';
import {
  Badge,
  Button,
  Card,
  Chips,
  Drawer,
  Empty,
  IconButton,
  LoadError,
  Loading,
  SearchBox,
  TabBar,
  TextField,
  Toggle,
  refreshWebsite,
  useLoad,
  useModuleTab,
  useSave,
} from '../components/ui';
import { useAdmin } from '../context/AdminContext';
import { SEO_TABS } from '../data/moduleTabs';
import { FaqList } from './cms/FaqPanel';
import { SeoForm, scoreTone } from './seo/SeoEditor';

const TYPE_LABELS = { product: 'Products', category: 'Categories', page: 'Pages', blog: 'Articles' };

export default function SeoPage() {
  const { allowed } = useAdmin();
  const tabs = SEO_TABS.filter((tab) => allowed(...tab.needs));
  const [tab, setTab] = useModuleTab('seo', tabs);
  const [filter, setFilter] = useState('all');

  return (
    <div className="space-y-4">
      <TabBar tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'overview' && (
        <Overview
          onOpen={(next) => {
            setFilter(next);
            setTab('items');
          }}
        />
      )}
      {tab === 'items' && <Items key={filter} startFilter={filter} />}
      {tab === 'answers' && <Answers />}
      {tab === 'content' && <Ideas />}
      {tab === 'settings' && <Settings />}
    </div>
  );
}

// ==================== SCORE & TO-DO ====================
function Overview({ onOpen }) {
  const { data, error, loading, reload } = useLoad('/seo/overview');
  const { allowed, notify } = useAdmin();
  const [run, busy] = useSave();
  if (loading) return <Loading />;
  if (!data) return <LoadError error={error} onRetry={reload} />;
  const missing = data.setup.filter((step) => !step.ok);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        <Card className="flex flex-col items-center justify-center text-center">
          <div className="text-5xl font-extrabold text-[#0F2B40]">{data.score}</div>
          <div className="mb-2 text-xs text-slate-500">out of 100, over {data.pages} pages</div>
          <Badge tone={scoreTone(data.score)}>{data.score >= 80 ? 'Very good' : data.score >= 55 ? 'Good start' : 'Needs work'}</Badge>
          <div className="mt-4 w-full space-y-2 text-left">
            {data.byType.map(({ type, count, score }) => (
              <button key={type} type="button" onClick={() => onOpen(type)} className="block w-full rounded-md px-1 text-left hover:bg-slate-50">
                <span className="flex justify-between text-xs">
                  <span>
                    {TYPE_LABELS[type]} ({count})
                  </span>
                  <span className="font-semibold">{count ? score : '–'}</span>
                </span>
                <span className="mt-1 block h-1.5 rounded-full bg-slate-100">
                  <span className="block h-1.5 rounded-full bg-[#0F2B40]" style={{ width: `${score}%` }} />
                </span>
              </button>
            ))}
          </div>
        </Card>

        <Card
          title="What to do next"
          hint="The most useful step is on top"
          action={
            allowed('seo:manage') && (
              <Button
                kind="primary"
                icon={Wand2}
                busy={busy}
                onClick={async () => {
                  const res = await run('POST', '/seo/fill-missing');
                  if (!res) return;
                  notify(res.data.changed ? `Filled in ${res.data.changed} pages` : 'Nothing was missing');
                  reload();
                }}
              >
                Fill in what is missing
              </Button>
            )
          }
        >
          {data.tasks.length === 0 ? (
            <p className="flex items-center gap-2 text-[13px] text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> All pages are complete.
            </p>
          ) : (
            <ol className="divide-y divide-slate-100">
              {data.tasks.map((task) => (
                <li key={task.id}>
                  <button type="button" onClick={() => onOpen(`todo:${task.id}`)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-[13px] hover:text-[#D32323]">
                    <span>{task.fix}</span>
                    <Badge tone="amber">
                      {task.pages} page{task.pages === 1 ? '' : 's'}
                    </Badge>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Setup" hint={missing.length ? `${missing.length} step${missing.length === 1 ? '' : 's'} left` : 'Everything is set up'}>
          <ul className="space-y-2.5">
            {data.setup.map((step) => (
              <li key={step.id} className="flex items-start gap-2 text-[13px]">
                {step.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />}
                <span className={step.ok ? 'text-slate-500' : 'font-medium text-[#0F2B40]'}>{step.ok ? step.text : step.fix}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Files for search engines" hint="The website makes these by itself. They always match your shop">
          <ul className="space-y-3">
            {[
              ['Sitemap', data.links.sitemap, 'List of all pages. Add it in Google Search Console'],
              ['Robots', data.links.robots, 'Tells search engines what they may read'],
              ['AI guide', data.links.llms, 'Short guide to your shop for AI assistants'],
            ].map(([name, url, hint]) => (
              <li key={name} className="flex items-center justify-between gap-3">
                <div className="min-w-0 text-[13px]">
                  <div className="font-semibold text-[#0F2B40]">{name}</div>
                  <div className="truncate text-xs text-slate-500">{hint}</div>
                </div>
                <div className="flex">
                  <IconButton
                    icon={Copy}
                    label={`Copy the ${name} address`}
                    onClick={() => navigator.clipboard.writeText(url).then(() => notify('Address copied'), () => notify('Could not copy', 'error'))}
                  />
                  <a href={url} target="_blank" rel="noreferrer" aria-label={`Open ${name}`} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

// ==================== PAGE TEXTS ====================
function Items({ startFilter }) {
  const { data, meta, error, loading, reload } = useLoad('/seo/items');
  const { allowed } = useAdmin();
  const [filter, setFilter] = useState(startFilter);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  if (loading) return <Loading />;
  if (!data) return <LoadError error={error} onRetry={reload} />;

  const isPublic = data.filter((item) => !item.live.noindex);
  const todo = filter.startsWith('todo:') ? filter.slice(5) : '';
  const query = search.trim().toLowerCase();
  const shown = data
    .filter((item) =>
      todo ? !item.live.noindex && item.todo.some((check) => check.id === todo) : filter === 'hidden' ? item.live.noindex : !item.live.noindex && (filter === 'all' || item.type === filter)
    )
    .filter((item) => !query || `${item.name} ${item.path}`.toLowerCase().includes(query))
    .sort((a, b) => a.score - b.score);
  const open = data.find((item) => item.id === openId);

  return (
    <Card title="Page texts" hint="The pages that need the most work are on top">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Find a page" />
        <Chips
          label="Kind of page"
          value={filter}
          onChange={setFilter}
          options={[
            ['all', 'All', isPublic.length],
            ...Object.entries(TYPE_LABELS).map(([id, label]) => [id, label, isPublic.filter((item) => item.type === id).length]),
            ['hidden', 'Not in Google', data.length - isPublic.length],
            ...(todo ? [[filter, 'From your to-do list', shown.length]] : []),
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <Empty>No page matches.</Empty>
      ) : (
        <ul className="divide-y divide-slate-100">
          {shown.map((item) => (
            <li key={`${item.type}-${item.id}`}>
              <button type="button" onClick={() => setOpenId(item.id)} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-slate-50">
                <span className="w-10 shrink-0 text-center">
                  <Badge tone={filter === 'hidden' ? 'gray' : scoreTone(item.score)}>{filter === 'hidden' ? '–' : item.score}</Badge>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-[#0F2B40]">{item.name}</span>
                  <span className="block truncate text-xs text-slate-500">{item.live.title}</span>
                </span>
                <span className="hidden max-w-[40%] truncate text-xs text-slate-500 md:block">{item.todo[0]?.fix || 'Complete'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <Drawer title={open.name} subtitle={open.path} onClose={() => setOpenId(null)}>
          {!/^[0-9a-f]{24}$/i.test(open.id) ? (
            <Empty>Open Website CMS › Pages once, so this page is saved. Then you can write its texts.</Empty>
          ) : allowed('seo:manage') ? (
            <SeoForm item={open} website={meta?.website || ''} onSaved={reload} />
          ) : (
            <Empty>You can see the scores, but not change texts.</Empty>
          )}
        </Drawer>
      )}
    </Card>
  );
}

// ==================== AI ANSWERS ====================
function Answers() {
  const { openModule } = useAdmin();
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1fr_320px]">
      <FaqList />
      <Card title="How AI search finds your shop">
        <ol className="list-decimal space-y-3 pl-4 text-[13px] text-slate-700">
          <li>
            <strong>Products and categories answer by themselves.</strong> Each page shows its price, packs, cuts and delivery as questions and answers. They change together with your shop.
          </li>
          <li>
            <strong>Write the general questions here.</strong> For example about halal, returns or delivery areas. They are on your FAQ page.
          </li>
          <li>
            <strong>Want your own words on one page?</strong> Open it in Page Texts and fill in "Quick answer".
          </li>
        </ol>
        <Button className="mt-4 w-full" onClick={() => openModule('seo', 'items')}>
          Open Page Texts
        </Button>
      </Card>
    </div>
  );
}

// ==================== ARTICLE IDEAS ====================
function Ideas() {
  const { data, meta, error, loading, reload } = useLoad('/seo/ideas');
  const { allowed, openModule } = useAdmin();
  const [run] = useSave();
  const [writing, setWriting] = useState('');
  const [own, setOwn] = useState('');
  if (loading) return <Loading />;
  if (!data) return <LoadError error={error} onRetry={reload} />;

  const write = async (idea) => {
    setWriting(idea.id);
    const res = await run('POST', '/seo/ideas/draft', idea, 'The draft is ready. Check it, then publish it.');
    setWriting('');
    if (!res) return;
    window.sessionStorage.setItem('elite_open_blog', res.data._id);
    openModule('cms', 'blog');
  };
  const canWrite = allowed('blogs:manage');

  return (
    <div className="space-y-4">
      <Card title="How it works">
        <ol className="grid gap-3 text-[13px] text-slate-700 sm:grid-cols-3">
          {[
            ['1. Choose an idea', 'The ideas come from your own categories'],
            ['2. Get a draft', meta?.hasAi ? 'AI writes a first version with your product facts' : 'You get the headings to fill in. With an OpenAI key, AI writes the text'],
            ['3. Check and publish', 'Nothing goes live until you publish it in Blog'],
          ].map(([title, text]) => (
            <li key={title} className="rounded-lg bg-slate-50 p-3">
              <div className="font-semibold text-[#0F2B40]">{title}</div>
              <div className="text-xs text-slate-500">{text}</div>
            </li>
          ))}
        </ol>
      </Card>
      {canWrite && (
        <Card title="Your own topic">
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              write({ id: 'own', title: own, keyword: own.toLowerCase(), category: 'Guides', headings: [], productIds: [] });
            }}
          >
            <TextField className="min-w-[240px] flex-1" label="Title of the article" required minLength={8} value={own} onChange={setOwn} placeholder="What is the difference between curry cut and biryani cut?" />
            <Button kind="dark" type="submit" icon={PenLine} busy={writing === 'own'} disabled={Boolean(writing)}>
              Make a draft
            </Button>
          </form>
        </Card>
      )}
      <Card title={`Ideas (${data.length})`}>
        {data.length === 0 ? (
          <Empty>You have written about every category. Well done!</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.map((idea) => (
              <li key={idea.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold text-[#0F2B40]">{idea.title}</div>
                  <div className="text-xs text-slate-500">
                    {idea.reason} · {idea.category}
                  </div>
                </div>
                {canWrite && (
                  <Button small icon={PenLine} busy={writing === idea.id} disabled={Boolean(writing)} onClick={() => write(idea)}>
                    Make a draft
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// ==================== SETTINGS ====================
function Settings() {
  const { data, error, loading, reload } = useLoad('/seo/settings');
  if (loading) return <Loading />;
  if (!data) return <LoadError error={error} onRetry={reload} />;
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
      <SettingsForm settings={data.settings} onSaved={reload} />
      <Redirects redirects={data.redirects} onChanged={reload} />
    </div>
  );
}

function SettingsForm({ settings, onSaved }) {
  const { openModule } = useAdmin();
  const [form, setForm] = useState(settings);
  const [run, busy] = useSave();
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  return (
    <Card title="Search settings">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await run('PUT', '/seo/settings', form, 'Search settings are saved');
          if (!res) return;
          setForm(res.data);
          refreshWebsite();
          onSaved();
        }}
      >
        <Toggle
          label="Show the website in Google"
          hint="Turn this off only while you are testing"
          checked={form.allowIndexing}
          onChange={(allowIndexing) => {
            if (allowIndexing || window.confirm('Your whole website will disappear from Google. Continue?')) set({ allowIndexing });
          }}
        />
        <Toggle label="Let AI assistants read the website" hint="ChatGPT, Gemini, Claude, Perplexity" checked={form.allowAiBots} onChange={(allowAiBots) => set({ allowAiBots })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Brand name in titles" required value={form.brand} onChange={(brand) => set({ brand })} />
          <TextField label="City" required value={form.city} onChange={(city) => set({ city })} />
        </div>
        <TextField label="About the shop in one or two lines" hint="Used for the home page and pages without their own text" rows={3} max={160} value={form.defaultDescription} onChange={(defaultDescription) => set({ defaultDescription })} />
        <ImageUploadField compact label="Photo when the website is shared" folder="branding" value={form.defaultImage} onChange={(defaultImage) => set({ defaultImage })} />
        <TextField
          label="Google Search Console code"
          hint="In Search Console choose URL prefix, then HTML tag. Paste the whole tag here, save, and press Verify there"
          value={form.googleVerification}
          onChange={(googleVerification) => set({ googleVerification })}
        />
        <TextField label="Bing Webmaster code" hint="Optional. ChatGPT search also uses Bing" value={form.bingVerification} onChange={(bingVerification) => set({ bingVerification })} />
        <p className="text-xs text-slate-500">
          Phone, address and social links are in{' '}
          <button type="button" className="font-semibold text-[#D32323] underline" onClick={() => openModule('cms', 'business')}>
            Business Details
          </button>
          .
        </p>
        <div className="flex justify-end">
          <Button kind="primary" type="submit" icon={Check} busy={busy}>
            Save settings
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Redirects({ redirects, onChanged }) {
  const [rule, setRule] = useState({ fromPath: '', toPath: '' });
  const [run, busy] = useSave();
  return (
    <Card title="Moved pages" hint="Sends visitors of an old address to the new one. When you change a web address in the CMS, this happens by itself">
      <form
        className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run('POST', '/seo/redirects', rule, 'Saved')) {
            setRule({ fromPath: '', toPath: '' });
            onChanged();
          }
        }}
      >
        <TextField label="Old address" required value={rule.fromPath} onChange={(fromPath) => setRule({ ...rule, fromPath })} placeholder="/old-page" />
        <TextField label="New address" required value={rule.toPath} onChange={(toPath) => setRule({ ...rule, toPath })} placeholder="/shop/chicken" />
        <Button type="submit" kind="dark" busy={busy}>
          Add
        </Button>
      </form>
      {redirects.length === 0 ? (
        <Empty>No moved pages.</Empty>
      ) : (
        <ul className="divide-y divide-slate-100 text-[13px]">
          {redirects.map((r) => (
            <li key={r._id} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0 truncate">
                {r.fromPath} <span className="text-slate-400">→</span> <strong>{r.toPath}</strong>
              </span>
              <IconButton
                icon={Trash2}
                label={`Delete the redirect from ${r.fromPath}`}
                danger
                disabled={busy}
                onClick={async () => {
                  if (window.confirm(`Delete the redirect from ${r.fromPath}?`) && (await run('DELETE', `/seo/redirects/${r._id}`, undefined, 'Deleted'))) onChanged();
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
