'use client';
import React, { useState } from 'react';
import { ArrowRight, Check, Download, MessageCircle, Phone, Plus, Settings, Star, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Chips, Drawer, Empty, IconButton, LoadError, Loading, SearchBox, SelectField, TabBar, TextField, formatDate, rupees, useLoad, useModuleTab, useSave } from '../components/ui';
import { useAdmin } from '../context/AdminContext';
import { CRM_TABS } from '../data/moduleTabs';

const STAGES = {
  NEW: { label: 'No order yet', tone: 'gray', next: 'Help with the first order' },
  FIRST: { label: 'First order', tone: 'blue', next: 'Ask how it was' },
  REPEAT: { label: 'Repeat', tone: 'green', next: 'Keep them happy' },
  VIP: { label: 'VIP', tone: 'purple', next: 'Give the best service' },
  SLEEPING: { label: 'Sleeping', tone: 'amber', next: 'Win them back' },
};
const last10 = (phone) => String(phone || '').replace(/\D/g, '').slice(-10);
const whatsappLink = (phone, text = '') => `https://wa.me/91${last10(phone)}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

export default function CrmPage() {
  const { allowed } = useAdmin();
  const tabs = CRM_TABS.filter((tab) => allowed(...tab.needs));
  const [tab, setTab] = useModuleTab('crm', tabs);
  const [stage, setStage] = useState('all');
  return (
    <div className="space-y-4">
      <TabBar tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'today' && (
        <Today
          onStage={(next) => {
            setStage(next);
            setTab('customers');
          }}
          onTab={setTab}
        />
      )}
      {tab === 'leads' && <Leads />}
      {tab === 'customers' && <Customers stage={stage} onStage={setStage} />}
      {tab === 'reviews' && <Reviews />}
    </div>
  );
}

/** Call and WhatsApp buttons. WhatsApp opens with the text; staff read it and press send themselves. */
function ContactButtons({ phone, message, name }) {
  if (last10(phone).length !== 10) return <span className="text-xs text-slate-400">No phone number</span>;
  const look = 'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold';
  return (
    <span className="flex gap-1.5">
      <a href={`tel:+91${last10(phone)}`} aria-label={`Call ${name}`} className={`${look} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
        <Phone className="h-3.5 w-3.5" /> Call
      </a>
      <a href={whatsappLink(phone, message)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${name}`} className={`${look} bg-emerald-600 text-white hover:bg-emerald-700`}>
        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
      </a>
    </span>
  );
}

// ==================== TODAY ====================
const KINDS = {
  PAYMENT: ['red', 'Payment not finished'],
  CART: ['amber', 'Left the cart'],
  LEAD: ['blue', 'Enquiry'],
  TASK: ['gray', 'Reminder'],
  FIRST_ORDER: ['green', 'First order'],
  COMEBACK: ['purple', 'Win back'],
};

function Today({ onStage, onTab }) {
  const { data, error, loading, reload } = useLoad('/crm/today');
  const { allowed } = useAdmin();
  const [doing, setDoing] = useState(null); // Follow-up that is being closed
  const [note, setNote] = useState('');
  const [isAdding, setAdding] = useState(false);
  const [run, busy] = useSave();
  if (loading) return <Loading />;
  if (!data) return <LoadError error={error} onRetry={reload} />;
  const canEdit = allowed('crm:manage');

  const finish = async (e) => {
    e.preventDefault();
    const { id, customerKey, leadId, taskId } = doing;
    if (!(await run('POST', '/crm/today/done', { id, customerKey, leadId, taskId, note }, 'Done'))) return;
    setDoing(null);
    setNote('');
    reload();
  };

  return (
    <div className="space-y-4">
      <Card title="Your customers" hint="Customers move from step to step by themselves, with every order">
        <div className="flex flex-wrap items-stretch gap-2">
          {Object.entries(STAGES).map(([id, { label, tone, next }], i) => (
            <React.Fragment key={id}>
              {i > 0 && <ArrowRight className="hidden h-4 w-4 self-center text-slate-300 lg:block" />}
              <button type="button" onClick={() => onStage(id)} className="min-w-[130px] flex-1 rounded-lg border border-slate-200 p-3 text-left hover:border-[#D32323]">
                <span className="block text-2xl font-extrabold text-[#0F2B40]">{data.stages[id]}</span>
                <Badge tone={tone}>{label}</Badge>
                <span className="mt-1 block text-[11px] text-slate-500">{next}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
      </Card>

      <Card
        title={data.followUps.length ? `To do today (${data.followUps.length})` : 'To do today'}
        hint="Work from top to bottom: contact the customer, then press Done"
        action={
          <div className="flex flex-wrap gap-2">
            {data.pendingReviews > 0 && allowed('reviews:moderate') && (
              <Button icon={Star} onClick={() => onTab('reviews')}>
                {data.pendingReviews} new review{data.pendingReviews > 1 ? 's' : ''}
              </Button>
            )}
            {canEdit && (
              <Button icon={Plus} onClick={() => setAdding(true)}>
                Add reminder
              </Button>
            )}
          </div>
        }
      >
        {data.followUps.length === 0 ? (
          <Empty>Nothing to do right now. New enquiries, unfinished payments and quiet customers appear here by themselves.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.followUps.map((item) => {
              const [tone, label] = KINDS[item.type];
              return (
                <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-[220px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold text-[#0F2B40]">{item.name}</span>
                      <Badge tone={tone}>{label}</Badge>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">{item.reason}</div>
                  </div>
                  {(item.phone || item.type !== 'TASK') && <ContactButtons phone={item.phone} message={item.message} name={item.name} />}
                  {canEdit && (
                    <Button small icon={Check} onClick={() => setDoing(item)}>
                      Done
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {doing && (
        <Drawer title={`Done: ${doing.name}`} subtitle={doing.reason} onClose={() => setDoing(null)}>
          <form onSubmit={finish} className="space-y-4">
            <TextField label="What happened?" hint="Optional. It is saved with the customer" rows={4} autoFocus value={note} onChange={setNote} placeholder="Will order on Sunday" />
            <Button kind="primary" type="submit" busy={busy}>
              Save and close
            </Button>
          </form>
        </Drawer>
      )}
      {isAdding && (
        <TaskForm
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            reload();
          }}
        />
      )}
    </div>
  );
}

function TaskForm({ customer, onClose, onSaved }) {
  const [task, setTask] = useState({ title: customer ? `Call ${customer.name}` : '', dueAt: '', notes: '' });
  const [run, busy] = useSave();
  return (
    <Drawer title="Add reminder" subtitle={customer?.name} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const body = { ...task, dueAt: task.dueAt ? `${task.dueAt}T09:00:00+05:30` : undefined, customerKey: customer?.key };
          if (await run('POST', '/crm/tasks', body, 'Reminder added')) onSaved();
        }}
      >
        <TextField label="What has to be done?" required minLength={3} value={task.title} onChange={(title) => setTask({ ...task, title })} />
        <TextField type="date" label="When" hint="Empty: today" value={task.dueAt} onChange={(dueAt) => setTask({ ...task, dueAt })} />
        <TextField label="Note" rows={3} value={task.notes} onChange={(notes) => setTask({ ...task, notes })} />
        <Button kind="primary" type="submit" busy={busy}>
          Add reminder
        </Button>
      </form>
    </Drawer>
  );
}

// ==================== LEADS ====================
const LEAD_STEPS = [
  { id: 'NEW_LEAD', label: 'New', stages: ['NEW_LEAD', 'DROP_OFF'], tone: 'blue' },
  { id: 'CONTACTED', label: 'Contacted', stages: ['CONTACTED', 'FOLLOW_UP_SCHEDULED'], tone: 'amber' },
  { id: 'INTERESTED', label: 'Interested', stages: ['INTERESTED'], tone: 'purple' },
  { id: 'CONVERTED', label: 'Won', stages: ['CONVERTED'], tone: 'green' },
  { id: 'LOST', label: 'Lost', stages: ['LOST', 'CLOSED'], tone: 'gray' },
];
const stepOf = (lead) => LEAD_STEPS.find((step) => step.stages.includes(lead.stage)) || LEAD_STEPS[0];

function Leads() {
  const { data, error, loading, reload } = useLoad('/crm/leads');
  const { allowed } = useAdmin();
  const [step, setStep] = useState('open');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  const [isAdding, setAdding] = useState(false);
  if (loading) return <Loading />;
  if (!data) return <LoadError error={error} onRetry={reload} />;

  const count = (id) => data.filter((lead) => stepOf(lead).id === id).length;
  const isOpen = (lead) => !['CONVERTED', 'LOST'].includes(stepOf(lead).id);
  const query = search.trim().toLowerCase();
  const shown = data.filter((lead) => (step === 'open' ? isOpen(lead) : stepOf(lead).id === step) && (!query || `${lead.name} ${lead.phone} ${lead.notes}`.toLowerCase().includes(query)));
  const open = data.find((lead) => lead._id === openId);

  return (
    <Card
      title="Leads"
      hint="People who asked something but have not ordered yet. Website forms arrive here by themselves"
      action={
        allowed('crm:manage') && (
          <Button kind="primary" icon={Plus} onClick={() => setAdding(true)}>
            Add lead
          </Button>
        )
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Name or phone" />
        <Chips label="Step" value={step} onChange={setStep} options={[['open', 'All open', data.filter(isOpen).length], ...LEAD_STEPS.map((s) => [s.id, s.label, count(s.id)])]} />
      </div>
      {shown.length === 0 ? (
        <Empty>No leads here.</Empty>
      ) : (
        <ul className="divide-y divide-slate-100">
          {shown.map((lead) => (
            <li key={lead._id} className="flex flex-wrap items-center gap-3 py-2.5">
              <button type="button" onClick={() => setOpenId(lead._id)} className="min-w-[200px] flex-1 text-left">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-semibold text-[#0F2B40]">{lead.name}</span>
                  <Badge tone={stepOf(lead).tone}>{stepOf(lead).label}</Badge>
                  {lead.nextFollowUpAt && <Badge tone={new Date(lead.nextFollowUpAt) < new Date() ? 'red' : 'gray'}>Call on {formatDate(lead.nextFollowUpAt)}</Badge>}
                </span>
                <span className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                  {[lead.interestedProducts?.join(', '), lead.notes].filter(Boolean).join(' · ') || 'No details'} · {formatDate(lead.createdAt)}
                </span>
              </button>
              <ContactButtons phone={lead.phone} name={lead.name} />
            </li>
          ))}
        </ul>
      )}
      {open && <LeadDetail key={open._id} lead={open} canEdit={allowed('crm:manage')} onClose={() => setOpenId(null)} onChanged={reload} />}
      {isAdding && (
        <LeadForm
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            reload();
          }}
        />
      )}
    </Card>
  );
}

function LeadForm({ onClose, onSaved }) {
  const [lead, setLead] = useState({ name: '', phone: '', source: 'PHONE', interest: '', notes: '' });
  const [run, busy] = useSave();
  const set = (patch) => setLead((prev) => ({ ...prev, ...patch }));
  return (
    <Drawer title="Add lead" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run('POST', '/crm/leads', lead, 'Lead added')) onSaved();
        }}
      >
        <TextField label="Name" required minLength={2} value={lead.name} onChange={(name) => set({ name })} />
        <TextField label="Mobile number" type="tel" required value={lead.phone} onChange={(phone) => set({ phone })} />
        <SelectField
          label="How did they contact you?"
          value={lead.source}
          onChange={(source) => set({ source })}
          options={[
            ['PHONE', 'Phone call'],
            ['WHATSAPP', 'WhatsApp'],
            ['CAMPAIGN', 'Advertisement'],
            ['BULK_ENQUIRY', 'Bulk order'],
            ['WEBSITE', 'Other'],
          ]}
        />
        <TextField label="What do they want?" value={lead.interest} onChange={(interest) => set({ interest })} placeholder="20 kg chicken for a wedding" />
        <TextField label="Note" rows={3} value={lead.notes} onChange={(notes) => set({ notes })} />
        <Button kind="primary" type="submit" busy={busy}>
          Add lead
        </Button>
      </form>
    </Drawer>
  );
}

function LeadDetail({ lead, canEdit, onClose, onChanged }) {
  const [note, setNote] = useState('');
  const [run, busy] = useSave();
  const change = async (body, message) => {
    const res = await run('PATCH', `/crm/leads/${lead._id}`, body, message);
    if (res) onChanged();
    return res;
  };
  return (
    <Drawer title={lead.name} subtitle={`${lead.phone}${lead.email ? ` · ${lead.email}` : ''}`} onClose={onClose}>
      <div className="space-y-5">
        <ContactButtons phone={lead.phone} name={lead.name} />
        {canEdit && (
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-700">Step</div>
            <Chips label="Step" value={stepOf(lead).id} onChange={(stage) => change({ stage }, 'Step changed')} options={LEAD_STEPS.map((s) => [s.id, s.label])} />
          </div>
        )}
        <dl className="space-y-2 rounded-lg bg-slate-50 p-3 text-[13px]">
          <div>
            <dt className="text-xs text-slate-500">Wants</dt>
            <dd>{lead.interestedProducts?.join(', ') || '–'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Message</dt>
            <dd className="whitespace-pre-wrap">{lead.notes || '–'}</dd>
          </div>
        </dl>
        {canEdit && (
          <>
            <TextField type="date" label="Contact again on" hint="It appears under Today on this day" value={lead.nextFollowUpAt ? lead.nextFollowUpAt.slice(0, 10) : ''} onChange={(d) => change({ nextFollowUpAt: d ? `${d}T09:00:00+05:30` : null }, 'Date saved')} />
            <form
              className="space-y-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (note.trim() && (await change({ activitySummary: note.trim() }, 'Note saved'))) setNote('');
              }}
            >
              <TextField label="New note" rows={2} value={note} onChange={setNote} />
              <Button small type="submit" busy={busy} disabled={!note.trim()}>
                Save note
              </Button>
            </form>
          </>
        )}
        <Timeline entries={[...(lead.activities || [])].reverse().map((a) => ({ text: a.summary, by: a.actorName, at: a.at }))} />
        {canEdit && (
          <Button
            kind="danger"
            small
            icon={Trash2}
            disabled={busy}
            onClick={async () => {
              if (!window.confirm(`Delete the lead "${lead.name}"?`)) return;
              if (await run('DELETE', `/crm/leads/${lead._id}`, undefined, 'Lead deleted')) {
                onClose();
                onChanged();
              }
            }}
          >
            Delete lead
          </Button>
        )}
      </div>
    </Drawer>
  );
}

function Timeline({ entries }) {
  if (entries.length === 0) return <p className="text-xs text-slate-500">No notes yet.</p>;
  return (
    <ul className="space-y-2">
      {entries.map((entry, i) => (
        <li key={i} className="rounded-lg border border-slate-200 p-2.5 text-[13px]">
          <div className="whitespace-pre-wrap">{entry.text}</div>
          <div className="mt-1 text-[11px] text-slate-500">{[entry.by, formatDate(entry.at)].filter(Boolean).join(' · ')}</div>
        </li>
      ))}
    </ul>
  );
}

// ==================== CUSTOMERS ====================
function Customers({ stage, onStage }) {
  const { data, meta, error, loading, reload } = useLoad('/crm/customers');
  const { allowed } = useAdmin();
  const [search, setSearch] = useState('');
  const [openKey, setOpenKey] = useState(null);
  const [isRules, setRules] = useState(false);
  if (loading) return <Loading />;
  if (!data) return <LoadError error={error} onRetry={reload} />;

  const query = search.trim().toLowerCase();
  const shown = data.filter((c) => (stage === 'all' || c.stage === stage) && (!query || `${c.name} ${c.phone} ${c.email} ${c.tags.join(' ')}`.toLowerCase().includes(query)));
  const open = data.find((c) => c.key === openKey);

  const exportCsv = () => {
    const cell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = shown.map((c) => [c.name, c.phone, c.email, STAGES[c.stage].label, c.orders, c.spent, c.lastOrderAt?.slice(0, 10)].map(cell).join(','));
    const url = URL.createObjectURL(new Blob(['﻿', ['Name,Phone,Email,Step,Orders,Spent,Last order', ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'customers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card
      title={`Customers (${data.length})`}
      hint="Everybody with an account or an order"
      action={
        <div className="flex gap-2">
          {allowed('customers:export') && (
            <Button icon={Download} onClick={exportCsv}>
              Download
            </Button>
          )}
          {allowed('crm:manage') && (
            <Button icon={Settings} onClick={() => setRules(true)}>
              Rules
            </Button>
          )}
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Name, phone or tag" />
        <Chips
          label="Step"
          value={stage}
          onChange={onStage}
          options={[['all', 'All', data.length], ...Object.entries(STAGES).map(([id, { label }]) => [id, label, data.filter((c) => c.stage === id).length])]}
        />
      </div>
      {shown.length === 0 ? (
        <Empty>No customers here.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,43,64,0.04)]">
          <table className="admin-table w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Step</th>
                <th>Orders</th>
                <th>Spent</th>
                <th>Last order</th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, 300).map((c) => (
                <tr key={c.key}>
                  <td className="py-2.5 pr-3">
                    <button type="button" onClick={() => setOpenKey(c.key)} className="text-left">
                      <span className="block font-semibold text-[#0F2B40] hover:underline">{c.name}</span>
                      <span className="text-xs text-slate-500">{c.phone || c.email}</span>
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge tone={STAGES[c.stage].tone}>{STAGES[c.stage].label}</Badge>
                  </td>
                  <td className="px-3 py-2.5">{c.orders}</td>
                  <td className="px-3 py-2.5 font-semibold">{rupees(c.spent)}</td>
                  <td className="px-3 py-2.5 text-slate-600">{formatDate(c.lastOrderAt) || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length > 300 && <p className="pt-3 text-xs text-slate-500">Showing the first 300. Use the search to find more.</p>}
        </div>
      )}
      {open && <CustomerDetail key={open.key} customer={open} onClose={() => setOpenKey(null)} onChanged={reload} />}
      {isRules && (
        <RulesForm
          rules={meta.rules}
          onClose={() => setRules(false)}
          onSaved={() => {
            setRules(false);
            reload();
          }}
        />
      )}
    </Card>
  );
}

function RulesForm({ rules, onClose, onSaved }) {
  const [form, setForm] = useState(rules);
  const [run, busy] = useSave();
  return (
    <Drawer title="Rules for the steps" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run('PUT', '/crm/rules', { vipSpend: Number(form.vipSpend), sleepingDays: Number(form.sleepingDays) }, 'Rules saved')) onSaved();
        }}
      >
        <TextField type="number" min="100" required label="VIP: has spent at least (₹)" value={form.vipSpend} onChange={(vipSpend) => setForm({ ...form, vipSpend })} />
        <TextField type="number" min="7" max="365" required label="Sleeping: no order for this many days" value={form.sleepingDays} onChange={(sleepingDays) => setForm({ ...form, sleepingDays })} />
        <Button kind="primary" type="submit" busy={busy}>
          Save rules
        </Button>
      </form>
    </Drawer>
  );
}

function CustomerDetail({ customer, onClose, onChanged }) {
  const path = `/crm/customers/${encodeURIComponent(customer.key)}`;
  const { data, error, loading, reload } = useLoad(path);
  const { allowed, openModule, openOrderInspector } = useAdmin();
  const [note, setNote] = useState('');
  const [tag, setTag] = useState('');
  const [isAdding, setAdding] = useState(false);
  const [run, busy] = useSave();
  const canEdit = allowed('customers:edit') && Boolean(customer.userId);
  const { label, tone } = STAGES[customer.stage];

  const update = async (body, message) => {
    if (await run('PATCH', `/customers/${customer.userId}`, body, message)) onChanged();
  };

  if (isAdding) {
    return <TaskForm customer={customer} onClose={() => setAdding(false)} onSaved={() => setAdding(false)} />;
  }
  return (
    <Drawer title={customer.name} subtitle={[customer.phone, customer.email].filter(Boolean).join(' · ')} onClose={onClose}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={tone}>{label}</Badge>
          {customer.isBlocked && <Badge tone="red">Blocked</Badge>}
          {!customer.userId && <Badge>No account</Badge>}
          {customer.userId && !customer.acceptsOffers && <Badge tone="amber">Wants no offers</Badge>}
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            ['Orders', customer.orders],
            ['Spent', rupees(customer.spent)],
            ['Average', rupees(customer.orders ? Math.round(customer.spent / customer.orders) : 0)],
          ].map(([name, value]) => (
            <div key={name} className="rounded-lg bg-slate-50 p-2.5">
              <div className="text-base font-bold text-[#0F2B40]">{value}</div>
              <div className="text-[11px] text-slate-500">{name}</div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <ContactButtons phone={customer.phone} name={customer.name} />
          {allowed('crm:manage') && (
            <Button small icon={Plus} onClick={() => setAdding(true)}>
              Reminder
            </Button>
          )}
        </div>

        {canEdit && (
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-700">Tags</div>
            <div className="flex flex-wrap items-center gap-1.5">
              {customer.tags.map((t) => (
                <button key={t} type="button" title="Remove" disabled={busy} onClick={() => update({ tags: customer.tags.filter((x) => x !== t) }, 'Tag removed')} className="rounded-full bg-slate-100 px-3 py-1 text-xs hover:bg-rose-100">
                  {t} ✕
                </button>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const next = tag.trim();
                  if (next && !customer.tags.includes(next)) update({ tags: [...customer.tags, next] }, 'Tag added');
                  setTag('');
                }}
              >
                <input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="+ add tag" aria-label="Add a tag" className="w-28 rounded-full border border-slate-300 px-3 py-1 text-xs" />
              </form>
            </div>
          </div>
        )}

        {loading && <Loading />}
        {!loading && !data && <LoadError error={error} onRetry={reload} />}
        {data && (
          <>
            <Section title="Orders">
              {data.orders.length === 0 && <p className="text-xs text-slate-500">No orders yet.</p>}
              <ul className="divide-y divide-slate-100">
                {data.orders.map((order) => (
                  <li key={order._id} className="py-2 text-[13px]">
                    <button type="button" className="flex w-full justify-between gap-2 text-left hover:text-[#D32323]" onClick={() => openOrderInspector(order.orderNumber)}>
                      <span className="min-w-0 truncate">
                        <strong>{order.orderNumber}</strong> · {order.items.map((i) => `${i.quantity} × ${i.productName}`).join(', ')}
                      </span>
                      <span className="shrink-0 font-semibold">{rupees(order.totalPaise / 100)}</span>
                    </button>
                    <div className="text-[11px] text-slate-500">
                      {formatDate(order.createdAt)} · {order.status.replaceAll('_', ' ').toLowerCase()}
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Notes">
              {allowed('crm:manage', 'customers:edit') && (
                <form
                  className="mb-3 flex items-end gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (note.trim() && (await run('POST', `${path}/notes`, { text: note.trim() }, 'Note saved'))) {
                      setNote('');
                      reload();
                    }
                  }}
                >
                  <TextField className="flex-1" label="New note" value={note} onChange={setNote} placeholder="Likes small pieces" />
                  <Button type="submit" busy={busy} disabled={!note.trim()}>
                    Save
                  </Button>
                </form>
              )}
              <Timeline entries={data.notes.map((n) => ({ text: n.text, by: n.actorName, at: n.createdAt }))} />
            </Section>
            {data.tickets.length > 0 && (
              <Section title="Support tickets">
                {data.tickets.map((ticket) => (
                  <button key={ticket._id} type="button" onClick={() => openModule('tickets')} className="block w-full py-1.5 text-left text-[13px] hover:text-[#D32323]">
                    {ticket.ticketNumber} · {ticket.subject} <span className="text-xs text-slate-500">({ticket.status.toLowerCase().replaceAll('_', ' ')})</span>
                  </button>
                ))}
              </Section>
            )}
          </>
        )}
        {canEdit && (
          <Button
            small
            kind={customer.isBlocked ? 'plain' : 'danger'}
            disabled={busy}
            onClick={() => {
              if (customer.isBlocked || window.confirm(`Block ${customer.name}? They can no longer sign in or order.`)) update({ isBlocked: !customer.isBlocked }, customer.isBlocked ? 'Customer can order again' : 'Customer is blocked');
            }}
          >
            {customer.isBlocked ? 'Unblock customer' : 'Block customer'}
          </Button>
        )}
      </div>
    </Drawer>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h3 className="mb-1.5 text-[13px] font-bold text-[#0F2B40]">{title}</h3>
      {children}
    </section>
  );
}

// ==================== REVIEWS ====================
function Reviews() {
  const { data, error, loading, reload } = useLoad('/customers/reviews');
  const [status, setStatus] = useState('PENDING');
  const [run, busy] = useSave();
  if (loading) return <Loading />;
  if (!data) return <LoadError error={error} onRetry={reload} />;
  const of = (id) => data.filter((r) => r.status === id);
  const decide = async (review, next) => {
    if (await run('PATCH', `/customers/reviews/${review._id}/moderate`, { status: next }, next === 'APPROVED' ? 'The review is on the website' : 'The review is hidden')) reload();
  };
  return (
    <Card title="Product reviews" hint="Approved reviews are shown on the product page and count for the stars in Google">
      <div className="mb-4">
        <Chips label="Status" value={status} onChange={setStatus} options={[['PENDING', 'New', of('PENDING').length], ['APPROVED', 'On the website', of('APPROVED').length], ['REJECTED', 'Hidden', of('REJECTED').length]]} />
      </div>
      {of(status).length === 0 ? (
        <Empty>No reviews here.</Empty>
      ) : (
        <ul className="divide-y divide-slate-100">
          {of(status).map((review) => (
            <li key={review._id} className="flex flex-wrap items-start gap-3 py-3">
              <div className="min-w-[240px] flex-1">
                <div className="text-[13px] font-semibold text-[#0F2B40]">
                  <span className="text-amber-500">{'★'.repeat(review.rating)}</span> {review.productName}
                </div>
                <p className="mt-0.5 text-[13px] text-slate-700">{review.comment}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  {review.customerName} · {formatDate(review.createdAt)}
                  {review.isVerifiedPurchase && <Badge tone="green">Bought it</Badge>}
                  {review.isDemoData && <Badge>Sample</Badge>}
                </div>
              </div>
              <div className="flex gap-1.5">
                {status !== 'APPROVED' && (
                  <Button small kind="green" disabled={busy} onClick={() => decide(review, 'APPROVED')}>
                    Approve
                  </Button>
                )}
                {status !== 'REJECTED' && (
                  <Button small disabled={busy} onClick={() => decide(review, 'REJECTED')}>
                    Hide
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
