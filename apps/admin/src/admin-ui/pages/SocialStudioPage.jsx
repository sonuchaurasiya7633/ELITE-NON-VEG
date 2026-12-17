'use client';
import React, { useEffect, useState } from 'react';
import { AlertCircle, Calendar, CheckCircle2, MessageSquare, Share2, Sparkles, TrendingUp } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export default function SocialStudioPage() {
  const { products, notify } = useAdmin();
  const [selectedSku, setSelectedSku] = useState(products[0].id);
  const [platform, setPlatform] = useState('Instagram');
  const [language, setLanguage] = useState('English');
  const [tones, setTones] = useState([
    'Premium & Fresh',
    'Hyderabadi Warm & Local',
    'Urgent & Deal-Driven',
    'Chef / Culinary Expert',
    'Family & Festive',
    'Fitness & High-Protein',
    'Minimal & Clean',
  ]);
  const [tone, setTone] = useState('Premium & Fresh');
  const [newTone, setNewTone] = useState('');
  const [objectives, setObjectives] = useState([
    'Weekend Orders',
    'Seafood Pre-Book',
    'First-Order Offer',
    'Biryani & Sunday Feast',
    'Flash Sale / Discount',
    'New Cut Launch',
    'Protein & Fitness',
    'WhatsApp Reorder',
    'Brand Trust & Hygiene',
  ]);
  const [objective, setObjective] = useState('Weekend Orders');
  const [newObjective, setNewObjective] = useState('');
  const [designStyle, setDesignStyle] = useState('Instagram Brand Red'); // 'Instagram Brand Red' | 'Product Photo Only' | 'Dark Luxury' | 'AI Auto-Design'
  const [hashtags, setHashtags] = useState('#HyderabadFoodie #FreshMeat #EliteNonVeg #ChickenCurryCut');
  const [scheduleTime, setScheduleTime] = useState('19:30');
  const [scheduleDate, setScheduleDate] = useState('2026-12-07');
  const [creativeBg, setCreativeBg] = useState('#D32323');
  const [creativeText, setCreativeText] = useState('#FFFFFF');
  const [creativeHeadline, setCreativeHeadline] = useState('Farm Fresh Chicken Curry Cut');
  const [creativeBadge, setCreativeBadge] = useState('₹165 / 500g');
  const [autoDaily, setAutoDaily] = useState(true);
  const [postMode, setPostMode] = useState('AI');
  const [manualHeadline, setManualHeadline] = useState('');
  const [manualCaption, setManualCaption] = useState('');
  const [customImage, setCustomImage] = useState('');
  const [activeSubTab, setActiveSubTab] = useState(() => localStorage.getItem('elite_subtab_social') || 'studio');
  const [accounts, setAccounts] = useState([
    { id: 'ig', platform: 'Instagram Professional', handle: '@elitenonveg.hyd', connected: true, caps: 'Feed, Reels, Stories, DMs' },
    { id: 'fb', platform: 'Facebook Page', handle: 'Elite Nonveg Hyderabad', connected: true, caps: 'Feed, Carousel, Video, Inbox' },
    { id: 'yt', platform: 'YouTube Channel', handle: 'Elite Nonveg Kitchen', connected: false, caps: 'Shorts, Video' },
    { id: 'gbp', platform: 'Google Business Profile', handle: 'Elite Nonveg — Banjara Hills', connected: true, caps: 'Posts, Offers, Reviews' },
  ]);
  const [postsQueue, setPostsQueue] = useState([
    { id: 101, title: 'Farm Fresh Chicken Curry Cut — ₹165', platform: 'Instagram', date: 'Today 17:30', status: 'Approved' },
    { id: 102, title: 'Sunday Mutton Biryani Cuts — ₹460', platform: 'Facebook', date: 'Tomorrow 10:30', status: 'Pending Review' },
  ]);
  const [inboxMsgs, setInboxMsgs] = useState([
    { id: 1, user: 'Karthik R.', platform: 'Instagram DM', text: 'Do you deliver chicken to Kukatpally 500072?', status: 'Open' },
    { id: 2, user: 'Meena S.', platform: 'Facebook Comment', text: 'Price for 1kg Tiger Prawns?', status: 'Replied' },
  ]);

  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.module === 'social' && e.detail?.tab) {
        setActiveSubTab(e.detail.tab);
      }
    };
    window.addEventListener('elite:setSubTab', handler);
    return () => window.removeEventListener('elite:setSubTab', handler);
  }, []);

  const product = products.find((p) => p.id === selectedSku) || products[0];

  const captionByLang = {
    English: `Fresh ${product.name} (${product.weight}) at just ₹${product.price}! Hygienically cut & delivered across Hyderabad in 90 mins. Order now on Elite Nonveg! #HyderabadFoodie #FreshMeat`,
    Telugu: `హైదరాబాద్‌లో తాజా ${product.name} (${product.weight}) కేవలం ₹${product.price} మాత్రమే! ఇప్పుడే Elite Nonveg లో ఆర్డర్ చేయండి. #Hyderabad #EliteNonveg`,
    Hindi: `हैदराबाद में ताज़ा ${product.name} (${product.weight}) सिर्फ ₹${product.price} में! 90 मिनट में होम डिलीवरी। अभी ऑर्डर करें Elite Nonveg पर!`,
  };

  return (
    <div className="space-y-6">
      {/* Sub-tab bar */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        {[
          { id: 'studio', label: 'AI Content & Product Studio' },
          { id: 'accounts', label: 'Social Accounts' },
          { id: 'calendar', label: 'Content Calendar' },
          { id: 'approvals', label: `Approvals & Publishing (${postsQueue.length})` },
          { id: 'inbox', label: `Social Inbox (${inboxMsgs.filter((m) => m.status === 'Open').length})` },
          { id: 'analytics', label: 'Social Analytics' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveSubTab(t.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeSubTab === t.id ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeSubTab === 'studio' && (
      <>
      {/* v14 Daily Auto-Pilot Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <div className="text-sm font-bold text-[#0F2B40]">Daily Social Auto-Pilot Schedule</div>
          <div className="text-xs text-slate-500">
            Creates 1 creative + verified DB price + local SEO hashtags every day at 10:30 AM for Instagram, Facebook & WhatsApp Status.
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              autoDaily ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
            }`}
          >
            {autoDaily ? '● Daily Auto-Generation ON' : 'Paused'}
          </span>
          <button
            onClick={() => {
              setAutoDaily(!autoDaily);
              notify(autoDaily ? 'Daily Auto-Pilot paused' : 'Daily Auto-Pilot enabled');
            }}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {autoDaily ? 'Pause' : 'Enable'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Studio Builder */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <Sparkles className="h-4 w-4 text-red-600" />
            <span>AI Social Media Post Studio</span>
          </div>
          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
            {['AI', 'Manual'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPostMode(m)}
                className={`rounded-md px-2.5 py-1 ${postMode === m ? 'bg-red-600 text-white' : 'text-slate-600'}`}
              >
                {m === 'AI' ? 'AI Auto' : 'Manual Post'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
          <div>
            <label className="font-semibold text-slate-700">Verified Product (DB Pull)</label>
            <select
              value={selectedSku}
              onChange={(e) => setSelectedSku(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — ₹{p.price}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700">Platform</label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            >
              <option>Instagram</option>
              <option>Facebook</option>
              <option>WhatsApp Status</option>
              <option>Google Business Profile</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            >
              <option>English</option>
              <option>Telugu</option>
              <option>Hindi</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="font-semibold text-slate-700">Objective</label>
            <select
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            >
              {objectives.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
            <div className="flex gap-1.5">
              <input
                value={newObjective}
                onChange={(e) => setNewObjective(e.target.value)}
                placeholder="Add custom objective..."
                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px]"
              />
              <button
                type="button"
                onClick={() => {
                  const val = newObjective.trim();
                  if (!val) return;
                  if (!objectives.includes(val)) setObjectives((prev) => [...prev, val]);
                  setObjective(val);
                  setNewObjective('');
                  notify(`Added objective: ${val}`);
                }}
                className="rounded-lg bg-[#0F2B40] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
              >
                + Add
              </button>
            </div>

            <label className="mt-2 block font-semibold text-slate-700">Tone</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            >
              {tones.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <div className="flex gap-1.5">
              <input
                value={newTone}
                onChange={(e) => setNewTone(e.target.value)}
                placeholder="Add custom tone..."
                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px]"
              />
              <button
                type="button"
                onClick={() => {
                  const val = newTone.trim();
                  if (!val) return;
                  if (!tones.includes(val)) setTones((prev) => [...prev, val]);
                  setTone(val);
                  setNewTone('');
                  notify(`Added tone: ${val}`);
                }}
                className="rounded-lg bg-[#0F2B40] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
              >
                + Add
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3 text-xs">
          <div>
            <label className="font-semibold text-slate-700">Creative Design Style</label>
            <select
              value={designStyle}
              onChange={(e) => setDesignStyle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            >
              <option value="Instagram Brand Red">Instagram Brand Red (#D32323)</option>
              <option value="Product Photo Only">Product Photo Only (Clean Card)</option>
              <option value="Dark Luxury">Dark Luxury Gradient</option>
              <option value="AI Auto-Design">AI Auto-Generate Creative</option>
            </select>
          </div>

          <div>
            <label className="font-semibold text-slate-700">Hashtags (#tags)</label>
            <div className="mt-1 flex gap-1.5">
              <input
                value={hashtags}
                onChange={(e) => setHashtags(e.target.value)}
                placeholder="#HyderabadFoodie #FreshMeat"
                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-2"
              />
              <button
                type="button"
                onClick={() => {
                  setHashtags(`#EliteNonVeg #HyderabadFoodie #${objective.replace(/\s+/g, '')} #FreshDelivery`);
                  notify('Auto-generated hashtags');
                }}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
              >
                AI #
              </button>
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700">Post Date & Time (Best: 7:30 PM)</label>
            <div className="mt-1 flex gap-1.5">
              <input
                type="date"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                className="flex-1 rounded-lg border border-slate-200 px-2 py-1.5"
              />
              <input
                type="time"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className="rounded-lg border border-slate-200 px-2 py-1.5"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Creative Headline</label>
            <input
              value={creativeHeadline}
              onChange={(e) => setCreativeHeadline(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Price / Offer Badge</label>
            <input
              value={creativeBadge}
              onChange={(e) => setCreativeBadge(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Background Color</label>
            <input
              type="color"
              value={creativeBg}
              onChange={(e) => setCreativeBg(e.target.value)}
              className="h-8 w-full cursor-pointer rounded border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Text Color</label>
            <input
              type="color"
              value={creativeText}
              onChange={(e) => setCreativeText(e.target.value)}
              className="h-8 w-full cursor-pointer rounded border border-slate-200 bg-white"
            />
          </div>
        </div>

        {postMode === 'Manual' && (
          <div className="space-y-2.5 text-xs">
            <label className="block">
              <span className="font-semibold text-slate-700">Custom Creative Headline</span>
              <input
                value={manualHeadline}
                onChange={(e) => setManualHeadline(e.target.value)}
                placeholder={`e.g. Fresh ${product.name} — ₹${product.price}`}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-700">Custom Post Content / Caption</span>
              <textarea
                rows={3}
                value={manualCaption}
                onChange={(e) => setManualCaption(e.target.value)}
                placeholder="Write your own post caption & hashtags..."
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={customImage}
                onChange={(e) => setCustomImage(e.target.value)}
                placeholder="Custom creative image URL or upload..."
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-1.5"
              />
              <label className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100">
                Upload
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => setCustomImage(r.result);
                    r.readAsDataURL(f);
                  }}
                  className="hidden"
                />
              </label>
              {customImage && <img src={customImage} alt="Preview" className="h-8 w-8 rounded object-cover border border-slate-200" />}
            </div>
          </div>
        )}

        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 space-y-1">
          <div className="flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="h-4 w-4" /> Policy & DB Guardrails Passed
          </div>
          <div>• Verified Price: ₹{product.price} (Stock: {product.stock} units)</div>
          <div>• No invented offers or restricted medical/food-ad claims</div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => notify(`Draft saved for ${platform} (${language})`)}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Save Draft
          </button>
          <button
            onClick={() => notify(`Submitted ${platform} post for Editorial Approval`)}
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Submit for Editorial Approval
          </button>
        </div>
      </div>

      {/* Live Preview */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <span className="text-sm font-bold text-[#0F2B40]">{platform} Live Preview</span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
            {language} • {tone}
          </span>
        </div>
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-red-600 text-center text-xs font-bold leading-8 text-white">EN</div>
            <div>
              <div className="text-xs font-bold text-[#0F2B40]">Elite Nonveg Hyderabad</div>
              <div className="text-[10px] text-slate-500">Sponsored / {objective}</div>
            </div>
          </div>
          <div className="mt-3 flex h-40 items-center justify-center rounded-lg bg-gradient-to-br from-red-700 to-[#0F2B40] text-center text-white p-4">
            <div>
              <div className="text-xs uppercase tracking-widest text-red-200">{product.category}</div>
              <div className="mt-1 text-lg font-bold">{product.name}</div>
              <div className="mt-1 inline-block rounded-full bg-white px-3 py-0.5 text-xs font-bold text-red-700">
                ₹{product.price} / {product.weight}
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-800">{captionByLang[language]}</p>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
          <AlertCircle className="h-3.5 w-3.5" /> Real publishing requires connected platform APIs & owner authorization.
        </div>
      </div>
    </div>
    </>
    )}

      {activeSubTab === 'accounts' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <Share2 className="h-4 w-4 text-red-600" /> Connected Social Accounts & Capability Matrix
          </div>
          <div className="divide-y divide-slate-100">
            {accounts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="font-bold text-[#0F2B40]">{a.platform} — {a.handle}</div>
                  <div className="text-[11px] text-slate-500">Capabilities: {a.caps}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAccounts((prev) => prev.map((x) => (x.id === a.id ? { ...x, connected: !x.connected } : x)));
                    notify(`${a.platform} ${a.connected ? 'disconnected' : 'connected'}`);
                  }}
                  className={`rounded-lg px-3 py-1 font-semibold ${
                    a.connected ? 'bg-emerald-100 text-emerald-800' : 'bg-[#0F2B40] text-white'
                  }`}
                >
                  {a.connected ? 'Connected' : 'Connect'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubTab === 'calendar' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <Calendar className="h-4 w-4 text-red-600" /> AI Content Calendar
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {postsQueue.map((p) => (
              <div key={p.id} className="rounded-lg border border-slate-200 p-3 space-y-1">
                <div className="flex justify-between font-bold text-[#0F2B40]">
                  <span>{p.platform}</span>
                  <span className="text-red-600">{p.date}</span>
                </div>
                <div>{p.title}</div>
                <div className="text-[11px] text-slate-500">Status: {p.status}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubTab === 'approvals' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
          <h3 className="text-sm font-bold text-[#0F2B40]">Approvals & Publishing Queue</h3>
          <div className="divide-y divide-slate-100">
            {postsQueue.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-bold text-[#0F2B40]">{p.title}</span>{' '}
                  <span className="text-slate-500">• {p.platform} • {p.date}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold">{p.status}</span>
                  {p.status !== 'Published' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPostsQueue((prev) => prev.map((x) => (x.id === p.id ? { ...x, status: 'Published' } : x)));
                        notify(`Published "${p.title}" to ${p.platform}`);
                      }}
                      className="rounded-lg bg-red-600 px-3 py-1 font-semibold text-white hover:bg-red-700"
                    >
                      Approve & Publish
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubTab === 'inbox' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <MessageSquare className="h-4 w-4 text-red-600" /> Social Inbox & Lead Capture
          </div>
          <div className="divide-y divide-slate-100">
            {inboxMsgs.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-bold text-[#0F2B40]">{m.user} <span className="font-normal text-slate-500">({m.platform})</span></div>
                  <div className="text-slate-700">{m.text}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInboxMsgs((prev) => prev.map((x) => (x.id === m.id ? { ...x, status: 'Replied' } : x)));
                    notify(`Sent AI-assisted reply & logged lead for ${m.user}`);
                  }}
                  className="rounded-lg bg-[#0F2B40] px-3 py-1 font-semibold text-white hover:bg-slate-800"
                >
                  {m.status === 'Replied' ? 'Replied ✓' : 'AI Reply + Lead'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubTab === 'analytics' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <TrendingUp className="h-4 w-4 text-emerald-600" /> Social Media Analytics & Attribution
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Total Reach', value: '42.8K' },
              { label: 'Link Clicks', value: '1,940' },
              { label: 'Social Leads', value: '128' },
              { label: 'Attributed Revenue', value: '₹68,400' },
            ].map((k) => (
              <div key={k.label} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] text-slate-500">{k.label}</div>
                <div className="mt-0.5 text-lg font-bold text-[#0F2B40]">{k.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
