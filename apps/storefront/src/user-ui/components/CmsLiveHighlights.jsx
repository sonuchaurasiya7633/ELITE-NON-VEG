'use client';
import React from 'react';
import { useStore } from '../context/StoreContext';

/**
 * Live CMS Banner & Highlights Sync:
 * Reads directly from StoreContext's live MongoDB CMS bootstrap so Admin edits reflect immediately.
 */
export default function CmsLiveHighlights() {
  const { navigate, cms, getCmsSection } = useStore();
  const banners = Array.isArray(cms?.banners) ? cms.banners.slice(0, 6) : [];
  const highlightsSec = getCmsSection('cms_highlights', {
    badge: 'Live Featured Campaigns',
    title: "Today's Highlights",
    ctaLabel: 'View All Offers ›',
    ctaUrl: '/offers',
  });

  if (banners.length === 0 || highlightsSec.isVisible === false) return null;

  return (
    <section
      data-cms-key="cms_highlights"
      className="py-8 sm:py-11 px-4 sm:px-8 bg-white border-y border-stone-100"
    >
      <div className="max-w-[1240px] mx-auto space-y-6">
        {highlightsSec.isVisible !== false && banners.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#D32323]">
                  {highlightsSec.badge}
                </span>
                <h2 className="text-lg sm:text-xl font-black text-[#0d263a]">{highlightsSec.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate(highlightsSec.ctaUrl || '/offers')}
                className="text-xs font-extrabold text-[#D32323] hover:underline"
              >
                {highlightsSec.ctaLabel || 'View All Offers ›'}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {banners.map((b) => (
                <button
                  key={b._id || b.title}
                  type="button"
                  onClick={() => navigate(b.ctaPrimaryUrl?.startsWith('/products') ? '/shop' : b.ctaPrimaryUrl || '/shop')}
                  className="group relative overflow-hidden rounded-2xl bg-[#0d263a] text-white text-left min-h-[175px] p-5 flex flex-col justify-end shadow-md hover:shadow-xl transition"
                >
                  {b.desktopImageUrl && (
                    <img
                      src={b.desktopImageUrl}
                      alt={b.title}
                      className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-500"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0d263a]/85 via-[#0d263a]/40 to-transparent" />
                  <div className="relative z-10 space-y-1">
                    {b.badge && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#D32323] text-white text-[10px] font-extrabold uppercase">
                        {b.badge}
                      </span>
                    )}
                    <div className="font-black text-base leading-snug">{b.title}</div>
                    {b.subtitle && <p className="text-xs text-stone-200 line-clamp-2">{b.subtitle}</p>}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
