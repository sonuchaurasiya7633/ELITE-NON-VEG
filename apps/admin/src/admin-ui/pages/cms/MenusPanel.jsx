'use client';
import React, { useState } from 'react';
import { Button, Card, ListEditor, LoadError, Loading, TextField, refreshWebsite, useLoad, useSave } from '../../components/ui';
import LinkField from './LinkField';

const PLACES = {
  SITE_MOBILE: ['Phone menu', 'Opens with the three lines on a phone'],
  SITE_FOOTER_LINKS: ['Footer, first list', 'At the bottom of every page'],
  SITE_FOOTER_SERVICES: ['Footer, second list', 'At the bottom of every page'],
  SITE_FOOTER_HELP: ['Footer, third list', 'Policies and help'],
};

export default function MenusPanel() {
  const { data, error, loading, reload } = useLoad('/cms/menus');
  if (loading) return <Loading />;
  if (!data) return <LoadError error={error} onRetry={reload} />;
  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">The product menu on top of the website follows your categories. Change it under Categories.</p>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {Object.entries(PLACES).map(([location, [name, hint]]) => data[location] && <MenuCard key={location} location={location} name={name} hint={hint} menu={data[location]} />)}
      </div>
    </div>
  );
}

function MenuCard({ location, name, hint, menu }) {
  const [draft, setDraft] = useState(menu);
  const [isDirty, setDirty] = useState(false);
  const [run, busy] = useSave();
  const set = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  return (
    <Card title={name} hint={hint}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await run('PUT', `/cms/menus/${location}`, draft, 'Menu saved. It is live on the website');
          if (!res) return;
          setDirty(false);
          refreshWebsite();
        }}
      >
        {location !== 'SITE_MOBILE' && <TextField label="Heading of the list" required value={draft.title} onChange={(title) => set({ title })} />}
        <ListEditor
          items={draft.links}
          onChange={(links) => set({ links })}
          empty={{ label: '', url: '/' }}
          addLabel="Add link"
          titleOf={(link) => link.label || 'New link'}
          render={(link, change) => (
            <>
              <TextField label="Name" required value={link.label} onChange={(label) => change({ label })} />
              <LinkField label="Opens" value={link.url} onChange={(url) => change({ url })} />
            </>
          )}
        />
        <div className="flex justify-end">
          <Button kind="primary" type="submit" busy={busy} disabled={!isDirty}>
            {isDirty ? 'Save menu' : 'Saved'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
