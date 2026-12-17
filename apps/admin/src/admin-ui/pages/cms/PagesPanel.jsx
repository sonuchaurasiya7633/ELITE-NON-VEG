'use client';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Monitor, Pencil, Plus, Search, Settings, Smartphone, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Drawer, Empty, IconButton, LoadError, Loading, SelectField, TextField, Toggle, WEBSITE_URL, refreshWebsite, useLoad, useSave } from '../../components/ui';
import { apiRequest, useAdmin } from '../../context/AdminContext';
import SeoEditor from '../seo/SeoEditor';
import SectionEditor from './SectionEditor';
import { formFor, toBlocks } from './sectionForms';

/** Pages of the website: their sections, order and live preview. */
export default function PagesPanel() {
  const { notify, allowed } = useAdmin();
  const pages = useLoad('/cms/pages');
  const sections = useLoad('/cms/sections');
  const [slug, setSlug] = useState('home');
  const [editing, setEditing] = useState(null); // A section
  const [panel, setPanel] = useState(''); // 'seo' | 'settings' | 'new-page' | 'new-section'
  const [run, busy] = useSave();

  // Databases from before this CMS miss some built-in pages and sections. They are added once.
  const isSynced = useRef(false);
  const isLoaded = Boolean(pages.data && sections.data);
  const isIncomplete = isLoaded && (sections.meta?.missing > 0 || pages.data.length < 24);
  useEffect(() => {
    if (!isIncomplete || isSynced.current) return;
    isSynced.current = true;
    apiRequest('/cms/sync-defaults', { method: 'POST', body: '{}' })
      .then(() => Promise.all([pages.reload(), sections.reload()]))
      .catch((err) => notify(err.message, 'error'));
  }, [isIncomplete, pages, sections, notify]);

  if (pages.loading || sections.loading) return <Loading />;
  if (!isLoaded) return <LoadError error={pages.error || sections.error} onRetry={() => [pages.reload(), sections.reload()]} />;

  const page = pages.data.find((p) => p.slug === slug) || pages.data[0];
  if (!page) return <Loading />;
  const own = sections.data.filter((s) => s.pageSlug === page.slug).sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  const blocks = toBlocks(own, { isHome: page.slug === 'home', hasOwnOrder: page.metadata?.customOrder });
  const builtIn = pages.data.filter((p) => p.isBuiltIn);
  const added = pages.data.filter((p) => !p.isBuiltIn);

  const replace = (section) => {
    sections.setData((list) => list.map((s) => (s._id === section._id ? section : s)));
    refreshWebsite();
  };
  const move = async (from, to) => {
    const next = [...blocks];
    next.splice(to, 0, next.splice(from, 1)[0]);
    const orderedIds = next.flat().map((s) => s._id);
    if (await run('POST', '/cms/sections/reorder', { orderedIds, pageSlug: page.slug })) {
      refreshWebsite();
      await Promise.all([pages.reload(), sections.reload()]);
    }
  };
  const toggle = async (section) => {
    const res = await run('PUT', `/cms/sections/${section._id}`, { isVisible: section.isVisible === false });
    if (res) replace(res.data);
  };
  const removeSection = async (section) => {
    if (!window.confirm(`Delete "${section.title}"?`)) return;
    if (await run('DELETE', `/cms/sections/${section._id}`, undefined, 'Section deleted')) {
      sections.setData((list) => list.filter((s) => s._id !== section._id));
      refreshWebsite();
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Card>
          <div className="flex items-end gap-2">
            <SelectPage value={page.slug} onChange={setSlug} builtIn={builtIn} added={added} />
            <Button icon={Plus} onClick={() => setPanel('new-page')}>
              New page
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!page.isBuiltIn && (
              <>
                <Badge tone={page.isPublished ? 'green' : 'amber'}>{page.isPublished ? 'Live' : 'Hidden'}</Badge>
                <Button small icon={Settings} onClick={() => setPanel('settings')}>
                  Page text & address
                </Button>
              </>
            )}
            {allowed('seo:manage') && page.slug !== 'product' && (
              <Button small icon={Search} onClick={() => setPanel('seo')}>
                Google & AI texts
              </Button>
            )}
            <a href={`${WEBSITE_URL}${page.routePath}`} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#D32323]">
              Open page <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </Card>

        <Card
          title="Sections"
          hint="Click a section to change it. Use the eye to show or hide it"
          action={
            <Button small icon={Plus} onClick={() => setPanel('new-section')}>
              Add section
            </Button>
          }
        >
          {blocks.length === 0 && <Empty>This page has no sections yet.</Empty>}
          <div className="space-y-2">
            {blocks.map((block, i) => (
              <div key={block[0]._id} className="flex rounded-lg border border-slate-200">
                <div className="min-w-0 flex-1 divide-y divide-slate-100">
                  {block.map((section) => (
                    <div key={section._id} className={`flex items-center gap-1 py-1.5 pl-3 ${section.isVisible === false ? 'opacity-50' : ''}`}>
                      <button type="button" onClick={() => setEditing(section)} className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-[13px] font-semibold text-[#0F2B40]">{formFor(section).name || section.title}</span>
                        <span className="block truncate text-[11px] text-slate-500">{section.isCustom ? 'Added by you' : section.title}</span>
                      </button>
                      <IconButton
                        icon={section.isVisible === false ? EyeOff : Eye}
                        label={section.isVisible === false ? `Show: ${section.title}` : `Hide: ${section.title}`}
                        disabled={busy}
                        onClick={() => toggle(section)}
                      />
                      <IconButton icon={Pencil} label={`Edit: ${section.title}`} onClick={() => setEditing(section)} />
                      {section.isCustom && <IconButton icon={Trash2} label={`Delete: ${section.title}`} danger disabled={busy} onClick={() => removeSection(section)} />}
                    </div>
                  ))}
                </div>
                {blocks.length > 1 && (
                  <div className="flex flex-col justify-center border-l border-slate-100">
                    <IconButton icon={ArrowUp} label={`Move ${block[0].title} up`} disabled={i === 0 || busy} onClick={() => move(i, i - 1)} />
                    <IconButton icon={ArrowDown} label={`Move ${block[0].title} down`} disabled={i === blocks.length - 1 || busy} onClick={() => move(i, i + 1)} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Preview path={page.routePath} />

      {editing && (
        <SectionEditor
          key={editing._id}
          section={editing}
          onClose={() => setEditing(null)}
          onSaved={(section) => {
            replace(section);
            setEditing(null);
          }}
        />
      )}
      {panel === 'seo' && (
        <Drawer title={`Google & AI: ${page.title}`} onClose={() => setPanel('')}>
          <SeoEditor type="page" id={page._id} />
        </Drawer>
      )}
      {(panel === 'settings' || panel === 'new-page') && (
        <PageForm
          page={panel === 'settings' ? page : null}
          onClose={() => setPanel('')}
          onSaved={async (next) => {
            setPanel('');
            refreshWebsite();
            await Promise.all([pages.reload(), sections.reload()]);
            setSlug(next || 'home');
          }}
        />
      )}
      {panel === 'new-section' && (
        <NewSection
          onClose={() => setPanel('')}
          onCreate={async (title) => {
            const res = await run('POST', '/cms/sections', {
              pageSlug: page.slug,
              sectionType: 'CUSTOM',
              title,
              // A hidden section, so customers do not see it half finished
              isVisible: false,
              displayOrder: Math.max(0, ...own.map((s) => s.displayOrder || 0)) + 1,
              backgroundColor: '#FFF1F1',
              config: { textColor: '#0D263A', items: [] },
            });
            if (!res) return;
            sections.setData((list) => [...list, res.data]);
            setPanel('');
            setEditing({ ...res.data, isVisible: true });
          }}
          busy={busy}
        />
      )}
    </div>
  );
}

function SelectPage({ value, onChange, builtIn, added }) {
  return (
    <label className="min-w-0 flex-1 text-xs font-semibold text-slate-700">
      Page
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[13px] font-semibold text-[#0F2B40]">
        {added.length > 0 && (
          <optgroup label="Added by you">
            {added.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.title}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="Website">
          {builtIn.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.title}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}

function Preview({ path }) {
  const frame = useRef(null);
  const [isPhone, setPhone] = useState(true);
  useEffect(() => {
    const onSaved = () => frame.current?.contentWindow?.postMessage({ type: 'ELITE_CMS_REFRESH' }, WEBSITE_URL);
    window.addEventListener('elite:cms-saved', onSaved);
    return () => window.removeEventListener('elite:cms-saved', onSaved);
  }, []);
  // The product page is a design for all products, so there is no single page to show.
  if (path === '/product') return <Empty>This design is used for every product. Open a product on the website to see it.</Empty>;
  return (
    <Card
      title="Live preview"
      hint="This is your real website"
      className="xl:sticky xl:top-4"
      action={
        <div className="flex gap-1">
          <IconButton icon={Smartphone} label="Phone size" aria-pressed={isPhone} className={isPhone ? 'bg-slate-200' : ''} onClick={() => setPhone(true)} />
          <IconButton icon={Monitor} label="Computer size" aria-pressed={!isPhone} className={isPhone ? '' : 'bg-slate-200'} onClick={() => setPhone(false)} />
        </div>
      }
    >
      <div className="flex justify-center rounded-lg bg-slate-100 p-2">
        <iframe ref={frame} key={path} title="Website preview" src={`${WEBSITE_URL}${path}`} className="h-[70vh] max-w-full rounded-md border border-slate-300 bg-white" style={{ width: isPhone ? 390 : '100%' }} />
      </div>
    </Card>
  );
}

function NewSection({ onClose, onCreate, busy }) {
  const [title, setTitle] = useState('');
  return (
    <Drawer title="Add a section" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) onCreate(title.trim());
        }}
      >
        <TextField label="Heading" autoFocus required value={title} onChange={setTitle} placeholder="Diwali special packs" />
        <p className="text-xs text-slate-500">Next you add the text, photo, button and cards. Customers see it after you press Save there.</p>
        <Button kind="primary" type="submit" busy={busy}>
          Continue
        </Button>
      </form>
    </Drawer>
  );
}

/** Adds a page (no `page`) or changes one that an admin added. */
function PageForm({ page, onClose, onSaved }) {
  const [form, setForm] = useState({ title: page?.title || '', routePath: page?.routePath || '', content: page?.content || '', isPublished: page?.isPublished !== false });
  const [isDirty, setDirty] = useState(false);
  const [run, busy] = useSave();
  const set = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const address = form.routePath || `/${form.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

  const save = async (e) => {
    e.preventDefault();
    const body = { ...form, routePath: address.startsWith('/') ? address : `/${address}` };
    const res = page ? await run('PUT', `/cms/pages/${page._id}`, body, 'Page saved') : await run('POST', '/cms/pages', body, 'The page is added');
    if (res) onSaved(res.data.slug);
  };
  const remove = async () => {
    if (!window.confirm(`Delete the page "${page.title}" and its sections?`)) return;
    if (await run('DELETE', `/cms/pages/${page._id}`, undefined, 'Page deleted')) onSaved();
  };

  return (
    <Drawer
      title={page ? page.title : 'New page'}
      isDirty={isDirty}
      onClose={onClose}
      footer={
        <>
          {page && (
            <Button kind="danger" icon={Trash2} onClick={remove} disabled={busy} className="mr-auto">
              Delete page
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" type="submit" form="page-form" busy={busy}>
            Save
          </Button>
        </>
      }
    >
      <form id="page-form" onSubmit={save} className="space-y-4">
        <TextField label="Page name" required value={form.title} onChange={(title) => set({ title })} placeholder="Diwali Offers" />
        <TextField label="Web address" hint={`Your page: ${WEBSITE_URL}${address}`} value={form.routePath} onChange={(routePath) => set({ routePath })} placeholder={address} />
        <TextField label="Text" hint="Start a line with ## for a heading and with - for a list" rows={12} value={form.content} onChange={(content) => set({ content })} />
        <Toggle label="Show this page on the website" checked={form.isPublished} onChange={(isPublished) => set({ isPublished })} />
        <p className="text-xs text-slate-500">To let customers find the page, add it to a menu under Menus.</p>
      </form>
    </Drawer>
  );
}
