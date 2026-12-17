'use client';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import { apiRequest, useAdmin } from '../context/AdminContext';

/** Building blocks for the CMS, SEO and CRM screens, so they all look and work the same. */

const cx = (...parts) => parts.filter(Boolean).join(' ');

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[13px] text-[#0F2B40] placeholder:text-slate-400 focus:border-[#D32323] focus:outline-none disabled:bg-slate-100';

const BUTTONS = {
  primary: 'bg-[#D32323] text-white hover:bg-[#A91818]',
  dark: 'bg-[#0F2B40] text-white hover:bg-[#1b4161]',
  plain: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
  danger: 'border border-rose-200 bg-rose-50 text-[#D32323] hover:bg-rose-100',
  green: 'bg-emerald-600 text-white hover:bg-emerald-700',
};

export function Button({ kind = 'plain', small, busy, icon: Icon, className, children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || busy}
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-semibold transition disabled:opacity-50',
        small ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-[13px]',
        BUTTONS[kind],
        className
      )}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon && <Icon className="h-4 w-4" />}
      {children}
    </button>
  );
}

export function Card({ title, hint, action, children, className }) {
  return (
    <section className={cx('rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,43,64,0.05)] sm:p-5', className)}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold tracking-tight text-[#0F2B40]">{title}</h2>
            {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** A label with its input. `children` gets the id, so a click on the label opens the input. */
export function Field({ label, hint, count, children, className }) {
  const id = useId();
  return (
    <div className={className}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-slate-700">
          {label}
        </label>
        {count && <span className="text-[11px] text-slate-400">{count}</span>}
      </div>
      {typeof children === 'function' ? children(id) : children}
      {hint && <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{hint}</p>}
    </div>
  );
}

export function TextField({ label, hint, value, onChange, max, rows, className, ...props }) {
  const text = value ?? '';
  return (
    <Field label={label} hint={hint} count={max ? `${String(text).length} / ${max}` : null} className={className}>
      {(id) =>
        rows ? (
          <textarea id={id} rows={rows} value={text} onChange={(e) => onChange(e.target.value)} className={inputClass} {...props} />
        ) : (
          <input id={id} value={text} onChange={(e) => onChange(e.target.value)} className={inputClass} {...props} />
        )
      }
    </Field>
  );
}

/** `options`: [value, label] pairs. */
export function SelectField({ label, hint, value, onChange, options, className }) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(id) => (
        <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={inputClass}>
          {options.map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }) {
  return (
    <label className={cx('flex items-start gap-3', disabled ? 'opacity-60' : 'cursor-pointer')}>
      <input
        type="checkbox"
        role="switch"
        checked={Boolean(checked)}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-slate-300 transition after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-emerald-600 peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-[#D32323]/40"
      />
      {label && (
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold text-[#0F2B40]">{label}</span>
          {hint && <span className="block text-[11px] text-slate-500">{hint}</span>}
        </span>
      )}
    </label>
  );
}

const TONES = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-200/90',
  green: 'bg-emerald-50 text-emerald-800 ring-emerald-200/90',
  amber: 'bg-amber-50 text-amber-900 ring-amber-200/90',
  red: 'bg-rose-50 text-[#A91818] ring-rose-200/90',
  blue: 'bg-sky-50 text-sky-800 ring-sky-200/90',
  purple: 'bg-violet-50 text-violet-800 ring-violet-200/90',
};
const DOT_TONES = {
  gray: 'bg-slate-400',
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-[#D32323]',
  blue: 'bg-sky-500',
  purple: 'bg-violet-500',
};
export function Badge({ tone = 'gray', children }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold leading-none ring-1 ring-inset', TONES[tone])}>
      <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', DOT_TONES[tone] || DOT_TONES.gray)} aria-hidden="true" />
      {children}
    </span>
  );
}

export function Empty({ children, action }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-[13px] text-slate-500">
      <div>{children}</div>
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  );
}

export function Loading() {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-slate-500" role="status">
      <Loader2 className="h-4 w-4 animate-spin" /> Loading...
    </div>
  );
}

/** Shown when a screen could not load its data. */
export function LoadError({ error, onRetry }) {
  return (
    <Empty action={<Button onClick={onRetry}>Try again</Button>}>
      Could not load this. <span className="text-[#D32323]">{error}</span>
    </Empty>
  );
}

export function SearchBox({ value, onChange, placeholder = 'Search...' }) {
  return (
    <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cx(inputClass, 'pl-9')}
      />
    </div>
  );
}

/** Small filter buttons. `options`: [id, label, count?] */
export function Chips({ value, onChange, options, label }) {
  return (
    <div
      className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-[0_1px_3px_rgba(15,43,64,0.06)]"
      role="group"
      aria-label={label}
    >
      {options.map(([id, text, count]) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(id)}
            className={cx(
              'group inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold tracking-tight transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D32323]/40',
              active
                ? 'bg-gradient-to-r from-[#0F2B40] to-[#173D5A] text-white shadow-md shadow-[#0F2B40]/20 ring-1 ring-[#0F2B40]/15'
                : 'border border-transparent bg-transparent text-[#0F2B40]/75 hover:border-slate-200/80 hover:bg-[#F5F7FA] hover:text-[#0F2B40]'
            )}
          >
            {active && (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF4D4D] shadow-[0_0_6px_rgba(255,77,77,0.85)]"
                aria-hidden="true"
              />
            )}
            <span>{text}</span>
            {count !== undefined && (
              <span
                className={cx(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none tabular-nums transition-colors',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-[#0F2B40]/75 group-hover:bg-white'
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Tabs of a module. The sidebar can also switch them, and the last one is remembered. */
export function useModuleTab(moduleId, tabs) {
  const first = tabs[0]?.id;
  const valid = useCallback((id) => tabs.some((tab) => tab.id === id), [tabs]);
  const [tab, setTab] = useState(() => {
    const saved = window.localStorage.getItem(`elite_subtab_${moduleId}`);
    return valid(saved) ? saved : first;
  });

  useEffect(() => {
    const onTab = (e) => {
      if (e.detail?.module === moduleId && valid(e.detail.tab)) setTab(e.detail.tab);
    };
    window.addEventListener('elite:setSubTab', onTab);
    return () => window.removeEventListener('elite:setSubTab', onTab);
  }, [moduleId, valid]);

  const { openModule } = useAdmin();
  return [valid(tab) ? tab : first, (id) => openModule(moduleId, id)];
}

export function TabBar({ tabs, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm" role="tablist">
      {tabs.map(({ id, label, icon: Icon, count }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={cx(
            'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition',
            value === id ? 'bg-[#D32323] text-white' : 'text-slate-600 hover:bg-slate-100'
          )}
        >
          {Icon && <Icon className="h-4 w-4" />}
          {label}
          {count > 0 && (
            <span className={cx('rounded-full px-1.5 text-[11px]', value === id ? 'bg-white/25' : 'bg-slate-200')}>{count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Opens from the right. Asks before it closes when `isDirty` is set. */
export function Drawer({ title, subtitle, onClose, isDirty, footer, wide, children }) {
  const panel = useRef(null);
  const close = useRef(null);
  close.current = () => {
    if (!isDirty || window.confirm('You have changes that are not saved. Close anyway?')) onClose();
  };

  useEffect(() => {
    const before = document.activeElement;
    panel.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') close.current();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      before?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-[#0F2B40]/50" onMouseDown={(e) => e.target === e.currentTarget && close.current()}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx('flex h-full w-full flex-col bg-white shadow-2xl outline-none', wide ? 'max-w-3xl' : 'max-w-xl')}
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-[#0F2B40]">{title}</h2>
            {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={() => close.current()} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}

/** Adds, removes and sorts the entries of a list. `render(item, change)` draws the inputs of one entry. */
export function ListEditor({ items, onChange, empty, render, addLabel = 'Add', canAdd = true, canRemove = true, titleOf }) {
  const list = items || [];
  const [open, setOpen] = useState(null);
  const move = (from, to) => {
    const next = [...list];
    next.splice(to, 0, next.splice(from, 1)[0]);
    onChange(next);
    setOpen(null);
  };
  return (
    <div className="space-y-2">
      {list.map((item, i) => (
        <div key={i} className="rounded-lg border border-slate-200 bg-slate-50">
          <div className="flex items-center gap-1 px-2 py-1.5">
            <button
              type="button"
              aria-expanded={open === i}
              onClick={() => setOpen(open === i ? null : i)}
              className="flex min-w-0 flex-1 items-center gap-2 px-1 py-1 text-left text-[13px] font-semibold text-[#0F2B40]"
            >
              <ChevronRight className={cx('h-4 w-4 shrink-0 text-slate-400 transition', open === i && 'rotate-90')} />
              <span className="truncate">{titleOf?.(item) || `Item ${i + 1}`}</span>
            </button>
            <IconButton icon={ArrowUp} label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)} />
            <IconButton icon={ArrowDown} label="Move down" disabled={i === list.length - 1} onClick={() => move(i, i + 1)} />
            {canRemove && (
              <IconButton
                icon={Trash2}
                label="Remove"
                danger
                onClick={() => {
                  onChange(list.filter((_, n) => n !== i));
                  setOpen(null);
                }}
              />
            )}
          </div>
          {open === i && (
            <div className="space-y-3 border-t border-slate-200 bg-white p-3">
              {render(item, (patch) => onChange(list.map((entry, n) => (n === i ? { ...entry, ...patch } : entry))))}
            </div>
          )}
        </div>
      ))}
      {canAdd && (
        <Button
          small
          icon={Plus}
          onClick={() => {
            onChange([...list, { ...empty }]);
            setOpen(list.length);
          }}
        >
          {addLabel}
        </Button>
      )}
    </div>
  );
}

export function IconButton({ icon: Icon, label, danger, className, ...props }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...props}
      className={cx(
        'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,43,64,0.04)] transition disabled:opacity-35',
        danger
          ? 'text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-[#D32323]'
          : 'text-slate-600 hover:border-[#0F2B40]/30 hover:bg-slate-50 hover:text-[#0F2B40]',
        className
      )}
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

/** Loads `path` from the API. Returns { data, meta, error, loading, reload, setData }. */
export function useLoad(path) {
  const [state, setState] = useState({ data: null, meta: null, error: '', loading: true });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const call = ++latest.current;
    try {
      const json = await apiRequest(path);
      if (call === latest.current) setState({ data: json.data, meta: json.meta, error: '', loading: false });
    } catch (err) {
      if (call === latest.current) setState((prev) => ({ ...prev, error: err.message, loading: false }));
    }
  }, [path]);
  useEffect(() => {
    reload();
  }, [reload]);
  const setData = useCallback((change) => setState((prev) => ({ ...prev, data: typeof change === 'function' ? change(prev.data) : change })), []);
  return { ...state, reload, setData };
}

/** Runs a save or delete call with a busy flag and a message. Returns the API answer, or null when it failed. */
export function useSave() {
  const { notify } = useAdmin();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (method, path, body, message) => {
      setBusy(true);
      try {
        const json = await apiRequest(path, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
        if (message) notify(message);
        return json;
      } catch (err) {
        notify(err.message, 'error');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [notify]
  );
  return [run, busy];
}

/** Tells an open website tab on this computer to load the new content. */
export function refreshWebsite() {
  try {
    window.localStorage.setItem('elite_cms_updated_at', String(Date.now()));
  } catch {
    // Private window: the website shows the change on its next load
  }
  window.dispatchEvent(new Event('elite:cms-saved'));
}

export const WEBSITE_URL = (process.env.NEXT_PUBLIC_STOREFRONT_URL || 'http://localhost:3000').replace(/\/$/, '');
export const formatDate = (date) => (date ? new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const rupees = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
