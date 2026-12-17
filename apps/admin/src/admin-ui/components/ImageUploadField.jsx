'use client';
import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

/**
 * Reusable Image Upload / Replace / Delete Field for EVERY Admin Section
 * (Products, Categories, Grocery, Banners, CMS Sections, Blogs, Social).
 * Uploads binary file to POST /api/v1/media/upload -> returns clean /uploads/<file> URL.
 */
export default function ImageUploadField({
  label = 'Image',
  value = '',
  onChange,
  folder = 'products',
  compact = false,
  placeholder = 'Paste image URL or upload file...',
}) {
  const { uploadImageFile, notify } = useAdmin();
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef(null);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please select a valid image file (PNG, JPG, WEBP, GIF)', 'error');
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImageFile(file, folder);
      if (url && onChange) {
        onChange(url);
      }
    } finally {
      setUploading(false);
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
        <input ref={inputRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white flex items-center justify-center">
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#D32323]" />
          ) : value ? (
            <img src={value} alt={label} className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-5 w-5 text-slate-300" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-[11px] font-bold text-[#0F2B40]">{label}</div>
          <input
            type="text"
            value={value || ''}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-800 focus:border-[#D32323] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0F2B40] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#D32323] disabled:opacity-60 transition"
            title={value ? 'Replace Image' : 'Upload Image'}
          >
            {value ? <RefreshCw className="h-3 w-3" /> : <UploadCloud className="h-3 w-3" />}
            <span>{uploading ? '...' : value ? 'Replace' : 'Upload'}</span>
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange?.('')}
              className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-[#D32323] hover:bg-rose-100 transition"
              title="Delete / Remove Image"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-[#F9FAFB] p-3.5 space-y-2.5">
      <input ref={inputRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[#0F2B40]">{label}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg bg-[#D32323] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#A91818] disabled:opacity-60 transition"
          >
            {uploading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : value ? (
              <RefreshCw className="h-3 w-3" />
            ) : (
              <UploadCloud className="h-3 w-3" />
            )}
            <span>{uploading ? 'Uploading...' : value ? 'Replace Photo' : 'Upload Photo'}</span>
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange?.('')}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#D32323] hover:bg-rose-50 transition"
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white flex items-center justify-center">
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-[#D32323]" />
          ) : value ? (
            <img src={value} alt={label} className="h-full w-full object-cover" />
          ) : (
            <div className="flex flex-col items-center text-slate-400">
              <ImageIcon className="h-5 w-5" />
              <span className="text-[9.5px] font-semibold mt-0.5">No photo</span>
            </div>
          )}
        </div>

        <div className="w-full space-y-1.5">
          <input
            type="text"
            value={value || ''}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#D32323] focus:outline-none"
          />
          <p className="text-[10.5px] text-slate-500">
            Supports PNG, JPG, WEBP up to 8MB • Saved permanently to server &amp; synced live to Storefront.
          </p>
        </div>
      </div>
    </div>
  );
}
