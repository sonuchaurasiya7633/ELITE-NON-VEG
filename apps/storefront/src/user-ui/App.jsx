'use client';
import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { MobileBottomNav, SiteFooter, SiteHeader } from './components/SiteChrome';
import SearchEnhancer from './components/SearchEnhancer';
import CmsLiveHighlights from './components/CmsLiveHighlights';
import RecommendedForYouSection from './components/RecommendedForYouSection';
import SmartDealsSection, { FreshnessAndPrebookSection } from './components/SmartDealsSection';
import FoodTechPreloader from '../components/FoodTechPreloader';
import ExploreMembershipSection from './components/ExploreMembershipSection';
import InfoConsentModals from './components/InfoConsentModals';
import AiAssistantWidget from './components/AiAssistantWidget';
import LocationGateModal from './components/LocationGateModal';
import { CustomCmsSections } from './components/CmsDynamicBlocks';
import QuickAnswers from './components/QuickAnswers';
import { getCategoryRouteSlug } from './components/SiteChrome';
import { homeOrderCss, showHomeContent } from './utils/homeCms';
import { useSeo } from './utils/useSeo';

const ProductConfiguratorModal = lazy(() => import('./components/ProductConfiguratorModal'));
const CheckoutModal = lazy(() => import('./components/CheckoutModal'));
const OrderTrackingModal = lazy(() => import('./components/OrderTrackingModal'));
const AccountModal = lazy(() => import('./components/AccountModal'));
const WalletModal = lazy(() => import('./components/WalletModal'));
const CartDrawer = lazy(() => import('./components/CartDrawer'));

const ShopPage = lazy(() => import('./pages/ShopPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const CartPage = lazy(() => import('./pages/CartPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const OrdersTrackingPage = lazy(() => import('./pages/OrdersTrackingPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const WalletOffersPage = lazy(() => import('./pages/WalletOffersPage'));
const MembershipPage = lazy(() => import('./pages/MembershipPage'));
const DeliveryZonesPage = lazy(() => import('./pages/DeliveryZonesPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const BulkOrdersPage = lazy(() => import('./pages/BulkOrdersPage'));
const BlogPage = lazy(() => import('./pages/BlogPage'));
const BlogArticlePage = lazy(() => import('./pages/BlogArticlePage'));
const AddedPage = lazy(() => import('./pages/AddedPage'));
const NotFoundPage = lazy(() => import('./pages/AddedPage').then((m) => ({ default: m.NotFoundPage })));
const SupportTicketsPage = lazy(() => import('./pages/SupportTicketsPage'));

const AboutPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.AboutPage })));
const ShippingPolicyPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.ShippingPolicyPage })));
const RefundPolicyPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.RefundPolicyPage })));
const FoodSafetyPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.FoodSafetyPage })));
const HowToOrderPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.HowToOrderPage })));
const CareersPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.CareersPage })));
const SitemapPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.SitemapPage })));
const ServiceUnavailablePage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.ServiceUnavailablePage })));

