'use client';
import React, { useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { useStore } from '../context/StoreContext';
import { sendEnquiry } from '../utils/enquiry';

export default function ContactPage() {
  const { navigate, notifyToast, getCmsSection, site } = useStore();
  const cSec = getCmsSection('contact_hero', {
    badge: 'HYDERABAD SUPPORT DESK',
    title: 'Contact Us',
    fields: {
      sectionHeading: 'We’re Here to Help',
      formHeading: 'Send Us a Message',
    },
  });
  const cf = cSec.fields || {};
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [topic, setTopic] = useState('Order Support');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim() || !message.trim()) return;
    setSending(true);
    try {
      await sendEnquiry({ kind: 'CONTACT', name, phone: contact, topic, message });
    } catch (err) {
      notifyToast(err.message);
      return;
    } finally {
      setSending(false);
    }
    setSubmitted(true);
    notifyToast('Thank you! Our support team will contact you soon.');
    setName('');
    setContact('');
    setMessage('');
  };

  return (
    <div>
      <PageBanner
        cmsKey="contact_hero"
        title={cSec.title || 'Contact Us'}
        crumbs={[{ label: 'Contact Us' }]}
        image="/assets/images/all-banner.jpg"
        imageAlt="Elite Non-Veg Contact Us"
      />
      <CustomCmsSections pageSlug="contact" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Direct Contact & Hyderabad Hub */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-5 shadow-sm">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-elite-red">
                  {cSec.badge || 'HYDERABAD SUPPORT DESK'}
                </span>
                <h2 className="text-2xl font-black text-[#0d263a] mt-1">{cf.sectionHeading || 'We’re Here to Help'}</h2>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                  {cSec.subtitle}
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <a
                  href={`tel:${site.phone.replace(/\s+/g, '')}`}
                  className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#fdf7f8] border border-[#ebd4da] hover:border-elite-red transition"
                >
                  <span className="w-9 h-9 rounded-xl bg-rose-100 text-elite-red flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-phone" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="font-extrabold text-[#0d263a]">Call Customer Care</div>
                    <div className="text-elite-red font-bold mt-0.5">{site.phone}</div>
                    <div className="text-stone-500">{site.hours}</div>
                  </div>
                </a>

                <a
                  href={`https://wa.me/${site.whatsapp.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 hover:border-emerald-400 transition"
                >
                  <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 text-base">
                    <i className="fa-brands fa-whatsapp" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="font-extrabold text-[#0d263a]">WhatsApp Order Help</div>
                    <div className="text-emerald-700 font-bold mt-0.5">Instant Chat Support</div>
                    <div className="text-stone-500">Quick cut &amp; slot assistance</div>
                  </div>
                </a>

                <a
                  href={`mailto:${site.email}`}
                  className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-stone-50 border border-stone-200 hover:border-stone-400 transition"
                >
                  <span className="w-9 h-9 rounded-xl bg-stone-200/70 text-stone-700 flex items-center justify-center shrink-0">
                    <i className="fa-regular fa-envelope" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="font-extrabold text-[#0d263a]">Email Support</div>
                    <div className="text-stone-800 font-bold mt-0.5">{site.email}</div>
                    <div className="text-stone-500">For bulk orders &amp; partnerships</div>
                  </div>
                </a>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#10334f] text-white">
                  <span className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-location-dot" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="font-extrabold">Hyderabad Cold-Chain Hub</div>
                    <div className="text-white/85 mt-0.5">{site.address}</div>
                    <div className="text-white/70 mt-0.5">180-min Same-Day • Morning &amp; Evening Seafood Slots</div>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => navigate('/orders')}
                  className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-stone-800 transition"
                >
                  Track Live Order
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/delivery-zones')}
                  className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-stone-800 transition"
                >
                  Delivery PINs
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/faq')}
                  className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-stone-800 transition"
                >
                  View FAQ
                </button>
              </div>
            </div>
          </div>

          {/* Right: Contact Form */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm">
            <h2 className="text-xl sm:text-2xl font-black text-[#0d263a]">{cf.formHeading || 'Send Us a Message'}</h2>
            <p className="text-xs text-stone-500 mt-1">
              Have a bulk catering request, custom cut inquiry, or order question? Fill out the form below.
            </p>

            {submitted && (
              <div className="mt-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-bold flex items-center gap-2">
                <i className="fa-solid fa-circle-check text-emerald-600 text-sm" aria-hidden="true" />
                <span>Your message has been received! Our team will contact you shortly.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="uiverse-input-group">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder=" "
                    className="uiverse-input"
                    required
                  />
                  <label className="uiverse-label">Enter Your Name *</label>
                </div>
                <div className="uiverse-input-group">
                  <input
                    type="tel"
                    autoComplete="tel"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder=" "
                    className="uiverse-input"
                    required
                  />
                  <label className="uiverse-label">Mobile Number *</label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 block">Topic</label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 focus:bg-white focus:border-elite-red outline-none transition"
                >
                  <option value="Order Support">Order Support &amp; Delivery</option>
                  <option value="Bulk / Party Order">Bulk / Party / Catering Order</option>
                  <option value="Quality Feedback">Cut &amp; Quality Feedback</option>
                  <option value="Delivery Partner / Franchise">Delivery Partner / Business Inquiry</option>
                </select>
              </div>

              <div className="uiverse-input-group">
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder=" "
                  className="uiverse-input"
                  required
                />
                <label className="uiverse-label">Message *</label>
              </div>

              <button
                type="submit"
                disabled={isSending}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#a50034] to-[#d32323] hover:from-[#8c002b] hover:to-[#b71c1c] text-white font-extrabold text-sm shadow-md shadow-[#a50034]/20 transition"
              >
                {isSending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
