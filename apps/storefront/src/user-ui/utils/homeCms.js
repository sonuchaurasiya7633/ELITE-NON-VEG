/**
 * Puts the cards, steps and slides from the admin panel into the home page. That page is a ready HTML file, so this
 * changes its elements. Texts are always set as text, never as HTML.
 */
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
const icon = (name) => {
  const node = el('i', `fa-solid ${/^fa-[a-z0-9-]+$/.test(name || '') ? name : 'fa-check'}`);
  node.setAttribute('aria-hidden', 'true');
  return node;
};
const setText = (root, selector, text) => {
  const node = root.querySelector(selector);
  if (!node) return;
  node.textContent = text || '';
  node.hidden = !text;
};

const CATEGORY_PHOTOS = {
  prawns: 'explore-prawns.jpg',
  crabs: 'explore-crabs.jpg',
  chicken: 'explore-chicken.jpg',
  mutton: 'explore-mutton.jpg',
  seafood: 'explore-sea-food.jpg',
  fish: 'explore-fresh-water-fish.jpg',
  starters: 'explore-ready-to-cook.jpg',
  pickles: 'explore-pickles.jpg',
};

function showCategories(categories, routeOf) {
  const grid = document.querySelector('.category-circles-grid');
  const shown = categories.filter((c) => c.showOnHomepage !== false);
  if (!grid || shown.length === 0) return;
  const viewAll = grid.querySelector('.cat-circle-card--all');
  const cards = shown.map((category) => {
    const route = routeOf(category.slug);
    const card = el('a', 'cat-circle-card');
    card.href = `/shop/${route}`;
    const frame = el('div', 'cat-circle-img-wrap');
    const photo = el('img');
    const standIn = `/assets/images/${CATEGORY_PHOTOS[route] || 'all-banner.jpg'}`;
    photo.src = category.imageUrl || standIn;
    photo.addEventListener('error', () => (photo.src = standIn), { once: true });
    photo.alt = category.imageAlt || category.name;
    photo.loading = 'lazy';
    frame.append(photo);
    const meta = el('div', 'cat-card-meta');
    meta.append(el('span', 'cat-circle-title', category.name));
    card.append(frame, meta);
    return card;
  });
  grid.replaceChildren(...cards, ...(viewAll ? [viewAll] : []));
}

function showOffers(root, items) {
  const photos = ['.promo-seafood-platter', '.promo-mutton-cutout', '.promo-img', '.promo-wide-products'];
  root.querySelectorAll('.promo-card').forEach((card, i) => {
    const item = items[i];
    if (!item) return;
    setText(card, '.promo-tag', item.badge);
    setText(card, '.promo-title, .promo-big-offer', item.title);
    setText(card, '.promo-teal-sub, .promo-discount-text', item.subtitle);
    const photo = card.querySelector(photos[i]);
    if (photo && item.image && photo.getAttribute('src') !== item.image) photo.src = item.image;
    if (item.url) {
      card.dataset.bannerUrl = item.url;
      card.querySelector('a.c-button')?.setAttribute('href', item.url);
    }
  });
}

function showPoints(root, items) {
  root.querySelector('.why-quality-points')?.replaceChildren(
    ...items.map((item) => {
      const row = el('li');
      const mark = el('span');
      mark.append(icon(item.icon));
      const text = el('div');
      text.append(el('strong', '', item.title));
      if (item.subtitle) text.append(el('small', '', item.subtitle));
      row.append(mark, text);
      return row;
    })
  );
}

function showTrustRow(root, items) {
  root.querySelector('.trust-row')?.replaceChildren(
    ...items.map((item) => {
      const column = el('div', 'trust-col');
      const mark = el('div', 'trust-icon-wrap');
      mark.append(icon(item.icon));
      column.append(mark, el('span', 'trust-title', item.title), el('span', 'trust-sub', item.subtitle));
      return column;
    })
  );
}

function showSteps(root, items) {
  root.querySelectorAll('.order-guide-steps > li').forEach((step, i) => {
    setText(step, 'h3', items[i]?.title);
    setText(step, 'p', items[i]?.subtitle);
  });
}

function showTestimonials(testimonials) {
  const slides = document.getElementById('testimonial-slides');
  if (!slides || testimonials.length === 0) return;
  slides.setAttribute('aria-label', 'What customers say');
  slides.replaceChildren(
    ...testimonials.map((t) => {
      const card = el('div', 'testi-card');
      const user = el('div', 'testi-user');
      const initial = el('div', 'testi-avatar testi-initial', t.customerName.trim()[0]?.toUpperCase());
      initial.setAttribute('aria-hidden', 'true');
      const who = el('div');
      const stars = el('div', 'testi-stars', '★'.repeat(t.rating));
      stars.setAttribute('role', 'img');
      stars.setAttribute('aria-label', `${t.rating} out of 5 stars`);
      who.append(el('strong', '', t.customerName), el('span', '', t.location), stars);
      user.append(initial, who);
      const quote = el('blockquote', 'testi-quote');
      quote.append(el('p', '', t.quote));
      card.append(user, quote);
      return card;
    })
  );
  window.dispatchEvent(new Event('resize')); // The slider counts its pages again
}

function showSlides(items) {
  const slides = items
    .filter((item) => item.image)
    .map((item) => ({ headline: item.title, line1: item.title, line2: item.subtitle || ' ', image: item.image, alt: item.alt || item.title, url: item.url }));
  if (slides.length === 0 || JSON.stringify(slides) === JSON.stringify(window.ELITE_HERO_SLIDES)) return;
  window.ELITE_HERO_SLIDES = slides;
  window.setHeroSlides?.();
}

const DRAW = { special_offers: showOffers, why_choose_elite: showPoints, trust_ribbon: showTrustRow, order_steps: showSteps };

export function showHomeContent(cms, routeOf) {
  if (!cms.loaded) return;
  for (const [key, draw] of Object.entries(DRAW)) {
    const items = cms.sectionsByKey[key]?.config?.items;
    const root = document.querySelector(`[data-cms-key="${key}"]`);
    if (root && items?.length) draw(root, items);
  }
  showSlides(cms.sectionsByKey.hero_banner?.config?.items || []);
  showCategories(cms.categories || [], routeOf);
  showTestimonials(cms.testimonials || []);
}

/** CSS that puts the sections of the home page in the order the admin chose. Empty for the built-in order. */
export function homeOrderCss(cms) {
  if (!cms.pagesBySlug?.home?.metadata?.customOrder) return '';
  const rules = (cms.sectionsByPage.home || [])
    .filter((section) => /^[a-z0-9_]+$/.test(section.key))
    .map((section, i) => {
      const has = `[data-cms-key="${section.key}"]`;
      const places = ['.home-flow > ', '.home-flow > .home-part > '];
      return `${places.flatMap((place) => [`${place}${has}`, `${place}:has(${has})`]).join(',')}{order:${i + 1}}`;
    });
  return `.home-flow{display:flex;flex-direction:column}.home-flow>.home-part{display:contents}.home-flow>*,.home-flow>.home-part>*{width:100%;box-sizing:border-box}${rules.join('')}`;
}
