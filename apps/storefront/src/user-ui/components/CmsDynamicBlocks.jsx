'use client';
import React from 'react';
import { useStore } from '../context/StoreContext';

/**
 * Sections that an admin added to a page (e.g. 'home', 'shop', 'offers', 'about').
 * `flat` gives the sections without a frame around them, so the home page can sort them.
 */
export function CustomCmsSections({ pageSlug = 'home', className = '', flat = false }) {
  const { getCustomSections, navigate } = useStore();
  const customList = getCustomSections(pageSlug);
  if (!customList.length) return null;

  const Frame = flat ? React.Fragment : 'div';
  return (
    <Frame {...(flat ? {} : { className: `space-y-4 ${className}` })}>
      {customList.map((sec) => {
        const cfg = sec.config || {};
        const items = Array.isArray(cfg.items) ? cfg.items : [];
        const bg = sec.backgroundColor || '#FFF1F1';
        const textColor = cfg.textColor || '#0d263a';
        return (
          <section
            key={sec._id || sec.key}
            data-cms-key={sec.key}
            className={`max-w-7xl mx-auto w-full px-4 sm:px-8 ${flat ? 'py-4' : ''}`}
          >
            <div
              className="rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-sm space-y-4"
              style={{ backgroundColor: bg, color: textColor }}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5 max-w-3xl">
                  {cfg.badge && (
                    <span className="inline-block px-3 py-1 rounded-full bg-[#D32323] text-white text-[10px] font-extrabold uppercase tracking-wider">
                      {cfg.badge}
                    </span>
                  )}
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight">{sec.title}</h2>
                  {sec.subtitle && <p className="text-xs sm:text-sm opacity-85">{sec.subtitle}</p>}
                  {cfg.description && <p className="text-xs opacity-80 leading-relaxed">{cfg.description}</p>}
                </div>

                {cfg.imageUrl && (
                  <img
                    src={cfg.imageUrl}
                    alt={sec.title}
                    className="h-28 w-44 rounded-2xl object-cover border border-black/10 shrink-0"
                  />
                )}

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {sec.ctaLabel && (
                    <button
                      type="button"
                      onClick={() => navigate(sec.ctaUrl || '/shop')}
                      className="px-5 py-2.5 rounded-full bg-[#D32323] hover:bg-red-700 text-white text-xs font-extrabold shadow-sm inline-flex items-center gap-2 transition cursor-pointer"
                    >
                      <span>{sec.ctaLabel}</span>
                      <i className="fa-solid fa-arrow-right text-[10px]" />
                    </button>
                  )}
                  {cfg.secondaryCtaLabel && (
                    <button
                      type="button"
                      onClick={() => navigate(cfg.secondaryCtaUrl || '/shop')}
                      className="px-4 py-2.5 rounded-full bg-[#0d263a] text-white text-xs font-bold transition cursor-pointer"
                    >
                      {cfg.secondaryCtaLabel}
                    </button>
                  )}
                </div>
              </div>

              {items.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                  {items.map((it, idx) => (
                    <div key={idx} className="rounded-2xl bg-white/90 text-[#0d263a] p-4 border border-stone-200/70 space-y-1">
                      <div className="font-extrabold text-sm flex items-center gap-2">
                        {it.icon && <i className={`fa-solid ${it.icon} text-[#D32323] text-xs`} />}
                        <span>{it.title}</span>
                      </div>
                      {(it.subtitle || it.desc || it.body) && (
                        <p className="text-xs text-stone-600">{it.subtitle || it.desc || it.body}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        );
      })}
    </Frame>
  );
}
