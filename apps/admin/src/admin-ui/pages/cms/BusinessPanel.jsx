'use client';
import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { Button, Card, Empty, LoadError, Loading, TextField, Toggle, formatDate, refreshWebsite, useLoad, useSave } from '../../components/ui';
import LinkField from './LinkField';

export default function BusinessPanel() {
  const { data, error, loading, reload } = useLoad('/cms/site-info');
  if (loading) return <Loading />;
  if (!data) return <LoadError error={error} onRetry={reload} />;
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1fr_340px]">
      <BusinessForm saved={data} />
      <Subscribers />
    </div>
  );
}

function BusinessForm({ saved }) {
  const [form, setForm] = useState(saved);
  const [isDirty, setDirty] = useState(false);
  const [run, busy] = useSave();
  const field = (name, label, props) => (
    <TextField
      key={name}
      label={label}
      value={form[name]}
      onChange={(value) => {
        setForm((prev) => ({ ...prev, [name]: value }));
        setDirty(true);
      }}
      {...props}
    />
  );
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await run('PUT', '/cms/site-info', form, 'Saved. The whole website uses these details now');
        if (!res) return;
        setForm(res.data);
        setDirty(false);
        refreshWebsite();
      }}
    >
      <Card title="Line on top of the website" hint="For news like a festival offer or a holiday">
        <div className="space-y-4">
          <Toggle
            label="Show the line"
            checked={form.announcementOn}
            onChange={(announcementOn) => {
              setForm((prev) => ({ ...prev, announcementOn }));
              setDirty(true);
            }}
          />
          {form.announcementOn && (
            <div className="grid gap-4 sm:grid-cols-2">
              {field('announcementText', 'Text', { required: true, placeholder: 'Free delivery above ₹499 this weekend' })}
              <LinkField
                label="Opens"
                hint="Leave empty for text only"
                value={form.announcementUrl}
                onChange={(announcementUrl) => {
                  setForm((prev) => ({ ...prev, announcementUrl }));
                  setDirty(true);
                }}
              />
            </div>
          )}
        </div>
      </Card>
      <Card title="Contact details" hint="Used in the header, footer, contact page, WhatsApp button and Google">
        <div className="grid gap-4 sm:grid-cols-2">
          {field('name', 'Business name', { required: true })}
          {field('phone', 'Phone', { placeholder: '+91 98480 00000' })}
          {field('whatsapp', 'WhatsApp number', { placeholder: '+91 98480 00000' })}
          {field('hours', 'Opening hours')}
          {field('email', 'Email', { type: 'email' })}
          {field('ordersEmail', 'Second email, for orders', { type: 'email' })}
          {field('address', 'Address', { rows: 2, className: 'sm:col-span-2', hint: 'With the PIN code, so Google can show your shop on the map' })}
        </div>
      </Card>
      <Card title="Social media" hint="Full links, for example https://instagram.com/yourshop. Empty ones are not shown">
        <div className="grid gap-4 sm:grid-cols-2">
          {field('instagram', 'Instagram')}
          {field('facebook', 'Facebook')}
          {field('youtube', 'YouTube')}
          {field('x', 'X (Twitter)')}
        </div>
      </Card>
      <Card title="Bottom of the website">
        <div className="space-y-4">
          {field('footerAbout', 'About the shop', { rows: 3 })}
          <div className="grid gap-4 sm:grid-cols-2">
            {field('newsletterHeading', 'Heading of the newsletter')}
            {field('copyright', 'Copyright line')}
          </div>
        </div>
      </Card>
      <div className="sticky bottom-3 flex justify-end">
        <Button kind="primary" type="submit" busy={busy} disabled={!isDirty} className="shadow-lg">
          {isDirty ? 'Save business details' : 'Saved'}
        </Button>
      </div>
    </form>
  );
}

function Subscribers() {
  const { data, error, loading, reload } = useLoad('/cms/subscribers');
  const download = () => {
    const url = URL.createObjectURL(new Blob([['email,since', ...data.map((s) => `${s.email},${s.createdAt.slice(0, 10)}`)].join('\r\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'newsletter.csv';
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Card
      title={`Newsletter${data ? ` (${data.length})` : ''}`}
      hint="People who left their email on the website"
      action={
        data?.length > 0 && (
          <Button small icon={Download} onClick={download}>
            Download
          </Button>
        )
      }
    >
      {loading && <Loading />}
      {!loading && !data && <LoadError error={error} onRetry={reload} />}
      {data?.length === 0 && <Empty>Nobody yet.</Empty>}
      <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-[13px]">
        {data?.map((s) => (
          <li key={s._id} className="flex justify-between gap-2 py-2">
            <span className="truncate">{s.email}</span>
            <span className="shrink-0 text-xs text-slate-500">{formatDate(s.createdAt)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
