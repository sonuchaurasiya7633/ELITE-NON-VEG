'use client';
import React, { useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import { useStore } from '../context/StoreContext';
import { sendEnquiry } from '../utils/enquiry';

export function AboutPage() {
  const { navigate, getCmsSection } = useStore();
  const aboutSec = getCmsSection('about_hero', {
    badge: 'Our Story • Hyderabad',
    title: 'About Elite Non-Veg',
    description:
      'Elite Non-Veg is one of Hyderabad’s most trusted online markets for fresh fish, chicken, mutton, crabs, and prawns at reasonable market prices. Established in 2015, we have grown into a leading Fish Wholesale & Retail destination serving households and kitchens across every corner of Hyderabad.',
    fields: {
      storyHeading: 'Welcome to the World of Fresh, Pure Non-Veg',
      farmHeading: 'Farm to Table, Freshness Guaranteed',
      quoteText: 'Say good-bye to dull dishes and hello to finger-licking freshness. Let us together unlock the key to great food.',
    },
    items: [
      { value: 'Est. 2015', label: 'Hyderabad Heritage', icon: 'fa-award' },
      { value: '0–4°C', label: 'Unbroken Cold Chain', icon: 'fa-snowflake' },
      { value: '100%', label: 'Chemical & Antibiotic Free', icon: 'fa-shield-halved' },
      { value: '45 Min', label: 'Express Doorstep Delivery', icon: 'fa-bolt' },
    ],
  });
  const statsList = Array.isArray(aboutSec.items) && aboutSec.items.length ? aboutSec.items : [];
  return (
    <div className="bg-stone-50">
      <PageBanner cmsKey="about_hero" title={aboutSec.title} crumbs={[{ label: 'About' }]} image="/assets/images/all-banner.jpg" />

      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-8 text-xs">
        {/* Modern Stats & Brand Trust Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statsList.map((stat, idx) => (
            <div
              key={stat.label || stat.title || idx}
              className="bg-gradient-to-br from-[#0b2239] to-[#13385c] text-white rounded-2xl p-4 sm:p-5 shadow-md flex flex-col sm:flex-row items-start sm:items-center gap-2.5 sm:gap-3.5 min-w-0"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/10 text-[#ff4d6d] flex items-center justify-center text-base shrink-0">
                <i className={`fa-solid ${stat.icon || 'fa-award'}`} />
              </div>
              <div className="min-w-0">
                <div className="text-base sm:text-lg font-black tracking-tight whitespace-nowrap">{stat.value || stat.title}</div>
                <div className="text-[11px] text-slate-300 font-semibold leading-snug">{stat.label || stat.subtitle}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Editorial 2-Column Story Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white rounded-3xl border border-stone-200/80 p-6 sm:p-9 space-y-5 shadow-sm">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 text-[#a50034] text-[11px] font-black uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-[#a50034]" />
              {aboutSec.badge}
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-[#0d263a] leading-tight">
              {aboutSec.fields?.storyHeading || 'Welcome to the World of Fresh, Pure Non-Veg'}
            </h2>
            <p className="text-stone-600 leading-relaxed text-sm">
              {aboutSec.description}
            </p>
            <p className="text-stone-600 leading-relaxed text-sm">
              Tired of cutting and cleaning fish, chicken, or mutton at home? Get custom-cut, triple-washed, ready-to-cook pieces prepared to order by our master butchers at affordable rates.
            </p>
            <div className="pt-2 border-t border-stone-100 space-y-3">
              <h3 className="text-base font-black text-[#0d263a]">{aboutSec.fields?.farmHeading || 'Farm to Table, Freshness Guaranteed'}</h3>
              <p className="text-stone-600 leading-relaxed text-sm">
                We partner directly with select quality farms—bypassing local markets and middlemen—to bring you the finest breeds. Every order travels through a single end-to-end 0–4°C cold chain without freezing, added water, antibiotics, or artificial preservatives.
              </p>
              <p className="text-stone-600 leading-relaxed text-sm">
                In today&apos;s busy world, you shouldn&apos;t have to compromise on authenticity or purity. At Elite Non-Veg, we deliver the distinct texture, natural color, and tenderness of farm-fresh meat and 100% chemical-free seafood straight to your doorstep.
              </p>
            </div>
          </div>

          {/* Right Highlight / Quote Column */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-gradient-to-br from-[#a50034] to-[#7a0026] text-white rounded-3xl p-6 sm:p-7 shadow-lg space-y-4">
              <i className="fa-solid fa-quote-left text-2xl text-white/40" />
              <p className="text-base font-extrabold leading-relaxed">
                &ldquo;{aboutSec.fields?.quoteText}&rdquo;
              </p>
              <div className="pt-2 border-t border-white/15 text-[11px] font-bold uppercase tracking-wider text-rose-100">
                Elite Non-Veg Promise • Since 2015
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-stone-200/80 p-6 space-y-3 shadow-sm">
              <h3 className="font-black text-sm text-[#0d263a]">Why Hyderabad Chooses Us</h3>
              <ul className="space-y-2.5 text-stone-600 font-semibold">
                <li className="flex items-start gap-2.5">
                  <i className="fa-solid fa-circle-check text-[#a50034] mt-0.5" />
                  <span>100% Halal &amp; FSSAI-certified hygienic hubs</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <i className="fa-solid fa-circle-check text-[#a50034] mt-0.5" />
                  <span>Zero preservatives, chlorine, or nitrites</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <i className="fa-solid fa-circle-check text-[#a50034] mt-0.5" />
                  <span>Pay only for net weight after cleaning</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Modern CTA Bar */}
        <div className="bg-[#0b2239] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg">
          <div>
            <h3 className="text-lg font-black">Ready to taste real farm-fresh cuts?</h3>
            <p className="text-slate-300 text-xs mt-1">Order chilled chicken, mutton, fish &amp; seafood delivered in 45 minutes.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => navigate('/shop')} className="uiverse-btn uiverse-btn-white px-6 py-3 bg-[#a50034] text-white font-extrabold text-xs">
              Explore Fresh Cuts →
            </button>
            <button type="button" onClick={() => navigate('/contact')} className="uiverse-btn px-6 py-3 bg-white/10 text-white border border-white/20 font-extrabold text-xs">
              Contact Us
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ShippingPolicyPage() {
  const { navigate, getCmsSection } = useStore();
  const sec = getCmsSection('shipping_hero', { items: [] });
  return (
    <div>
      <PageBanner cmsKey="shipping_hero" title="Shipping & Delivery Policy" crumbs={[{ label: 'Shipping & Delivery Policy' }]} image="/assets/images/all-banner.jpg" />
      <CustomCmsSections pageSlug="shipping-policy" className="pt-6" />
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-5 text-sm text-stone-700 leading-relaxed">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-4">
          {Array.isArray(sec.items) && sec.items.length > 0 ? (
            sec.items.map((cl, i) => (
              <React.Fragment key={i}>
                <h2 className="font-black text-xl text-[#0d263a]">{cl.title}</h2>
                <p>{cl.body || cl.subtitle || cl.desc}</p>
              </React.Fragment>
            ))
          ) : (
            <>
              <h2 className="font-black text-xl text-[#0d263a]">1. Same-Day Meat &amp; Starters (Within 180 Minutes)</h2>
              <p>Chicken, mutton, farm eggs, ready-to-cook starters, and homemade pickles are freshly cut after you order and delivered within 180 minutes across serviceable Hyderabad PIN codes (500001–500115).</p>
              <h2 className="font-black text-xl text-[#0d263a] pt-2">2. Seafood Pre-Booking Slots</h2>
              <p>Freshwater fish, sea fish, prawns, and crabs can be ordered daily <strong>before 10:00 PM</strong> for fresh tomorrow morning delivery between <strong>8:00 AM – 12:00 PM</strong>. If the product is available in backend stock, the order is accepted automatically; otherwise it is placed on hold until supply is confirmed.</p>
              <h2 className="font-black text-xl text-[#0d263a] pt-2">3. Delivery Charges</h2>
              <p>Enjoy <strong>FREE Express Delivery</strong> above your area&apos;s free-delivery limit. The delivery fee, free-delivery limit and minimum order for every area are on the <a href="/delivery-zones" className="text-elite-red font-bold">Delivery Zones</a> page.</p>
            </>
          )}
          <button type="button" onClick={() => navigate('/delivery-zones')} className="px-4 py-2 rounded-xl bg-[#a50034] text-white text-xs font-extrabold">
            Check Hyderabad Delivery PINs
          </button>
        </div>
      </div>
    </div>
  );
}

export function RefundPolicyPage() {
  const { navigate, getCmsSection } = useStore();
  const sec = getCmsSection('refund_hero', { items: [] });
  return (
    <div>
      <PageBanner cmsKey="refund_hero" title="Cancellation & Refund Policy" crumbs={[{ label: 'Cancellation & Refund Policy' }]} image="/assets/images/all-banner.jpg" />
      <CustomCmsSections pageSlug="refund-policy" className="pt-6" />
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-5 text-sm text-stone-700 leading-relaxed">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-4">
          {Array.isArray(sec.items) && sec.items.length > 0 ? (
            sec.items.map((cl, i) => (
              <React.Fragment key={i}>
                <h2 className="font-black text-xl text-[#0d263a]">{cl.title}</h2>
                <p>{cl.body || cl.subtitle || cl.desc}</p>
              </React.Fragment>
            ))
          ) : (
            <>
              <h2 className="font-black text-xl text-[#0d263a]">1. Order Cancellation</h2>
              <p>Orders can be cancelled free of charge before custom cutting begins at our Hyderabad hub. Once custom cutting is in progress, cancellations are not permitted.</p>
              <h2 className="font-black text-xl text-[#0d263a] pt-2">2. 100% Freshness &amp; Weight Guarantee</h2>
              <p>If you experience any issue with cut accuracy, weight, packaging, or freshness, contact us within <strong>2 hours of delivery</strong> with your order ID for an immediate replacement or full refund.</p>
              <h2 className="font-black text-xl text-[#0d263a] pt-2">3. Refund Timeline</h2>
              <p>Approved refunds are credited instantly to your <strong>Elite Wallet</strong> or within 3–5 business days to your original UPI / Card / Bank account.</p>
            </>
          )}
          <button type="button" onClick={() => navigate('/contact')} className="px-4 py-2 rounded-xl bg-[#a50034] text-white text-xs font-extrabold">
            Request Support / Refund
          </button>
        </div>
      </div>
    </div>
  );
}

export function FoodSafetyPage() {
  const { getCmsSection } = useStore();
  const sec = getCmsSection('safety_hero', { items: [] });
  return (
    <div>
      <PageBanner cmsKey="safety_hero" title="Food Safety & Hygiene" crumbs={[{ label: 'Food Safety & Hygiene' }]} image="/assets/images/all-banner.jpg" />
      <CustomCmsSections pageSlug="food-safety" className="pt-6" />
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-5 text-sm text-stone-700 leading-relaxed">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-4">
          <h2 className="font-black text-xl text-[#0d263a]">Our Cold-Chain &amp; Hygiene Standards</h2>
          <ul className="space-y-2.5 text-xs sm:text-sm">
            {sec.items.map((item) => (
              <li key={item.title}>
                • <strong>{item.title}:</strong> {item.body}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function HowToOrderPage() {
  const { navigate, getCmsSection } = useStore();
  const sec = getCmsSection('howto_hero', { ctaLabel: 'Start Shopping →', ctaUrl: '/shop' });
  return (
    <div>
      <PageBanner cmsKey="howto_hero" title="How to Order" crumbs={[{ label: 'How to Order' }]} image="/assets/images/all-banner.jpg" />
      <CustomCmsSections pageSlug="how-to-order" className="pt-6" />
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(sec.items || []).map((s, i) => (
            <div key={s.title} className="bg-white rounded-2xl border border-stone-200 p-5 space-y-2 shadow-xs">
              <span className="w-8 h-8 rounded-full bg-[#a50034] text-white font-black text-xs flex items-center justify-center">
                {i + 1}
              </span>
              <h3 className="font-extrabold text-sm text-[#0d263a]">{s.title}</h3>
              <p className="text-xs text-stone-600">{s.subtitle}</p>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => navigate(sec.ctaUrl || '/shop')} className="px-6 py-3 rounded-xl bg-[#a50034] text-white font-extrabold text-xs">
          {sec.ctaLabel || 'Start Shopping →'}
        </button>
      </div>
    </div>
  );
}

export function CareersPage() {
  const { notifyToast } = useStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('Master Cutter / Butcher');
  const [zone, setZone] = useState('Banjara Hills / Jubilee Hills');
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    try {
      await sendEnquiry({ kind: 'JOB', name, phone, topic: department, message: `Area: ${zone}` });
    } catch (err) {
      notifyToast(err.message);
      return;
    }
    setSent(true);
    notifyToast('Application received! Our HR team in Hyderabad will call you shortly.');
    setName('');
    setPhone('');
  };

  return (
    <div>
      <PageBanner cmsKey="careers_hero" title="Careers at Elite Non-Veg" crumbs={[{ label: 'Careers' }]} image="/assets/images/all-banner.jpg" />
      <CustomCmsSections pageSlug="careers" className="pt-6" />
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4 text-xs">
          <div>
            <h2 className="text-xl font-black text-[#0d263a]">We Are Hiring Across All Departments</h2>
            <p className="text-stone-600 leading-relaxed mt-1">
              Join Hyderabad&apos;s freshest 0–4°C cold-chain meat &amp; seafood brand. We have openings across our retail hubs, processing centers, and support teams.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/80">
              <div className="font-black text-[#0d263a]">Master Cutters &amp; Butchers</div>
              <p className="text-stone-600 mt-0.5">Chicken, mutton, fish &amp; prawn cleaning &amp; custom-cut specialists.</p>
            </div>
            <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/80">
              <div className="font-black text-[#0d263a]">Telecallers &amp; Support</div>
              <p className="text-stone-600 mt-0.5">Inbound/outbound order support, customer care &amp; follow-ups.</p>
            </div>
            <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/80">
              <div className="font-black text-[#0d263a]">Delivery Partners</div>
              <p className="text-stone-600 mt-0.5">Ather EV fleet &amp; two-wheeler riders for 45-min Hyderabad delivery.</p>
            </div>
            <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/80">
              <div className="font-black text-[#0d263a]">Packing &amp; Store Ops</div>
              <p className="text-stone-600 mt-0.5">Vacuum packers, hygiene QA staff, cashiers &amp; hub managers.</p>
            </div>
          </div>
          <ul className="space-y-1.5 text-stone-700 font-semibold pt-1">
            <li>• Competitive salary / weekly payouts + performance incentives</li>
            <li>• Hygienic temperature-controlled workspaces &amp; safety gear</li>
            <li>• Flexible morning &amp; evening shifts across Hyderabad hubs</li>
          </ul>
        </div>
        <form onSubmit={submit} className="bg-white rounded-3xl border border-stone-200 p-6 space-y-3 text-xs">
          <h3 className="text-base font-black text-[#0d263a]">Apply for a Role</h3>
          {sent && <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 font-bold">Application submitted! Our HR team will contact you soon.</div>}
          <div className="uiverse-input-group">
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder=" " className="uiverse-input" required />
            <label className="uiverse-label">Full Name *</label>
          </div>
          <div className="uiverse-input-group">
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder=" " className="uiverse-input" required />
            <label className="uiverse-label">Mobile Number *</label>
          </div>
          <select value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white">
            <option>Master Cutter / Butcher</option>
            <option>Telecaller / Customer Support</option>
            <option>Delivery Partner</option>
            <option>Packing &amp; Cold-Chain Staff</option>
            <option>Store / Hub Manager</option>
            <option>Other Department</option>
          </select>
          <select value={zone} onChange={(e) => setZone(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white">
            <option>Banjara Hills / Jubilee Hills</option>
            <option>Madhapur / Gachibowli / Kondapur</option>
            <option>Secunderabad / Begumpet</option>
            <option>Old City / Charminar / Mehdipatnam</option>
          </select>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#a50034] text-white font-extrabold">
            Apply Now
          </button>
        </form>
      </div>
    </div>
  );
}

export function SitemapPage() {
  const { navigate } = useStore();
  const sections = [
    {
      title: 'Shop & Categories',
      links: [
        ['Home', '/'],
        ['All Fresh Cuts', '/shop'],
        ['Chicken', '/shop/chicken'],
        ['Mutton', '/shop/mutton'],
        ['Freshwater Fish', '/shop/fish'],
        ['Sea Foods', '/shop/seafood'],
        ['Prawns', '/shop/prawns'],
        ['Crabs', '/shop/crabs'],
        ['Ready to Cook', '/shop/starters'],
        ['Pickles', '/shop/pickles'],
        ['Eggs', '/shop/eggs'],
        ['Combos', '/shop/combos'],
      ],
    },
    {
      title: 'Customer & Orders',
      links: [
        ['Shopping Cart', '/cart'],
        ['Checkout', '/checkout'],
        ['Track Live Orders', '/orders'],
        ['Login / Sign Up', '/login'],
        ['My Account', '/account'],
        ['Wallet & Offers', '/wallet'],
        ['Elite Prime Membership', '/membership'],
        ['Delivery Zones (Hyderabad)', '/delivery-zones'],
      ],
    },
    {
      title: 'Company & Policies',
      links: [
        ['Contact Us', '/contact'],
        ['Bulk & B2B Orders', '/bulk-orders'],
        ['FAQ', '/faq'],
        ['Blog & Cut Guides', '/guides'],
        ['How to Order', '/how-to-order'],
        ['Food Safety & Hygiene', '/food-safety'],
        ['Shipping & Delivery Policy', '/shipping-policy'],
        ['Cancellation & Refund Policy', '/refund-policy'],
        ['Privacy Policy', '/privacy'],
        ['Terms & Conditions', '/terms'],
        ['Join Our Delivery Team', '/careers'],
      ],
    },
  ];

  return (
    <div>
      <PageBanner title="Sitemap" crumbs={[{ label: 'Sitemap' }]} image="/assets/images/all-banner.jpg" />
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 md:grid-cols-3 gap-6">
        {sections.map((sec) => (
          <div key={sec.title} className="bg-white rounded-3xl border border-stone-200 p-6 space-y-3">
            <h2 className="font-black text-base text-[#0d263a]">{sec.title}</h2>
            <ul className="space-y-1.5 text-xs">
              {sec.links.map(([label, path]) => (
                <li key={path}>
                  <button type="button" onClick={() => navigate(path)} className="text-stone-600 hover:text-[#a50034] font-semibold">
                    → {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ServiceUnavailablePage() {
  const { navigate, setActiveModal } = useStore();
  return (
    <div>
      <PageBanner title="Service Unavailable" crumbs={[{ label: 'Service Unavailable' }]} image="/assets/images/all-banner.jpg" />
      <div className="max-w-xl mx-auto px-4 py-12 text-center">
        <div className="bg-white rounded-3xl border border-stone-200 p-8 space-y-4 shadow-sm">
          <span className="w-14 h-14 mx-auto rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center text-2xl">
            <i className="fa-solid fa-location-dot" aria-hidden="true" />
          </span>
          <h2 className="text-xl font-black text-[#0d263a]">Outside Current Delivery Zone</h2>
          <p className="text-xs text-stone-600 leading-relaxed">
            Ordering is currently active for Hyderabad PIN codes (500001–500115). You can still browse all cuts or enter a serviceable Hyderabad PIN.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button type="button" onClick={() => setActiveModal('location')} className="px-5 py-2.5 rounded-xl bg-[#a50034] text-white text-xs font-extrabold">
              Check Hyderabad PIN
            </button>
            <button type="button" onClick={() => navigate('/shop')} className="px-5 py-2.5 rounded-xl bg-stone-100 text-stone-800 text-xs font-extrabold">
              Browse Catalog
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
