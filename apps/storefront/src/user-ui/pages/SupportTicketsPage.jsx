'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { useStore } from '../context/StoreContext';

const API_BASE = typeof window !== 'undefined' ? '/api/v1' : (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:5000/api/v1');

const CATEGORIES = [
  { id: 'ORDER', label: 'Order Issue', icon: 'fa-bag-shopping' },
  { id: 'QUALITY', label: 'Product Quality', icon: 'fa-shield-halved' },
  { id: 'DELIVERY', label: 'Delivery Delay', icon: 'fa-truck-fast' },
  { id: 'PAYMENT', label: 'Payment Issue', icon: 'fa-credit-card' },
  { id: 'REFUND', label: 'Refund Request', icon: 'fa-rotate-left' },
  { id: 'GENERAL', label: 'General Help', icon: 'fa-headset' },
];

const STATUS_STYLE = {
  OPEN: 'bg-amber-100 text-amber-800 border-amber-200',
  IN_PROGRESS: 'bg-sky-100 text-sky-800 border-sky-200',
  WAITING_CUSTOMER: 'bg-purple-100 text-purple-800 border-purple-200',
  RESOLVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CLOSED: 'bg-stone-200 text-stone-700 border-stone-300',
};

export default function SupportTicketsPage() {
  const { user, addresses, orders, notifyToast } = useStore();
  const defaultPhone = (user?.phone || addresses?.[0]?.phone || '').replace(/\D/g, '').slice(-10);

  const [customerName, setCustomerName] = useState(user?.name || addresses?.[0]?.name || '');
  const [customerPhone, setCustomerPhone] = useState(defaultPhone);
  const [orderNumber, setOrderNumber] = useState(orders?.[0]?.id || '');
  const [category, setCategory] = useState('ORDER');
  const [priority, setPriority] = useState('MEDIUM');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [lookupQuery, setLookupQuery] = useState(defaultPhone);
  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const fetchTickets = useCallback(async (query) => {
    const clean = String(query || '').trim();
    if (!clean) return;
    setLoadingTickets(true);
    try {
      const isTicketNum = clean.toUpperCase().startsWith('TKT-');
      const param = isTicketNum
        ? `ticketNumber=${encodeURIComponent(clean.toUpperCase())}`
        : `phone=${encodeURIComponent(clean.replace(/\D/g, '').slice(-10))}`;
      const res = await fetch(`${API_BASE}/customers/tickets/lookup?${param}`);
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        setTickets(json.data);
        if (json.data.length > 0 && !activeTicketId) {
          setActiveTicketId(json.data[0]._id);
        }
      }
    } catch {
      // ignore offline
    } finally {
      setLoadingTickets(false);
    }
  }, [activeTicketId]);

  useEffect(() => {
    if (defaultPhone) fetchTickets(defaultPhone);
  }, [defaultPhone, fetchTickets]);

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    const cleanPhone = customerPhone.replace(/\D/g, '').slice(-10);
    if (!customerName.trim() || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      notifyToast('Please enter your name and valid 10-digit mobile number.');
      return;
    }
    if (subject.trim().length < 4 || message.trim().length < 6) {
      notifyToast('Please describe your issue briefly so our team can resolve it quickly.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/customers/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: cleanPhone,
          orderNumber: orderNumber.trim() || undefined,
          category,
          priority,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Unable to submit support ticket');
      }
      const created = json.data;
      setTickets((prev) => [created, ...prev.filter((t) => t._id !== created._id)]);
      setActiveTicketId(created._id);
      setLookupQuery(cleanPhone);
      setSubject('');
      setMessage('');
      notifyToast(`Support Ticket ${created.ticketNumber} created! Our team will respond shortly.`);
    } catch (err) {
      notifyToast(err instanceof Error ? err.message : 'Ticket submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (ticket) => {
    if (!replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch(`${API_BASE}/customers/tickets/${ticket._id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: customerName.trim() || ticket.customerName,
          message: replyText.trim(),
        }),
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setTickets((prev) => prev.map((t) => (t._id === ticket._id ? json.data : t)));
        setReplyText('');
        notifyToast('Reply sent to Support Team');
      }
    } catch {
      notifyToast('Unable to send reply right now');
    } finally {
      setSendingReply(false);
    }
  };

  const activeTicket = tickets.find((t) => t._id === activeTicketId) || tickets[0] || null;

  return (
    <div className="bg-[#F6F7F9] min-h-screen pb-14">
      <PageBanner
        cmsKey="support_hero"
        title="Customer Support & Tickets"
        subtitle="Raise a support ticket for order, delivery, freshness or refund help — tracked live with our Super Admin Support Desk."
        crumbs={[{ label: 'Support Tickets' }]}
      />
      <CustomCmsSections pageSlug="support" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Create New Support Ticket */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-[#FFF1F1] text-[#D32323] inline-flex items-center justify-center shrink-0">
              <i className="fa-solid fa-headset text-base" />
            </span>
            <div>
              <h2 className="text-lg font-black text-[#0d263a] leading-tight">Raise a Support Ticket</h2>
              <p className="text-xs text-stone-500">Average first response time: under 15 minutes</p>
            </div>
          </div>

          <form onSubmit={handleCreateTicket} className="space-y-4">
            {/* Category Pills */}
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-stone-500 mb-2">
                Select Issue Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CATEGORIES.map((c) => {
                  const selected = category === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition ${
                        selected
                          ? 'border-[#D32323] bg-[#FFF1F1] text-[#D32323]'
                          : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                      }`}
                    >
                      <i className={`fa-solid ${c.icon} text-[11px]`} />
                      <span className="truncate">{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-stone-500 mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full h-10 px-3 rounded-xl border border-stone-300 focus:border-[#D32323] text-sm outline-none bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-stone-500 mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full h-10 px-3 rounded-xl border border-stone-300 focus:border-[#D32323] text-sm outline-none bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-stone-500 mb-1">Order ID (Optional)</label>
                {orders.length > 0 ? (
                  <select
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 focus:border-[#D32323] text-xs font-bold outline-none bg-white"
                  >
                    <option value="">General / Not order specific</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.id} • ₹{o.total} ({o.status})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="e.g. ELT-12345"
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 focus:border-[#D32323] text-sm outline-none bg-white"
                  />
                )}
              </div>
              <div>
                <label className="block text-[11px] font-bold text-stone-500 mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-stone-300 focus:border-[#D32323] text-xs font-bold outline-none bg-white"
                >
                  <option value="LOW">Normal</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent (Live Delivery)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-500 mb-1">Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Delivery slot change / Missing item / Refund status"
                className="w-full h-10 px-3 rounded-xl border border-stone-300 focus:border-[#D32323] text-sm outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-500 mb-1">Describe Your Issue *</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share details so our Hyderabad support team can help you fast..."
                className="w-full p-3 rounded-xl border border-stone-300 focus:border-[#D32323] text-sm outline-none bg-white resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-2xl bg-[#D32323] hover:bg-[#A91818] disabled:opacity-60 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md transition"
            >
              <i className="fa-solid fa-paper-plane text-xs" />
              <span>{submitting ? 'Submitting Ticket...' : 'Submit Support Ticket'}</span>
            </button>
          </form>
        </section>

        {/* RIGHT: Track My Tickets & Live Conversation Thread */}
        <section className="lg:col-span-7 space-y-4">
          {/* Lookup Bar */}
          <div className="bg-white rounded-3xl border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black text-[#0d263a]">My Support Tickets ({tickets.length})</h2>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                Live Synced with Support Desk
              </span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchTickets(lookupQuery);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="Enter 10-digit Mobile or Ticket ID (e.g. TKT-123456)"
                className="flex-1 h-10 px-3.5 rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:border-[#D32323] text-xs font-semibold outline-none"
              />
              <button
                type="submit"
                disabled={loadingTickets}
                className="h-10 px-4 rounded-xl bg-[#0d263a] hover:bg-[#D32323] text-white text-xs font-extrabold transition shrink-0"
              >
                {loadingTickets ? 'Checking...' : 'Load Tickets'}
              </button>
            </form>
          </div>

          {tickets.length === 0 ? (
            <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center space-y-2">
              <i className="fa-regular fa-comments text-3xl text-stone-300" />
              <div className="text-sm font-extrabold text-[#0d263a]">No tickets found for this number yet</div>
              <p className="text-xs text-stone-500">
                Create a ticket on the left or search by your registered mobile number / Ticket ID.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Ticket List */}
              <div className="md:col-span-5 space-y-2.5 max-h-[540px] overflow-y-auto">
                {tickets.map((t) => {
                  const isSelected = activeTicket?._id === t._id;
                  return (
                    <button
                      key={t._id}
                      type="button"
                      onClick={() => setActiveTicketId(t._id)}
                      className={`w-full p-3.5 rounded-2xl border text-left transition ${
                        isSelected
                          ? 'border-[#D32323] bg-[#FFF1F1]/70 ring-1 ring-[#D32323]'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-black text-[#0d263a]">{t.ticketNumber}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border ${STATUS_STYLE[t.status] || STATUS_STYLE.OPEN}`}>
                          {t.status}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-[#0d263a] mt-1 line-clamp-1">{t.subject}</div>
                      <div className="text-[10.5px] text-stone-500 mt-1 flex items-center justify-between">
                        <span>{t.category}</span>
                        <span>{new Date(t.createdAt).toLocaleDateString('en-IN')}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Ticket Conversation Thread */}
              {activeTicket && (
                <div className="md:col-span-7 bg-white rounded-3xl border border-stone-200 p-4 sm:p-5 flex flex-col justify-between min-h-[380px] space-y-4">
                  <div className="space-y-3">
                    <div className="border-b border-stone-100 pb-3 flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-mono font-black text-[#D32323]">{activeTicket.ticketNumber}</div>
                        <h3 className="text-sm font-black text-[#0d263a] mt-0.5">{activeTicket.subject}</h3>
                        <div className="text-[11px] text-stone-500 mt-0.5">
                          Category: <strong>{activeTicket.category}</strong> • Priority: <strong>{activeTicket.priority}</strong>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border shrink-0 ${STATUS_STYLE[activeTicket.status] || STATUS_STYLE.OPEN}`}>
                        {activeTicket.status}
                      </span>
                    </div>

                    <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                      {(activeTicket.messages || [])
                        .filter((m) => !m.isInternal)
                        .map((m, i) => {
                          const isStaff = m.senderRole === 'STAFF';
                          return (
                            <div key={i} className={`flex flex-col ${isStaff ? 'items-start' : 'items-end'}`}>
                              <div
                                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                  isStaff
                                    ? 'bg-[#0d263a] text-white rounded-bl-sm'
                                    : 'bg-[#FFF1F1] text-[#0d263a] border border-[#D32323]/20 rounded-br-sm'
                                }`}
                              >
                                <div className={`text-[10px] font-extrabold mb-0.5 ${isStaff ? 'text-[#ffb703]' : 'text-[#D32323]'}`}>
                                  {isStaff ? `Elite Support (${m.senderName || 'Team'})` : m.senderName || 'You'}
                                </div>
                                <div>{m.body}</div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  {activeTicket.status !== 'CLOSED' && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSendReply(activeTicket);
                      }}
                      className="flex gap-2 pt-2 border-t border-stone-100"
                    >
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write a follow-up message..."
                        className="flex-1 h-10 px-3 rounded-xl border border-stone-200 text-xs outline-none focus:border-[#D32323]"
                      />
                      <button
                        type="submit"
                        disabled={sendingReply}
                        className="h-10 px-4 rounded-xl bg-[#D32323] hover:bg-[#A91818] text-white text-xs font-extrabold transition shrink-0"
                      >
                        Send
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
