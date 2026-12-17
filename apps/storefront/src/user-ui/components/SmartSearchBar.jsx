'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { isSeafoodCategory } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';
import {
  TRENDING_SEARCHES,
  clearRecentSearches,
  getHighlightParts,
  getRecentSearches,
  saveRecentSearch,
  smartSearchProducts,
} from '../utils/smartSearch';

export default function SmartSearchBar({ compact = false }) {
  const { catalog, navigate, addToCart, openProductConfigurator, setActiveModal, trackEvent } = useStore();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [recent, setRecent] = useState([]);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setRecent(getRecentSearches());
  }, []);

  useEffect(() => {
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setActiveIdx(-1);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const matches = useMemo(() => {
    if (!query.trim()) return [];
    return smartSearchProducts(catalog || [], query);
  }, [catalog, query]);

  const topMatches = matches.slice(0, 6);
  const fallbackPicks = useMemo(() => (catalog || []).slice(0, 4), [catalog]);

  const submitSearch = (term) => {
    const clean = String(term ?? query).trim();
    if (clean) {
      setRecent(saveRecentSearch(clean));
      trackEvent?.('search', { query: clean });
      navigate(`/shop?q=${encodeURIComponent(clean)}`);
    } else {
      navigate('/shop');
    }
    setOpen(false);
    setActiveIdx(-1);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (e.key === 'Escape') {
      setOpen(false);
      setActiveIdx(-1);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, topMatches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, -1));
    } else if (e.key === 'Enter' && activeIdx >= 0 && topMatches[activeIdx]) {
      e.preventDefault();
      const picked = topMatches[activeIdx].item;
      setOpen(false);
      setActiveIdx(-1);
      navigate(`/product/${picked.id}`);
    }
  };

  return (
    <div ref={wrapRef} className="relative w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitSearch(query);
        }}
        className={`flex items-center w-full bg-[#F4F5F7] hover:bg-[#EFEFF2] focus-within:bg-white border border-stone-200/90 focus-within:border-[#D32323] focus-within:ring-4 focus-within:ring-[#D32323]/10 rounded-full transition-all ${
          compact ? 'h-10 px-3' : 'h-11 px-4'
        }`}
      >
        <i className="fa-solid fa-magnifying-glass text-stone-400 text-xs mr-2.5 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIdx(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            compact
              ? 'Search chicken, mutton, vanjaram, prawns...'
              : 'Search chicken, mutton, vanjaram, prawns, biryani cut...'
          }
          aria-label="Search fresh meat, fish, prawns and pickles"
          autoComplete="off"
          className="w-full text-[13px] font-medium outline-none bg-transparent text-[#0d263a] placeholder:text-stone-400 min-w-0"
        />

        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveIdx(-1);
              inputRef.current?.focus();
            }}
            className="w-6 h-6 rounded-full text-stone-400 hover:text-[#0d263a] hover:bg-stone-200/70 inline-flex items-center justify-center mr-1 shrink-0"
            aria-label="Clear search"
          >
            <i className="fa-solid fa-xmark text-[11px]" />
          </button>
        )}

        <div className="flex items-center gap-1 pl-1.5 border-l border-stone-200 shrink-0">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setActiveModal('voiceSearch');
            }}
            className="w-7 h-7 rounded-full text-stone-500 hover:text-[#D32323] hover:bg-[#FFF1F1] inline-flex items-center justify-center transition-colors"
            aria-label="Voice search"
            title="Voice Search"
          >
            <i className="fa-solid fa-microphone text-xs" />
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setActiveModal('visualSearch');
            }}
            className="w-7 h-7 rounded-full text-stone-500 hover:text-[#D32323] hover:bg-[#FFF1F1] inline-flex items-center justify-center transition-colors"
            aria-label="Visual dish search"
            title="Search by Dish Photo"
          >
            <i className="fa-solid fa-camera text-xs" />
          </button>
        </div>
      </form>

      {/* Instant Predictive Search Dropdown */}
      {open && (
        <div
          className="absolute left-0 right-0 top-full mt-2 z-[1250] bg-white rounded-2xl shadow-[0_18px_48px_rgba(20,21,24,0.18)] border border-stone-200/90 overflow-hidden"
          role="listbox"
          aria-label="Instant search suggestions"
        >
          {!query.trim() ? (
            <div className="p-4 space-y-4">
              {recent.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-stone-400">
                      Recent Searches
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        clearRecentSearches();
                        setRecent([]);
                      }}
                      className="text-[10.5px] font-bold text-[#D32323] hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          setQuery(term);
                          submitSearch(term);
                        }}
                        className="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-[#FFF1F1] text-xs font-semibold text-stone-700 hover:text-[#D32323] inline-flex items-center gap-1.5 transition"
                      >
                        <i className="fa-solid fa-clock-rotate-left text-[10px] text-stone-400" />
                        <span>{term}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-stone-400 mb-2">
                  Trending in Hyderabad
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TRENDING_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setQuery(term);
                        submitSearch(term);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#FFF1F1]/70 hover:bg-[#D32323] border border-[#D32323]/15 text-xs font-bold text-[#D32323] hover:text-white inline-flex items-center gap-1.5 transition"
                    >
                      <i className="fa-solid fa-fire text-[10px]" />
                      <span>{term}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-stone-100 text-[11px] text-stone-500 flex items-center gap-2">
                <i className="fa-solid fa-wand-magic-sparkles text-[#D32323]" />
                <span>Smart search understands typos &amp; regional names like Vanjaram, Surmai, Jhinga, Kodi, Gosht, Achaar.</span>
              </div>
            </div>
          ) : topMatches.length === 0 ? (
            <div className="p-4 space-y-3">
              <div className="text-center py-2">
                <div className="text-xs font-extrabold text-[#0d263a]">No exact match for &ldquo;{query.trim()}&rdquo;</div>
                <p className="text-[11px] text-stone-500 mt-0.5">Try Chicken, Mutton, Vanjaram, Prawns, or explore popular picks:</p>
              </div>
              <div className="divide-y divide-stone-100 border-t border-stone-100">
                {fallbackPicks.map((item) => (
                  <div key={item.id} className="py-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(`/product/${item.id}`);
                      }}
                      className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                    >
                      <img src={item.img} alt={item.name} className="w-10 h-10 rounded-xl object-cover bg-stone-100 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0d263a] truncate">{item.name}</div>
                        <div className="text-[11px] text-stone-500">₹{item.price} · {item.unit || '500g'}</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#D32323] text-white text-[11px] font-extrabold shrink-0"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <div className="px-4 py-2 bg-stone-50 border-b border-stone-100 flex items-center justify-between text-[11px]">
                <span className="font-extrabold text-stone-500 uppercase tracking-wider">
                  {matches.length} Smart {matches.length === 1 ? 'Match' : 'Matches'}
                </span>
                {topMatches[0]?.matchType !== 'exact' && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                    <i className="fa-solid fa-sparkles mr-1" />
                    {topMatches[0].matchType === 'synonym' ? 'Synonym Matched' : 'Typo Auto-Corrected'}
                  </span>
                )}
              </div>

              <div className="max-h-[340px] overflow-y-auto divide-y divide-stone-100">
                {topMatches.map(({ item }, idx) => {
                  const highlighted = activeIdx === idx;
                  const parts = getHighlightParts(item.name, query);
                  return (
                    <div
                      key={item.id}
                      onMouseEnter={() => setActiveIdx(idx)}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-colors ${
                        highlighted ? 'bg-[#FFF1F1]/75' : 'hover:bg-stone-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setRecent(saveRecentSearch(query));
                          setOpen(false);
                          navigate(`/product/${item.id}`);
                        }}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <img
                          src={item.img}
                          alt={item.name}
                          className="w-11 h-11 rounded-xl object-cover border border-stone-200 bg-stone-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-[13px] font-bold text-[#0d263a] truncate">
                            {parts.map((pt, i) =>
                              pt.hit ? (
                                <mark key={i} className="bg-rose-100 text-[#D32323] rounded px-0.5 font-extrabold">
                                  {pt.text}
                                </mark>
                              ) : (
                                <span key={i}>{pt.text}</span>
                              )
                            )}
                          </div>
                          <div className="text-[11px] text-stone-500 flex items-center gap-1.5 mt-0.5">
                            <span className="capitalize">{item.category}</span>
                            <span>·</span>
                            <span>{item.unit || '500g'}</span>
                            {isSeafoodCategory(item.category) && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-bold text-[9.5px]">
                                Pre-Book
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs sm:text-sm font-black text-[#0d263a] mr-1">₹{item.price}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            openProductConfigurator(item);
                          }}
                          className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-[11px] font-bold text-stone-800"
                        >
                          Cuts
                        </button>
                        <button
                          type="button"
                          onClick={() => addToCart(item)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#D32323] hover:bg-[#A91818] text-white text-[11px] font-extrabold transition"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => submitSearch(query)}
                className="w-full py-2.5 px-4 bg-[#0d263a] hover:bg-[#D32323] text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
              >
                <span>View all {matches.length} results for &ldquo;{query.trim()}&rdquo;</span>
                <i className="fa-solid fa-arrow-right text-[10px]" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