const FaqPage = lazy(() => import('./pages/LegalFaqPages').then((m) => ({ default: m.FaqPage })));
const PrivacyPage = lazy(() => import('./pages/LegalFaqPages').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/LegalFaqPages').then((m) => ({ default: m.TermsPage })));

const scripts = [
  '/js/delivery-pincodes.js',
  '/js/app.js?v=19',
];

/**
 * Memoized legacy homepage container so unrelated React state updates
 * (scroll-to-top, cart badge, toasts, modals) NEVER reset innerHTML and
 * wipe out dynamically populated #bestSellingRow / #fromMenuGrid cards.
 */
const LegacyHomeMarkup = React.memo(function LegacyHomeMarkup({ html }) {
  const markupObj = useMemo(() => ({ __html: html }), [html]);
  return <div className="home-part" dangerouslySetInnerHTML={markupObj} />;
});

let cachedHomeHtml = '';

function StorefrontShell() {
  const { currentPath, navigate, catalogStatus, reloadCatalog, toastMessage, setActiveModal, cms, site } = useStore();
  const seo = useSeo(currentPath);
  const cmsSections = cms?.sectionsByKey || {};
  const [markup, setMarkup] = useState(cachedHomeHtml);
  const [error, setError] = useState('');
  const [showScrollTop, setShowScrollTop] = useState(false);

  // The page has moved: an admin added a redirect for this address
  useEffect(() => {
    if (seo.status === 'redirect') navigate(seo.redirectTo);
  }, [seo, navigate]);

  useEffect(() => {
    if (!markup || currentPath !== '/') return;
    const entries = Object.entries(cmsSections);
    if (!entries.length) return;
    entries.forEach(([key, sec]) => {
      const el = document.querySelector(`[data-cms-key="${key}"]`);
      if (!el) return;
      if (sec.isVisible === false) {
        el.setAttribute('hidden', '');
        el.style.display = 'none';
      } else {
        el.removeAttribute('hidden');
        if (el.style.display === 'none') el.style.display = '';
      }
      if (sec.title) {
        const headingEl = el.querySelector('[data-cms-title]');
        if (headingEl && headingEl.textContent?.trim() !== sec.title.trim()) {
          headingEl.textContent = sec.title.trim();
        }
      }
      if (sec.subtitle) {
        const subEl = el.querySelector('[data-cms-subtitle]');
        if (subEl && subEl.textContent?.trim() !== sec.subtitle.trim()) {
          subEl.textContent = sec.subtitle.trim();
        }
      }
      if (sec.config?.badge) {
        const badgeEl = el.querySelector('[data-cms-badge]');
        if (badgeEl && badgeEl.textContent?.trim() !== sec.config.badge.trim()) {
          badgeEl.textContent = sec.config.badge.trim();
        }
      }
      if (sec.config?.description) {
        const descEl = el.querySelector('[data-cms-desc]');
        if (descEl && descEl.textContent?.trim() !== sec.config.description.trim()) {
          descEl.textContent = sec.config.description.trim();
        }
      }
      if (sec.ctaLabel) {
        const ctaEl = el.querySelector('[data-cms-cta]');
        if (ctaEl) {
          ctaEl.textContent = sec.ctaLabel;
          if (sec.ctaUrl && ctaEl.tagName === 'A') ctaEl.setAttribute('href', sec.ctaUrl);
        }
      }
    });
    showHomeContent(cms, getCategoryRouteSlug);
  }, [cms, cmsSections, markup, currentPath]);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 520);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (cachedHomeHtml) return;
    let cancelled = false;
    async function loadStorefront() {
      try {
        const response = await fetch('/legacy-home-body.html?v=50', { cache: 'no-cache' });
        if (!response.ok) throw new Error('Could not load storefront markup');
        const html = await response.text();
        cachedHomeHtml = html;
        if (!cancelled) setMarkup(html);
      } catch (e) {
        if (!cancelled) setError(e.message);
      }
    }
    loadStorefront();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!markup || currentPath !== '/') return;
    let cancelled = false;
    (async () => {
      for (const src of scripts) {
        if (document.querySelector(`script[data-legacy-src="${src}"]`)) continue;
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = src;
          script.defer = false;
          script.dataset.legacySrc = src;
          script.onload = resolve;
          script.onerror = () => reject(new Error(`Failed to load ${src}`));
          document.body.appendChild(script);
        });
        if (cancelled) return;
      }
      if (typeof window.initializeStorefront === 'function') {
        await window.initializeStorefront();
      }
      // Guarantee Best Selling & From Our Menu grids are populated after mount
      requestAnimationFrame(() => {
        if (typeof window.renderBestSellingCarousel === 'function') {
          const row = document.getElementById('bestSellingRow');
          if (row && row.children.length === 0) window.renderBestSellingCarousel();
        }
        if (typeof window.renderFromMenuProducts === 'function') {
          const grid = document.getElementById('fromMenuGrid');
          if (grid && grid.children.length === 0) window.renderFromMenuProducts();
        }
      });
    })().catch((e) => setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [markup, currentPath]);

  // Intercept legacy .html links on the homepage so they open React dedicated pages smoothly
  useEffect(() => {
    const handleGlobalLinks = (e) => {
      if (e.target.closest('.app-store-badge')) {
        e.preventDefault();
        const prompt = window.__eliteInstallPrompt;
        if (prompt) {
          prompt.prompt();
        } else {
          window.alert('To install Elite Nonveg App: tap browser menu (⋮) → "Install app" or "Add to Home screen".');
        }
        return;
      }
      if (e.target.closest('.btn-partner-join')) {
        e.preventDefault();
        e.stopPropagation();
        setActiveModal('careers');
        return;
      }
      if (e.target.closest('[data-open-schedule]')) {
        e.preventDefault();
        e.stopPropagation();
        navigate('/shop');
        return;
      }
      const heroClick = e.target.closest('[data-hero-banner-click], #heroFoodImage');
      if (heroClick) {
        const slideUrl = document.getElementById('heroFoodImage')?.dataset.url;
        if (slideUrl) {
          e.preventDefault();
          e.stopPropagation();
          navigate(slideUrl);
          return;
        }
        const headline = (document.getElementById('heroHeadline')?.textContent || '').toLowerCase();
        const imgSrc = (document.getElementById('heroFoodImage')?.getAttribute('src') || '').toLowerCase();
        const combined = `${headline} ${imgSrc}`;
        let targetCat = 'seafood';
        if (combined.includes('prawn')) targetCat = 'prawns';
        else if (combined.includes('chicken')) targetCat = 'chicken';
        else if (combined.includes('mutton') || combined.includes('goat')) targetCat = 'mutton';
        else if (combined.includes('crab')) targetCat = 'crabs';
        else if (combined.includes('fish') || combined.includes('pomfret') || combined.includes('seer')) targetCat = 'fish';
        else if (combined.includes('pickle')) targetCat = 'pickles';
        e.preventDefault();
        e.stopPropagation();
        navigate(`/shop/${targetCat}`);
        return;
      }
      const promoBanner = e.target.closest('[data-banner-category]');
      if (promoBanner?.dataset.bannerUrl) {
        e.preventDefault();
        e.stopPropagation();
        navigate(promoBanner.dataset.bannerUrl);
        return;
      }
      if (promoBanner) {
        const bannerCat = promoBanner.getAttribute('data-banner-category');
        if (bannerCat) {
          e.preventDefault();
          e.stopPropagation();
          navigate(`/shop/${encodeURIComponent(bannerCat)}`);
          return;
        }
      }
      const anchor = e.target.closest('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (href === '/blog.html' || href === 'blog.html') {
        e.preventDefault();
        navigate('/guides');
      } else if (href.startsWith('/product/')) {
        e.preventDefault();
        e.stopPropagation();
        navigate(href);
      } else if (href.includes('?category=')) {
        const url = new URL(anchor.href, window.location.origin);
        const cat = url.searchParams.get('category');
        if (cat) {
          e.preventDefault();
          e.stopPropagation();
          navigate(`/?category=${encodeURIComponent(cat)}`);
        }
      } else if (href === '/offers' || href === '/shop' || href.startsWith('/shop/')) {
        e.preventDefault();
        e.stopPropagation();
        navigate(href);
      }
    };
    document.addEventListener('click', handleGlobalLinks, true);
    return () => document.removeEventListener('click', handleGlobalLinks, true);
  }, [navigate, setActiveModal]);

  const { upperMarkup, lowerMarkup, appMarkup, reviewsMarkup } = useMemo(() => {
    if (!markup) return { upperMarkup: '', lowerMarkup: '', appMarkup: '', reviewsMarkup: '' };
    const footerMarker = '<footer class="footer-wrapper"';
    const footerIdx = markup.indexOf(footerMarker);
    const bodyWithoutFooter = footerIdx === -1 ? markup : markup.slice(0, footerIdx);
    const slotMarker = '<!-- SLOT:RECOMMENDED_FOR_YOU -->';
    const appMarker = '<!-- SLOT:BEFORE_MEMBERSHIP_APP -->';
    const reviewsMarker = '<!-- SLOT:BEFORE_FOOTER_REVIEWS -->';
    const slotIdx = bodyWithoutFooter.indexOf(slotMarker);
    if (slotIdx === -1) return { upperMarkup: bodyWithoutFooter, lowerMarkup: '', appMarkup: '', reviewsMarkup: '' };
    const upper = bodyWithoutFooter.slice(0, slotIdx);
    const rest = bodyWithoutFooter.slice(slotIdx + slotMarker.length);
    const reviewsIdx = rest.indexOf(reviewsMarker);
    const beforeReviews = reviewsIdx === -1 ? rest : rest.slice(0, reviewsIdx);
    const reviews = reviewsIdx === -1 ? '' : rest.slice(reviewsIdx + reviewsMarker.length);
    const appIdx = beforeReviews.indexOf(appMarker);
    if (appIdx === -1) {
      return { upperMarkup: upper, lowerMarkup: beforeReviews, appMarkup: '', reviewsMarkup: reviews };
    }
    return {
      upperMarkup: upper,
      lowerMarkup: beforeReviews.slice(0, appIdx),
      appMarkup: beforeReviews.slice(appIdx + appMarker.length),
      reviewsMarkup: reviews,
    };
  }, [markup]);

  const renderDedicatedPage = () => {
    const [pathPart, queryPart = ''] = currentPath.split('?');
    const clean = pathPart.replace(/\/+$/, '') || '/';
    const categoryParam = new URLSearchParams(queryPart).get('category');
    if (clean === '/' && categoryParam) return <ShopPage initialCategory={categoryParam} />;
    if (clean === '/shop') return <ShopPage initialCategory="all" />;
    if (clean.startsWith('/shop/')) return <ShopPage initialCategory={clean.slice(6)} />;
    if (clean.startsWith('/product/')) return <ProductDetailPage productId={clean.slice(9)} />;
    if (clean === '/cart') return <CartPage />;
    if (clean === '/checkout') return <CheckoutPage />;
    if (clean === '/orders' || clean === '/track') return <OrdersTrackingPage />;
    if (clean === '/account') return <AccountPage />;
    if (clean === '/wallet' || clean === '/offers') return <WalletOffersPage />;
    if (clean === '/membership') return <MembershipPage />;
    if (clean === '/delivery-zones') return <DeliveryZonesPage />;
    if (clean === '/about') return <AboutPage />;
    if (clean === '/support' || clean === '/tickets' || clean === '/help') return <SupportTicketsPage />;
    if (clean === '/contact' || clean === '/contact-us') return <ContactPage />;
    if (clean === '/login' || clean === '/signin') return <LoginPage />;
    if (clean === '/signup' || clean === '/register') return <LoginPage initialMode="signup" />;
    if (clean === '/bulk-orders' || clean === '/b2b') return <BulkOrdersPage />;
    if (clean === '/shipping-policy') return <ShippingPolicyPage />;
    if (clean === '/refund-policy') return <RefundPolicyPage />;
    if (clean === '/food-safety') return <FoodSafetyPage />;
    if (clean === '/how-to-order') return <HowToOrderPage />;
    if (clean === '/careers' || clean === '/delivery-team') return <CareersPage />;
    if (clean === '/sitemap') return <SitemapPage />;
    if (clean === '/service-unavailable') return <ServiceUnavailablePage />;
    if (clean === '/blog' || clean === '/guides') return <BlogPage />;
    if (clean.startsWith('/blog/')) return <BlogArticlePage slug={clean.slice(6)} />;
    if (clean === '/faq') return <FaqPage />;
    if (clean === '/privacy') return <PrivacyPage />;
    if (clean === '/terms') return <TermsPage />;
    if (clean === '/') return null;
    const added = cms.pages.find((page) => page.routePath === clean);
    if (added) return <AddedPage page={added} />;
    return ['not_found', 'error'].includes(seo.status) ? <NotFoundPage /> : <FoodTechPreloader compact />;
  };

  const dedicatedPage = renderDedicatedPage();

  const normalizedRoute = String(currentPath || '/').split('?')[0].replace(/\/+$/, '') || '/';
  const isCheckoutRoute = normalizedRoute === '/checkout';
  const isAuthRoute = ['/login', '/signin', '/signup', '/register'].includes(normalizedRoute);
  const isServiceDownRoute = normalizedRoute === '/service-unavailable';
  const isUtilityAppRoute = ['/cart', '/orders', '/track', '/account', '/wallet', '/support', '/tickets', '/help'].includes(
    normalizedRoute
  );

  // Show header, footer, bottom nav, and floating widgets only where appropriate
  const showHeader = !isCheckoutRoute && !isAuthRoute && !isServiceDownRoute;
  const showFooter = !isCheckoutRoute && !isAuthRoute && !isServiceDownRoute && !isUtilityAppRoute;
  const showBottomNav = !isCheckoutRoute && !isAuthRoute && !isServiceDownRoute;
  const showFloatingWidgets = !isCheckoutRoute && !isAuthRoute && !isServiceDownRoute;

  if (error) return <main className="min-h-screen p-8 text-red-700">Storefront loading error: {error}</main>;
  if (!markup && !dedicatedPage) {
    return <FoodTechPreloader />;
  }

  return (
    <div className={`min-h-screen flex flex-col bg-stone-50 ${showBottomNav ? 'pb-[72px] md:pb-0' : ''}`}>
      {dedicatedPage ? (
        <>
          {showHeader && <SiteHeader />}
          <main className="flex-1">
            <Suspense fallback={<FoodTechPreloader compact />}>
              {dedicatedPage}
              <QuickAnswers seo={seo} />
            </Suspense>
          </main>
          {showFooter && <SiteFooter />}
        </>
      ) : (
        <>
          <SiteHeader />
          <style>{homeOrderCss(cms)}</style>
          <div className="home-flow">
            <LegacyHomeMarkup html={upperMarkup} />
            <RecommendedForYouSection cmsSection={cmsSections.recommended_products} />
            {lowerMarkup && <LegacyHomeMarkup html={lowerMarkup} />}
            <FreshnessAndPrebookSection />
            <SmartDealsSection />
            <div className="home-part">
              <CustomCmsSections pageSlug="home" flat />
            </div>
            <CmsLiveHighlights />
            {appMarkup && <LegacyHomeMarkup html={appMarkup} />}
            <ExploreMembershipSection />
            {reviewsMarkup && <LegacyHomeMarkup html={reviewsMarkup} />}
          </div>
          <QuickAnswers seo={seo} />
          <SiteFooter />
        </>
      )}

      {/* Interactive Global Modals & Assistants (Lazy-Loaded for Fast Initial Paint) */}
      <SearchEnhancer />
      <Suspense fallback={null}>
        <ProductConfiguratorModal />
        <CheckoutModal />
        <OrderTrackingModal />
        <AccountModal />
        <WalletModal />
        <CartDrawer />
      </Suspense>
      <InfoConsentModals />
      <LocationGateModal />
      {showFloatingWidgets && <AiAssistantWidget />}
      {showBottomNav && <MobileBottomNav />}

      {/* Smooth Back-to-Top Button */}
      {showFloatingWidgets && showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          title="Back to top"
          className="fixed bottom-[82px] left-3.5 md:bottom-6 md:left-5 z-[1240] w-10 h-10 rounded-full bg-white hover:bg-[#D32323] text-[#0d263a] hover:text-white border border-stone-200 shadow-lg inline-flex items-center justify-center transition-all active:scale-95"
        >
          <i className="fa-solid fa-arrow-up text-xs" />
        </button>
      )}

      {/* Floating WhatsApp Chat Button (Circular with subtle pulse effect) */}
      {showFloatingWidgets && site.whatsapp && (
        <a
          href={`https://wa.me/${String(site.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${site.name}, I would like to enquire about fresh cuts.`)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          title="Chat on WhatsApp"
          className="group fixed bottom-[142px] right-3.5 md:bottom-[86px] md:right-5 z-[1300] w-12 h-12 flex items-center justify-center rounded-full bg-[#25D366] hover:bg-[#1fb857] text-white shadow-[0_10px_28px_rgba(37,211,102,0.38)] border border-white/25 transition-all duration-300 hover:scale-105 active:scale-95"
        >
          <span
            className="pointer-events-none absolute inset-0 rounded-full bg-[#25D366]/45 animate-ping"
            style={{ animationDuration: '2.8s' }}
            aria-hidden="true"
          />
          <i className="fa-brands fa-whatsapp relative z-10 text-2xl leading-none transition-transform duration-300 group-hover:scale-110" aria-hidden="true" />
        </a>
      )}

      {catalogStatus === 'error' && (
        <div
          role="alert"
          className="fixed bottom-[76px] md:bottom-4 inset-x-4 mx-auto max-w-md z-[1600] bg-white text-[#0d263a] px-4 py-3 rounded-2xl shadow-2xl border border-red-200 text-xs font-bold flex items-center justify-between gap-3"
        >
          <span>Products and prices could not be loaded.</span>
          <button type="button" onClick={reloadCatalog} className="px-3 py-1.5 rounded-lg bg-[#D32323] text-white shrink-0">
            Try again
          </button>
        </div>
      )}

      {toastMessage && (
        <div className="fixed top-20 right-4 z-[1600] bg-elite-navy text-white px-4 py-3 rounded-2xl shadow-2xl border border-[#245982] border-l-4 border-l-elite-red text-xs font-bold flex items-center gap-2">
          <i className="fa-solid fa-circle-info text-elite-gold" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App({ onReady }) {
  const [introState, setIntroState] = useState('visible'); // 'visible' | 'fading' | 'done'

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  useEffect(() => {
    try {
      localStorage.removeItem('elite_storefront_blocks');
    } catch {
      // ignore storage errors
    }
    // Snappy entrance fade without blocking interaction
    const fadeTimer = window.setTimeout(() => setIntroState('fading'), 260);
    const doneTimer = window.setTimeout(() => setIntroState('done'), 560);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  return (
    <StoreProvider>
      {introState !== 'done' && <FoodTechPreloader fadingOut={introState === 'fading'} />}
      <StorefrontShell />
    </StoreProvider>
  );
}
