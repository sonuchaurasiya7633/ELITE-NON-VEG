'use client';
import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Image as ImageIcon, Star, Trash2, UploadCloud } from 'lucide-react';
import { Badge, Button, IconButton, inputClass } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';

export const MAX_PHOTOS = 8;
const MAX_MB = 8;

/**
 * All photos of a product in one place. `photos[0]` is the main one.
 * `detailPhoto` is shown at the bottom of the product page; empty means the main photo.
 * `onChange` takes a function (before) => changes, because several uploads can finish one after another.
 */
export default function ProductPhotos({ photos, detailPhoto, onChange, onUploading }) {
  const { uploadImageFile, notify } = useAdmin();
  const manyInput = useRef(null);
  const detailInput = useRef(null);
  const [progress, setProgress] = useState('');
  const [isOver, setOver] = useState(false);
  const [link, setLink] = useState('');
  const room = MAX_PHOTOS - photos.length;

  const upload = async (files, onDone) => {
    const good = files.filter((file) => file.type.startsWith('image/') && file.size <= MAX_MB * 1024 * 1024);
    if (good.length < files.length) notify(`${files.length - good.length} file(s) left out. Use photos of up to ${MAX_MB} MB.`, 'error');
    if (good.length === 0) return;
    onUploading(true);
    for (const [i, file] of good.entries()) {
      setProgress(`Uploading ${i + 1} of ${good.length}...`);
      const url = await uploadImageFile(file, 'products');
      if (url) onDone(url);
    }
    setProgress('');
    onUploading(false);
  };

  const addPhoto = (url) => onChange((prev) => (prev.photos.includes(url) || prev.photos.length >= MAX_PHOTOS ? {} : { photos: [...prev.photos, url] }));
  const addFiles = (files) => {
    if (files.length > room) notify(`A product can have ${MAX_PHOTOS} photos. The first ${room} are added.`, 'error');
    upload(files.slice(0, room), addPhoto);
  };
  const move = (from, to) =>
    onChange((prev) => {
      const next = [...prev.photos];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return { photos: next };
    });
  const remove = (url) =>
    onChange((prev) => ({ photos: prev.photos.filter((p) => p !== url), ...(prev.detailPhoto === url ? { detailPhoto: '' } : {}) }));

  const pickFiles = (e, use) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.length) use(files);
  };
  const shownBelow = detailPhoto || photos[0];
  const choices = detailPhoto && !photos.includes(detailPhoto) ? [...photos, detailPhoto] : photos;

  return (
    <div className="space-y-6">
      <section>
        <h3 className="text-[13px] font-bold text-[#0F2B40]">1. Photos at the top of the product page</h3>
        <p className="mb-3 text-xs text-slate-500">Choose several photos at once. The first one is also on the product card.</p>
        <input ref={manyInput} type="file" accept="image/*" multiple hidden aria-label="Product photos" onChange={(e) => pickFiles(e, addFiles)} />
        {room > 0 && (
          <button
            type="button"
            disabled={Boolean(progress)}
            onClick={() => manyInput.current.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              if (!progress) addFiles([...e.dataTransfer.files]);
            }}
            className={`flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-[13px] transition ${
              isOver ? 'border-[#D32323] bg-rose-50' : 'border-slate-300 bg-slate-50 hover:border-slate-400'
            }`}
          >
            <UploadCloud className="h-6 w-6 text-[#D32323]" />
            <span className="font-semibold text-[#0F2B40]">{progress || 'Choose photos'}</span>
            <span className="text-xs text-slate-500">or drop them here. {room} more possible</span>
          </button>
        )}

        {photos.length > 0 && (
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {photos.map((url, i) => {
              const isBottom = url === shownBelow;
              return (
                <li key={url} className={`overflow-hidden rounded-xl border bg-white ${i === 0 ? 'border-[#D32323] ring-1 ring-[#D32323]/20' : 'border-slate-200'}`}>
                  <div className="relative aspect-square bg-slate-100">
                    <img src={url} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                    <div className="absolute left-1.5 top-1.5 flex flex-col gap-1">
                      {i === 0 && <Badge tone="red">Main photo</Badge>}
                      {isBottom && <Badge tone="green">Bottom photo</Badge>}
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-1 py-1">
                    <IconButton icon={ArrowLeft} label={`Move photo ${i + 1} left`} disabled={i === 0} onClick={() => move(i, i - 1)} />
                    <IconButton icon={ArrowRight} label={`Move photo ${i + 1} right`} disabled={i === photos.length - 1} onClick={() => move(i, i + 1)} />
                    <IconButton icon={Star} label={`Make photo ${i + 1} the main photo`} disabled={i === 0} onClick={() => move(i, 0)} />
                    <IconButton icon={Trash2} label={`Remove photo ${i + 1}`} danger onClick={() => remove(url)} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {room > 0 && (
          <details className="mt-3 text-xs text-slate-600">
            <summary className="cursor-pointer">Use the link of a photo instead</summary>
            <div className="mt-2 flex gap-2">
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." aria-label="Link of a photo" className={inputClass} />
              <Button
                onClick={() => {
                  const url = link.trim();
                  if (!/^(https?:\/\/|\/)\S+$/i.test(url)) return notify('Enter a link that starts with https://', 'error');
                  addPhoto(url);
                  setLink('');
                }}
              >
                Add
              </Button>
            </div>
          </details>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-[13px] font-bold text-[#0F2B40]">2. Bottom sub-image on the product page</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Shown beside &ldquo;Which Cut Should I Choose?&rdquo; at the bottom of the product page. Pick one of your uploaded photos or upload a separate image.
            </p>
          </div>
          {detailPhoto && photos[0] && detailPhoto !== photos[0] && (
            <Button small onClick={() => onChange(() => ({ detailPhoto: '' }))}>
              Use main photo
            </Button>
          )}
        </div>
        <input
          ref={detailInput}
          type="file"
          accept="image/*"
          hidden
          aria-label="Photo at the bottom"
          onChange={(e) => pickFiles(e, (files) => upload(files.slice(0, 1), (url) => onChange(() => ({ detailPhoto: url }))))}
        />

        {shownBelow && (
          <div className="mb-3 flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-2.5">
            <img src={shownBelow} alt="Selected bottom sub-image" className="h-16 w-20 shrink-0 rounded-lg object-cover border border-slate-200" />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <Check className="h-3.5 w-3.5" /> Selected for &ldquo;Which Cut Should I Choose?&rdquo;
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {detailPhoto ? 'Custom bottom sub-image selected for this product.' : 'Using the Main photo by default. Click any photo below to change it.'}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Photo at the bottom of the product page">
          {choices.map((url, i) => {
            const isChosen = url === shownBelow;
            return (
              <button
                key={url}
                type="button"
                role="radio"
                aria-checked={isChosen}
                aria-label={`Photo ${i + 1} at the bottom`}
                onClick={() => onChange(() => ({ detailPhoto: url }))}
                className={`relative h-20 w-24 overflow-hidden rounded-lg border-2 bg-white transition ${
                  isChosen ? 'border-emerald-600 ring-2 ring-emerald-500/20' : 'border-slate-200 opacity-75 hover:opacity-100 hover:border-slate-400'
                }`}
              >
                <img src={url} alt="" className="h-full w-full object-cover" />
                {isChosen && (
                  <span className="absolute right-1 top-1 rounded-full bg-emerald-600 p-0.5 text-white shadow-sm">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            disabled={Boolean(progress)}
            onClick={() => detailInput.current.click()}
            className="flex h-20 w-28 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 bg-white px-2 text-center text-[11px] font-semibold text-[#0F2B40] hover:border-[#D32323] hover:text-[#D32323] disabled:opacity-50 transition"
          >
            <ImageIcon className="h-4 w-4" />
            <span>Upload other</span>
          </button>
        </div>
      </section>
    </div>
  );
}
