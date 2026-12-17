'use client';
import React, { useState } from 'react';
import { Copy, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import ImageUploadField from '../../components/ImageUploadField';
import { Badge, Button, Card, Drawer, Empty, IconButton, LoadError, Loading, SearchBox, TextField, Toggle, formatDate, refreshWebsite, useLoad, useSave } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';
import LinkField from './LinkField';

export default function MediaPanel() {
  const { allowed } = useAdmin();
  return (
    <div className="space-y-4">
      <Banners />
      {allowed('media:manage') && <PhotoLibrary />}
    </div>
  );
}

// ==================== BANNERS ====================
const EMPTY = { title: '', subtitle: '', badge: '', desktopImageUrl: '', ctaPrimaryUrl: '/offers', isActive: true, startsAt: null, expiresAt: null };
const day = (date) => (date ? new Date(date).toISOString().slice(0, 10) : '');

function stateOf(banner) {
  if (!banner.isActive) return ['gray', 'Hidden'];
  if (banner.startsAt && new Date(banner.startsAt) > new Date()) return ['blue', `From ${formatDate(banner.startsAt)}`];
  if (banner.expiresAt && new Date(banner.expiresAt) < new Date()) return ['amber', 'Ended'];
  return ['green', 'Live'];
}

function Banners() {
  const { data, error, loading, reload } = useLoad('/cms/banners');
  const [editing, setEditing] = useState(null);
  const [isDirty, setDirty] = useState(false);
  const [run, busy] = useSave();
  const { notify } = useAdmin();
  const change = (patch) => {
    setEditing((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const open = (banner) => {
    setEditing(banner);
    setDirty(false);
  };
  const save = async (e) => {
    e.preventDefault();
    if (!editing.desktopImageUrl) return notify('Add a photo for the banner', 'error');
    const { _id, createdAt, updatedAt, __v, ...body } = editing;
    const res = _id ? await run('PATCH', `/cms/banners/${_id}`, body, 'Banner saved') : await run('POST', '/cms/banners', { ...body, displayOrder: (data?.length || 0) + 1 }, 'Banner added');
    if (!res) return;
    setEditing(null);
    refreshWebsite();
    reload();
  };

  return (
    <Card
      title="Campaign banners"
      hint="Photo cards on the home page, for offers and festivals"
      action={
        <Button kind="primary" icon={Plus} onClick={() => open({ ...EMPTY })}>
          Add banner
        </Button>
      }
    >
      {loading && <Loading />}
      {!loading && !data && <LoadError error={error} onRetry={reload} />}
      {data?.length === 0 && <Empty>No banners yet.</Empty>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {data?.map((banner) => {
          const [tone, text] = stateOf(banner);
          return (
            <div key={banner._id} className="overflow-hidden rounded-lg border border-slate-200">
              <button type="button" onClick={() => open({ ...banner })} className="block w-full text-left">
                <img src={banner.desktopImageUrl} alt="" className="h-28 w-full bg-slate-100 object-cover" loading="lazy" />
                <span className="line-clamp-2 block px-3 pt-2 text-[13px] font-semibold text-[#0F2B40]">{banner.title}</span>
              </button>
              <div className="flex items-center justify-between px-3 py-2">
                <Badge tone={tone}>{text}</Badge>
                <div className="flex">
                  <IconButton icon={Pencil} label={`Edit ${banner.title}`} onClick={() => open({ ...banner })} />
                  <IconButton
                    icon={Trash2}
                    label={`Delete ${banner.title}`}
                    danger
                    disabled={busy}
                    onClick={async () => {
                      if (!window.confirm(`Delete the banner "${banner.title}"?`)) return;
                      if (await run('DELETE', `/cms/banners/${banner._id}`, undefined, 'Banner deleted')) {
                        refreshWebsite();
                        reload();
                      }
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {editing && (
        <Drawer
          title={editing._id ? 'Edit banner' : 'Add banner'}
          isDirty={isDirty}
          onClose={() => setEditing(null)}
          footer={
            <>
              <Button onClick={() => setEditing(null)}>Cancel</Button>
              <Button kind="primary" type="submit" form="banner-form" busy={busy}>
                Save
              </Button>
            </>
          }
        >
          <form id="banner-form" onSubmit={save} className="space-y-4">
            <ImageUploadField compact label="Photo" folder="banners" value={editing.desktopImageUrl} onChange={(url) => change({ desktopImageUrl: url, mobileImageUrl: url })} />
            <TextField label="Heading" required value={editing.title} onChange={(title) => change({ title })} placeholder="Weekend mutton offer" />
            <TextField label="Text" rows={2} value={editing.subtitle} onChange={(subtitle) => change({ subtitle })} />
            <TextField label="Small label" value={editing.badge} onChange={(badge) => change({ badge })} placeholder="20% OFF" />
            <LinkField label="Opens" value={editing.ctaPrimaryUrl} onChange={(ctaPrimaryUrl) => change({ ctaPrimaryUrl })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField type="date" label="Show from" hint="Empty: now" value={day(editing.startsAt)} onChange={(d) => change({ startsAt: d ? `${d}T00:00:00+05:30` : null })} />
              <TextField type="date" label="Show until" hint="Empty: no end" value={day(editing.expiresAt)} onChange={(d) => change({ expiresAt: d ? `${d}T23:59:59+05:30` : null })} />
            </div>
            <Toggle label="Show on the website" checked={editing.isActive} onChange={(isActive) => change({ isActive })} />
          </form>
        </Drawer>
      )}
    </Card>
  );
}

// ==================== PHOTOS ====================
function PhotoLibrary() {
  const { data, error, loading, reload } = useLoad('/media');
  const { uploadImageFile, notify } = useAdmin();
  const [search, setSearch] = useState('');
  const [isUploading, setUploading] = useState(false);
  const [run, busy] = useSave();
  const query = search.trim().toLowerCase();
  const photos = (data?.assets || []).filter((photo) => !query || `${photo.filename} ${photo.altText}`.toLowerCase().includes(query));

  const upload = async (files) => {
    setUploading(true);
    for (const file of files) await uploadImageFile(file, 'cms');
    setUploading(false);
    reload();
  };
  return (
    <Card
      title="Photo library"
      hint="All photos you uploaded. Copy an address to use a photo again"
      action={
        <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 ${isUploading ? 'opacity-50' : ''}`}>
          <Upload className="h-4 w-4" /> {isUploading ? 'Uploading...' : 'Upload photos'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            disabled={isUploading}
            className="sr-only"
            onChange={(e) => {
              const files = [...e.target.files];
              e.target.value = '';
              if (files.length) upload(files);
            }}
          />
        </label>
      }
    >
      <div className="mb-4">
        <SearchBox value={search} onChange={setSearch} placeholder="Find a photo" />
      </div>
      {loading && <Loading />}
      {!loading && !data && <LoadError error={error} onRetry={reload} />}
      {data && photos.length === 0 && <Empty>No photos found.</Empty>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">
        {photos.map((photo) => (
          <figure key={photo._id} className="overflow-hidden rounded-lg border border-slate-200">
            <img src={photo.url} alt={photo.altText} className="h-24 w-full bg-slate-100 object-cover" loading="lazy" />
            <figcaption className="flex items-center justify-between gap-1 pl-2">
              <span className="truncate text-[11px] text-slate-500">{photo.altText || photo.filename}</span>
              <span className="flex shrink-0">
                <IconButton icon={Copy} label="Copy address" onClick={() => navigator.clipboard.writeText(photo.url).then(() => notify('Address copied'), () => notify('Could not copy', 'error'))} />
                <IconButton
                  icon={Trash2}
                  label="Delete photo"
                  danger
                  disabled={busy}
                  onClick={async () => {
                    if (!window.confirm('Delete this photo for good? If a product or page uses it, the photo is gone there too.')) return;
                    if (await run('DELETE', `/media/${photo._id}`, undefined, 'Photo deleted')) reload();
                  }}
                />
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </Card>
  );
}
