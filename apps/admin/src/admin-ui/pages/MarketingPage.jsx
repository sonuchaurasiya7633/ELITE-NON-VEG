'use client';
import React, { useEffect, useState } from 'react';
import { Calendar, GitBranch, MessageSquare, Plus, Tag } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { generateWithAi } from '../utils/aiClient';

const EMPTY_COUPON = { code: '', type: 'PERCENTAGE', value: '', minCart: '', cap: '' };

export default function MarketingPage() {
  const { waFlows, setWaFlows, coupons, createCouponOnBackend, setCouponActive, notify } = useAdmin();
  const [activeSubTab, setActiveSubTab] = useState(() => localStorage.getItem('elite_subtab_marketing') || 'bulk');

  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.module === 'marketing' && e.detail?.tab) {
        setActiveSubTab(e.detail.tab);
      }
    };
    window.addEventListener('elite:setSubTab', handler);
    return () => window.removeEventListener('elite:setSubTab', handler);
  }, []);
  const [firstOrderCap, setFirstOrderCap] = useState(200);
  const [quietHours, setQuietHours] = useState('21:30 - 07:30');
  const [newCoupon, setNewCoupon] = useState(EMPTY_COUPON);
  const [visitorDraft, setVisitorDraft] = useState(() => {
    try {
      const raw = localStorage.getItem('elite_visitor_campaign_draft');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [campChannel, setCampChannel] = useState('WhatsApp');
  const [campSchedule, setCampSchedule] = useState('');
  const [campMessage, setCampMessage] = useState('Freshly cut chicken, mutton & seafood ready for delivery! Use code FRESH10.');
  const [campSubject, setCampSubject] = useState('Fresh Meat & Seafood Delivered Today — Elite NonVeg');
  const [bulkContacts, setBulkContacts] = useState([]);
  const [templateGoal, setTemplateGoal] = useState('Weekend Offer');
  const [templateName, setTemplateName] = useState('');
  const [savedTemplates, setSavedTemplates] = useState([
    {
      id: 1,
      name: 'Sunday Mutton & Chicken Feast',
      goal: 'Sunday Special',
      channel: 'WhatsApp',
      body: '🍖 Sunday Biryani & Curry Special! Book Tender Goat Mutton & Farm Chicken early for morning 07:00–12:00 delivery.',
    },
    {
      id: 2,
      name: 'Abandoned Cart 10% Recovery',
      goal: 'Abandoned Cart',
      channel: 'WhatsApp',
      body: 'Hi {{name}}, you left fresh items in your Elite NonVeg cart! Complete your order now and get free delivery on ₹299+.',
    },
    {
      id: 3,
      name: 'VIP ₹150 OFF Loyalty',
      goal: 'VIP Loyalty',
      channel: 'Email',
      subject: 'VIP Reward Inside: ₹150 OFF Your Next Order | Elite NonVeg',
      body: 'Hi {{name}},\n\nThank you for being a valued Elite NonVeg customer! Enjoy ₹150 OFF on your next order above ₹799 with code VIP150.',
    },
    {
      id: 4,
      name: 'Fresh Harbour Prawns Pre-Book',
      goal: 'Seafood Pre-Book',
      channel: 'SMS',
      body: 'Elite NonVeg: Fresh Prawns & Vanjaram Harbour Catch! Pre-book tonight for 7 AM delivery.',
    },
  ]);
  const [mediaType, setMediaType] = useState('Single Image');
  const [singleImage, setSingleImage] = useState('');
  const [carouselImages, setCarouselImages] = useState(['', '', '']);
  const [campaignReports, setCampaignReports] = useState([
    { id: 1, name: 'Weekend Mutton & Chicken Blast', channel: 'WhatsApp', media: 'Carousel (3)', sent: 420, delivered: 408, opened: 342, clicked: 118, revenue: '₹42,600' },
    { id: 2, name: 'Abandoned Cart Recovery', channel: 'Email', media: 'Single Image', sent: 184, delivered: 180, opened: 96, clicked: 34, revenue: '₹14,250' },
    { id: 3, name: 'VIP ₹150 OFF Flash', channel: 'SMS', media: 'Text Only', sent: 120, delivered: 118, opened: 118, clicked: 41, revenue: '₹28,900' },
  ]);

  const autoCreateTemplate = (goal) => {
    setTemplateGoal(goal);
    const templates = {
      'Weekend Offer': {
        WhatsApp: '🔥 Weekend Special at Elite NonVeg! Fresh Tender Mutton & Farm Chicken cut to order. Use code *WEEKEND15* for 15% OFF. Order now!',
        SMS: 'Elite NonVeg: Weekend Special! Get 15% OFF on fresh Chicken & Mutton. Use code WEEKEND15. Order before 7 PM.',
        EmailSub: 'Weekend Feast: 15% OFF Fresh Chicken & Mutton | Elite NonVeg',
        EmailBody: 'Hi {{name}},\n\nMake this weekend special with antibiotic-free chicken, tender goat mutton, and fresh seafood. Use code WEEKEND15 at checkout for 15% OFF.',
      },
      'Abandoned Cart': {
        WhatsApp: 'Hi {{name}}, you left fresh items in your Elite NonVeg cart! Complete your order now and get free delivery on ₹299+.',
        SMS: 'Elite NonVeg: Your fresh meat cart is waiting! Complete checkout now for fast Hyderabad delivery.',
        EmailSub: 'You left something fresh in your cart — Elite NonVeg',
        EmailBody: 'Hi {{name}},\n\nYour selected cuts are ready for hygienic packing. Complete your order now before your preferred delivery slot fills up!',
      },
      'VIP Loyalty': {
        WhatsApp: '👑 VIP Exclusive for {{name}}: Enjoy ₹150 OFF on orders above ₹799 at Elite NonVeg! Code: *VIP150*',
        SMS: 'Elite NonVeg VIP: Flat Rs.150 OFF on Rs.799+! Use code VIP150 today.',
        EmailSub: 'VIP Reward Inside: ₹150 OFF Your Next Order | Elite NonVeg',
        EmailBody: 'Hi {{name}},\n\nThank you for being a valued Elite NonVeg customer! Enjoy ₹150 OFF on your next order above ₹799 with code VIP150.',
      },
      'Sunday Special': {
        WhatsApp: '🍖 Sunday Biryani & Curry Special! Book Tender Goat Mutton & Farm Chicken early for morning 07:00–12:00 delivery.',
        SMS: 'Elite NonVeg Sunday Special: Book fresh Mutton & Chicken early for morning delivery in Hyderabad!',
        EmailSub: 'Sunday Biryani Special — Fresh Cuts Delivered by Morning',
        EmailBody: 'Hi {{name}},\n\nPre-book your Sunday Mutton Biryani Cuts and Chicken Curry Cuts today to lock in morning delivery.',
      },
      'Seafood Pre-Book': {
        WhatsApp: '🦐 Fresh Harbour Catch! Pre-book Tiger Prawns & Seer Fish (Vanjaram) tonight for 07:00 AM cold-chain delivery.',
        SMS: 'Elite NonVeg: Fresh Prawns & Vanjaram Harbour Catch! Pre-book tonight for 7 AM delivery.',
        EmailSub: 'Fresh Harbour Seafood Pre-Book Open | Elite NonVeg',
        EmailBody: 'Hi {{name}},\n\nOvernight harbour seafood pre-bookings are now open. Cleaned & deveined to order.',
      },
      'Flash Sale (2 Hours)': {
        WhatsApp: '⚡ 2-Hour Flash Sale! Flat 20% OFF on Boneless Chicken & Prawns. Use code *FLASH20* before 6 PM!',
        SMS: 'Elite NonVeg 2-Hr Flash Sale: 20% OFF Boneless Chicken & Prawns! Code FLASH20.',
        EmailSub: '⚡ 2-Hour Flash Sale: 20% OFF Fresh Cuts',
        EmailBody: 'Hi {{name}},\n\nHurry! For the next 2 hours only, get 20% OFF on Boneless Chicken & Prawns with code FLASH20.',
      },
      'Win-Back Dormant': {
        WhatsApp: 'We miss you, {{name}}! Come back to Elite NonVeg & get ₹100 OFF your next order with code *WELCOMEBACK*.',
        SMS: 'Elite NonVeg: We miss you! Get Rs.100 OFF your next order with code WELCOMEBACK.',
        EmailSub: 'We Miss You! ₹100 OFF Your Next Fresh Meat Order',
        EmailBody: 'Hi {{name}},\n\nIt has been a while! Enjoy ₹100 OFF your next order with code WELCOMEBACK.',
      },
      'Combo Launch': {
        WhatsApp: '🎉 New Family Combo: 500g Chicken Curry Cut + 500g Mutton + 12 Country Eggs at ₹699! Order now.',
        SMS: 'Elite NonVeg New Family Combo: Chicken + Mutton + Eggs at Rs.699! Order now.',
        EmailSub: 'New Family Meat Combo at ₹699 | Elite NonVeg',
        EmailBody: 'Hi {{name}},\n\nTry our new Family Non-Veg Combo packed fresh and delivered chilled to your doorstep.',
      },
    };
    const t = templates[goal] || templates['Weekend Offer'];
    if (campChannel === 'Email') {
      setCampSubject(t.EmailSub);
      setCampMessage(t.EmailBody);
    } else if (campChannel === 'SMS') {
      setCampMessage(t.SMS);
    } else {
      setCampMessage(t.WhatsApp);
    }
    notify(`Auto-created ${campChannel} template for "${goal}"`);
  };

  const handleCampaignImageUpload = (idx, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (idx === 'single') {
        setSingleImage(reader.result);
      } else {
        setCarouselImages((prev) => prev.map((img, i) => (i === idx ? reader.result : img)));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBulkUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length <= 1) return notify('No contact rows found in file');
      const parsed = lines.slice(1).map((line, i) => {
        const [name = `Contact ${i + 1}`, phone = '', email = ''] = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        return { name, phone, email };
      });
      setBulkContacts(parsed);
      notify(`Uploaded ${parsed.length} contacts from ${file.name}`);
    };
    reader.readAsText(file);
  };

  const downloadSampleContacts = () => {
    const csv = 'name,phone,email\n"Raghavendra Rao","+91 98490 11223","raghav@example.com"\n"Ananya Reddy","+91 90001 44556","ananya@example.com"';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'campaign-contacts-sample.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded sample contacts CSV');
  };

  const toggleFlow = (id) => {
    setWaFlows((prev) => prev.map((f) => (f.id === id ? { ...f, active: !f.active } : f)));
    notify('Updated WhatsApp automation flow status');
  };

  const addCoupon = async (e) => {
    e.preventDefault();
    const code = newCoupon.code.trim().toUpperCase();
    const value = Number(newCoupon.value);
    if (code.length < 3) return notify('Enter a coupon code of at least 3 letters');
    if (newCoupon.type !== 'FREE_DELIVERY' && !(value > 0)) return notify('Enter the discount amount');
    if (newCoupon.type === 'PERCENTAGE' && value > 100) return notify('A percentage cannot be above 100');
    const title =
      newCoupon.type === 'FREE_DELIVERY' ? 'Free Delivery' : newCoupon.type === 'FIXED' ? `₹${value} OFF` : `${value}% OFF`;
    if (await createCouponOnBackend({ ...newCoupon, code, title })) setNewCoupon(EMPTY_COUPON);
  };

  return (
    <div className="space-y-6">
      {/* Real-Time Marketing & Offers KPI Bar */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-medium text-slate-500">Active Coupons</div>
          <div className="mt-1 text-xl font-bold text-[#0F2B40]">{coupons.filter((c) => c.status === 'Active').length}</div>
          <div className="mt-1 text-[11px] text-emerald-600">Live on checkout</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-medium text-slate-500">Campaigns Sent</div>
          <div className="mt-1 text-xl font-bold text-[#0F2B40]">{campaignReports.reduce((s, r) => s + r.sent, 0)}</div>
          <div className="mt-1 text-[11px] text-slate-500">WhatsApp • Email • SMS</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-medium text-slate-500">Attributed Revenue</div>
          <div className="mt-1 text-xl font-bold text-red-600">₹85,750</div>
          <div className="mt-1 text-[11px] text-slate-500">Last 7 days</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-medium text-slate-500">Saved Templates</div>
          <div className="mt-1 text-xl font-bold text-[#0F2B40]">{savedTemplates.length}</div>
          <div className="mt-1 text-[11px] text-slate-500">Ready to launch</div>
        </div>
      </div>

      {/* Sub-Tab Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'bulk', label: 'Bulk Campaigns' },
          { id: 'gallery', label: 'Templates' },
          { id: 'reports', label: 'Campaign Reports' },
          { id: 'coupons', label: 'Coupons & Offers' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setActiveSubTab(t.id);
              localStorage.setItem('elite_subtab_marketing', t.id);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              activeSubTab === t.id ? 'bg-red-600 text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {/* Bulk Data Upload & Multi-Channel Campaign Builder (Email, SMS, WhatsApp) */}
      {activeSubTab === 'bulk' && (
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0F2B40]">Bulk Data Upload & Multi-Channel Campaigns</h2>
            <p className="text-slate-500">Upload CSV contacts, auto-create Email / SMS / WhatsApp templates, and schedule campaigns.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadSampleContacts}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Sample CSV
            </button>
            <label className="cursor-pointer rounded-lg bg-[#0F2B40] px-3 py-1.5 font-semibold text-white hover:bg-slate-800">
              Upload Contacts CSV ({bulkContacts.length})
              <input type="file" accept=".csv" onChange={handleBulkUpload} className="hidden" />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="font-semibold text-slate-700">Channel</span>
            <select
              value={campChannel}
              onChange={(e) => setCampChannel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium"
            >
              <option value="WhatsApp">WhatsApp</option>
              <option value="SMS">SMS</option>
              <option value="Email">Email</option>
            </select>
          </label>
          <label className="block">
            <span className="font-semibold text-slate-700">Template Name</span>
            <input
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="e.g. Sunday Mutton Blast"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-slate-700">Auto-Create Template Goal</span>
            <div className="mt-1 flex gap-1.5">
              <input
                list="template-goals"
                value={templateGoal}
                onChange={(e) => setTemplateGoal(e.target.value)}
                placeholder="Type or select goal..."
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5"
              />
              <datalist id="template-goals">
                <option value="Weekend Offer" />
                <option value="Abandoned Cart" />
                <option value="VIP Loyalty" />
                <option value="Sunday Special" />
                <option value="Seafood Pre-Book" />
                <option value="Flash Sale (2 Hours)" />
                <option value="Win-Back Dormant" />
                <option value="Combo Launch" />
              </datalist>
              <input
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Custom template name / topic..."
                className="rounded-lg border border-slate-200 px-2.5 py-1.5"
              />
              <button
                type="button"
                onClick={async () => {
                  if (templateName.trim()) {
                    const topic = templateName.trim();
                    const aiText = await generateWithAi({
                      task: 'marketing_template',
                      prompt: `Write a short ${campChannel} promotional message for "${topic}" for Elite NonVeg Hyderabad.`,
                      context: { channel: campChannel, topic },
                    });
                    const body =
                      aiText ||
                      `🔥 ${topic}! Order fresh, hygienically cut chicken, mutton & seafood from Elite NonVeg. 0–4°C cold-chain delivered in 90 mins across Hyderabad!`;
                    setCampSubject(`${topic} — Fresh Delivery in Hyderabad | Elite NonVeg`);
                    setCampMessage(body);
                    setSavedTemplates((prev) => [
                      {
                        id: Date.now(),
                        name: topic,
                        goal: aiText ? 'AI' : 'Standard',
                        channel: campChannel,
                        body,
                      },
                      ...prev,
                    ]);
                    notify(aiText ? `AI wrote "${topic}"` : `AI is not available right now. Standard text used for "${topic}"`);
                  } else {
                    autoCreateTemplate(templateGoal);
                  }
                }}
                className="rounded-lg bg-purple-600 px-3 py-1.5 font-semibold text-white hover:bg-purple-700"
              >
                Auto-Create
              </button>
            </div>
          </label>
          <label className="block">
            <span className="font-semibold text-slate-700">Schedule Date & Time</span>
            <input
              type="datetime-local"
              value={campSchedule}
              onChange={(e) => setCampSchedule(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5"
            />
          </label>
        </div>

        {campChannel === 'Email' && (
          <label className="block">
            <span className="font-semibold text-slate-700">Email Subject</span>
            <input
              value={campSubject}
              onChange={(e) => setCampSubject(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5"
            />
          </label>
        )}

        {(campChannel === 'WhatsApp' || campChannel === 'Email') && (
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">Media Type ({campChannel})</span>
              <div className="flex gap-1.5">
                {['Text Only', 'Single Image', 'Carousel (Multi-Image)'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMediaType(m)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      mediaType === m ? 'bg-[#0F2B40] text-white' : 'border border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {mediaType === 'Single Image' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={singleImage}
                  onChange={(e) => setSingleImage(e.target.value)}
                  placeholder="Single image URL or upload..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                />
                <label className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100">
                  Upload Image
                  <input type="file" accept="image/*" onChange={(e) => handleCampaignImageUpload('single', e)} className="hidden" />
                </label>
                {singleImage && <img src={singleImage} alt="Campaign" className="h-9 w-9 rounded object-cover border border-slate-200" />}
              </div>
            )}

            {mediaType === 'Carousel (Multi-Image)' && (
              <div className="space-y-2">
                {carouselImages.map((img, idx) => (
                  <div key={idx} className="flex flex-wrap items-center gap-2">
                    <span className="w-14 font-semibold text-slate-600">Card {idx + 1}</span>
                    <input
                      value={img}
                      onChange={(e) =>
                        setCarouselImages((prev) => prev.map((item, i) => (i === idx ? e.target.value : item)))
                      }
                      placeholder={`Card ${idx + 1} image URL or upload...`}
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                    />
                    <label className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100">
                      Upload
                      <input type="file" accept="image/*" onChange={(e) => handleCampaignImageUpload(idx, e)} className="hidden" />
                    </label>
                    {img && <img src={img} alt={`Card ${idx + 1}`} className="h-8 w-8 rounded object-cover border border-slate-200" />}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <label className="block">
          <span className="font-semibold text-slate-700">{campChannel} Text Body</span>
          <textarea
            rows={3}
            value={campMessage}
            onChange={(e) => setCampMessage(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              const name = templateName.trim() || `${templateGoal} (${campChannel})`;
              setSavedTemplates((prev) => [
                {
                  id: Date.now(),
                  name,
                  goal: templateGoal,
                  channel: campChannel,
                  subject: campChannel === 'Email' ? campSubject : undefined,
                  body: campMessage,
                },
                ...prev,
              ]);
              notify(`Saved template "${name}"`);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
          >
            + Save as New Template
          </button>
          <button
            type="button"
            onClick={() => {
              const sentCount = bulkContacts.length || 150;
              setCampaignReports((prev) => [
                {
                  id: Date.now(),
                  name: templateName.trim() || templateGoal,
                  channel: campChannel,
                  media: campChannel === 'SMS' ? 'Text Only' : mediaType,
                  sent: sentCount,
                  delivered: sentCount,
                  opened: Math.round(sentCount * 0.72),
                  clicked: Math.round(sentCount * 0.24),
                  revenue: 'Scheduled',
                },
                ...prev,
              ]);
              notify(
                `Scheduled ${campChannel} (${mediaType}) campaign to ${sentCount} contact(s)${
                  campSchedule ? ` at ${campSchedule}` : ' (Immediate)'
                }`
              );
            }}
            className="rounded-lg bg-red-600 px-4 py-1.5 font-semibold text-white hover:bg-red-700"
          >
            Launch / Schedule {campChannel} Campaign
          </button>
        </div>
      </div>
      )}

      {/* Pre-Designed Templates Gallery */}
      {activeSubTab === 'gallery' && (
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0F2B40]">Ready-Designed Templates (Choose or Create)</h3>
          <span className="text-[11px] text-slate-500">{savedTemplates.length} templates</span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {savedTemplates.map((t) => (
            <div key={t.id} className="flex flex-col justify-between rounded-lg border border-slate-200 p-3 hover:border-red-200">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0F2B40]">{t.name}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {t.channel} • {t.goal}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600 line-clamp-2">{t.body}</p>
              </div>
              <div className="mt-2.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setTemplateName(t.name);
                    setTemplateGoal(t.goal);
                    setCampChannel(t.channel);
                    if (t.subject) setCampSubject(t.subject);
                    setCampMessage(t.body);
                    notify(`Loaded template "${t.name}"`);
                  }}
                  className="rounded-md bg-[#0F2B40] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                >
                  Use Template
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      )}

      {/* Campaign Reports */}
      {activeSubTab === 'reports' && (
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0F2B40]">Campaign Reports (Opens, Clicks & Revenue)</h3>
          <span className="text-[11px] text-slate-500">{campaignReports.length} campaigns</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Total Sent', value: campaignReports.reduce((s, r) => s + r.sent, 0) },
            { label: 'Total Opens', value: campaignReports.reduce((s, r) => s + r.opened, 0) },
            { label: 'Total Clicks', value: campaignReports.reduce((s, r) => s + r.clicked, 0) },
            {
              label: 'Avg Click Rate',
              value: `${Math.round(
                (campaignReports.reduce((s, r) => s + r.clicked, 0) /
                  Math.max(1, campaignReports.reduce((s, r) => s + r.sent, 0))) *
                  100
              )}%`,
            },
          ].map((k) => (
            <div key={k.label} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] text-slate-500">{k.label}</div>
              <div className="mt-0.5 text-lg font-bold text-[#0F2B40]">{k.value}</div>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-semibold">Campaign</th>
                <th className="px-3 py-2 font-semibold">Channel</th>
                <th className="px-3 py-2 font-semibold">Media</th>
                <th className="px-3 py-2 font-semibold">Sent</th>
                <th className="px-3 py-2 font-semibold">Delivered</th>
                <th className="px-3 py-2 font-semibold">Opens (%)</th>
                <th className="px-3 py-2 font-semibold">Clicks (CTR)</th>
                <th className="px-3 py-2 font-semibold">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {campaignReports.map((r) => {
                const openPct = r.sent ? Math.round((r.opened / r.sent) * 100) : 0;
                const clickPct = r.sent ? Math.round((r.clicked / r.sent) * 100) : 0;
                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-bold text-[#0F2B40]">{r.name}</td>
                    <td className="px-3 py-2">{r.channel}</td>
                    <td className="px-3 py-2 text-slate-600">{r.media}</td>
                    <td className="px-3 py-2">{r.sent}</td>
                    <td className="px-3 py-2">{r.delivered}</td>
                    <td className="px-3 py-2 font-semibold text-blue-700">{r.opened} ({openPct}%)</td>
                    <td className="px-3 py-2 font-semibold text-purple-700">{r.clicked} ({clickPct}%)</td>
                    <td className="px-3 py-2 font-semibold text-emerald-700">{r.revenue}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Visitor-Based Campaign Scheduler */}
      {visitorDraft && (
        <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 shadow-sm space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-red-900">
              <Calendar className="h-4 w-4" />
              <span>
                Schedule Campaign from Live Visitors: {visitorDraft.label} ({visitorDraft.count} visitor
                {visitorDraft.count > 1 ? 's' : ''})
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('elite_visitor_campaign_draft');
                setVisitorDraft(null);
              }}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
            >
              Dismiss
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <select
              value={campChannel}
              onChange={(e) => setCampChannel(e.target.value)}
              className="rounded-lg border border-red-200 bg-white px-3 py-1.5 font-medium text-slate-800"
            >
              <option>WhatsApp</option>
              <option>SMS</option>
              <option>Push Notification</option>
            </select>
            <input
              type="datetime-local"
              value={campSchedule}
              onChange={(e) => setCampSchedule(e.target.value)}
              className="rounded-lg border border-red-200 bg-white px-3 py-1.5"
            />
            <input
              value={campMessage}
              onChange={(e) => setCampMessage(e.target.value)}
              placeholder="Campaign message..."
              className="sm:col-span-2 rounded-lg border border-red-200 bg-white px-3 py-1.5"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                notify(
                  `Scheduled ${campChannel} campaign for ${visitorDraft.count} visitor(s)${
                    campSchedule ? ` at ${campSchedule}` : ' (Immediate)'
                  }`
                );
                localStorage.removeItem('elite_visitor_campaign_draft');
                setVisitorDraft(null);
              }}
              className="rounded-lg bg-red-600 px-4 py-1.5 font-semibold text-white hover:bg-red-700"
            >
              Schedule Campaign
            </button>
          </div>
        </div>
      )}
      {/* Offer Config & Quiet Hours */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <Tag className="h-4 w-4 text-red-600" />
            <span>Configurable Offers & First-Order Cap</span>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs">
            <div>
              <div className="font-semibold text-[#0F2B40]">First-Order 20% Off</div>
              <div className="text-slate-500">Default cap ₹200 • Auto-applied on verified phone</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Cap ₹</span>
              <input
                type="number"
                value={firstOrderCap}
                onChange={(e) => setFirstOrderCap(Number(e.target.value))}
                className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-right font-bold"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <Calendar className="h-4 w-4 text-blue-600" />
            <span>Rate Limits & Quiet Hours</span>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs">
            <div>
              <div className="font-semibold text-[#0F2B40]">Global Quiet Hours (IST)</div>
              <div className="text-slate-500">Automations pause & stop immediately on opt-out</div>
            </div>
            <input
              value={quietHours}
              onChange={(e) => setQuietHours(e.target.value)}
              className="w-32 rounded border border-slate-200 bg-white px-2 py-1 text-center font-bold"
            />
          </div>
        </div>
      </div>

      {/* v14 WhatsApp Automations & Active Offer Coupons */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <MessageSquare className="h-4 w-4 text-emerald-600" />
            <span>Active WhatsApp Automation Flows</span>
          </div>
          <div className="mt-4 space-y-3">
            {waFlows.map((f) => (
              <div key={f.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#0F2B40]">{f.name}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {f.delay}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Trigger: {f.trigger}</div>
                  <div className="mt-1.5 rounded bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700">&ldquo;{f.template}&rdquo;</div>
                </div>
                <button
                  onClick={() => toggleFlow(f.id)}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-bold ${
                    f.active ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {f.active ? 'ON' : 'OFF'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <GitBranch className="h-4 w-4 text-red-600" />
            <span>Offer Coupons (click the status to pause or resume)</span>
          </div>
          <form onSubmit={addCoupon} className="mt-3 flex flex-wrap gap-2 text-xs">
            <input
              value={newCoupon.code}
              onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })}
              placeholder="Code (e.g. HYD150)"
              aria-label="Coupon code"
              className="flex-1 min-w-[110px] rounded-lg border border-slate-200 px-3 py-1.5"
            />
            <select
              value={newCoupon.type}
              onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value })}
              aria-label="Discount type"
              className="rounded-lg border border-slate-200 px-2 py-1.5"
            >
              <option value="PERCENTAGE">% off</option>
              <option value="FIXED">₹ off</option>
              <option value="FREE_DELIVERY">Free delivery</option>
            </select>
            {[
              ['value', 'Discount', newCoupon.type !== 'FREE_DELIVERY'],
              ['cap', 'Max ₹ off', newCoupon.type === 'PERCENTAGE'],
              ['minCart', 'Min order ₹', true],
            ].map(
              ([field, label, shown]) =>
                shown && (
                  <input
                    key={field}
                    type="number"
                    min="0"
                    value={newCoupon[field]}
                    onChange={(e) => setNewCoupon({ ...newCoupon, [field]: e.target.value })}
                    placeholder={label}
                    aria-label={label}
                    className="w-24 rounded-lg border border-slate-200 px-3 py-1.5"
                  />
                )
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Coupon
            </button>
          </form>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {coupons.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-bold text-[#0F2B40]">{c.code}</span> — {c.discount}
                  <div className="text-[11px] text-slate-500">Min order: ₹{c.minCart}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setCouponActive(c, c.status !== 'Active')}
                  title={c.status === 'Active' ? 'Pause this coupon' : 'Make this coupon live'}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    c.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {c.status}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
