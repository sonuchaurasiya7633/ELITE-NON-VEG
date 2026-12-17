/**
 * ELITE NON-VEG - MODERN STOREFRONT CORE LOGIC
 * Recreating https://elitenonveg.com/ with Screenshot UI Design
 */

// ==========================================
// 1. PRODUCTS (admin catalog, loaded by StoreContext from /api/v1/storefront/catalog)
// ==========================================
let PRODUCTS_DATA = [];

function findCatalogProduct(id) {
  return PRODUCTS_DATA.find(product => product.id === id);
}

function productDetailUrl(id) {
  return "/product/" + encodeURIComponent(id);
}

// ==========================================
// 2. STATE MANAGEMENT
// ==========================================
let cart = [];
let currentLocality = { name: "Banjara Hills", eta: "25 Mins" };
let headerProductQuery = "";
let headerProductCategory = "all";
let headerSearchActive = false;

let HERO_SLIDES = [
  { headline: "Fresh Mutton", line1: "Tender, Farm-Fresh Cuts", line2: "Processed with Strict Hygiene", image: "/assets/images/hero-mutton.png", alt: "Fresh mutton cuts on a serving platter", compositeArt: true, caption: "Tender, Farm-Fresh Cuts Processed with Strict Hygiene" },
  { headline: "Fresh Prawns", line1: "Ocean-Fresh Jumbo Prawns", line2: "Cleaned & Vacuum-Sealed Fresh", image: "/assets/images/hero-prawns.png", alt: "Fresh prawns served with lemon and herbs", compositeArt: true, caption: "Ocean-Fresh Jumbo Prawns Cleaned & Vacuum-Sealed Fresh" },
  { headline: "Fresh Chicken", line1: "Antibiotic-Free Farm Chicken", line2: "Cut Fresh After You Order", image: "/assets/images/hero-chicken.png", alt: "Fresh chicken cuts served with herbs and lemon", compositeArt: true, caption: "Antibiotic-Free Farm Chicken Cut Fresh After You Order" },
  { headline: "Fresh Fish", line1: "Daily Coastal Fish Catch", line2: "Gutted & Chilled at 0–4°C", image: "/assets/images/hero-fish.png", alt: "Fresh fish cuts served with herbs and lemon", compositeArt: true, caption: "Daily Coastal Fish Catch Gutted & Chilled at 0–4°C" },
  { headline: "Authentic Pickles", line1: "Authentic Hyderabadi Pickles", line2: "Homestyle & Preservative-Free", image: "/assets/images/hero-pickles.png", alt: "Assorted chicken, mutton, fish and prawn pickles", compositeArt: true, caption: "Authentic Hyderabadi Pickles Homestyle & Preservative-Free" },
  { headline: "Black Pomfret", line1: "Premium Black Pomfret", line2: "Filleted & Cold-Chain Packed", image: "/assets/images/hero-black-fish.png", alt: "Premium Black Pomfret, filleted and cold-packed", compositeArt: true, caption: "Premium Black Pomfret Filleted & Cold-Chain Packed" },
  { headline: "Ready-to-Cook Favorites", line1: "Chef-Crafted Ready-to-Cook", line2: "Marinated for Instant Cooking", image: "/assets/images/hero-ready-to-cook.png", alt: "Marinated ready-to-cook chicken pieces", compositeArt: true, caption: "Chef-Crafted Ready-to-Cook Marinated for Instant Cooking" },
  { headline: "Fresh Sare Fish", line1: "Fresh Seer & Sare Steaks", line2: "Zero-Compromise Coastal Taste", image: "/assets/images/hero-sarefish.png", alt: "Whole fresh sare fish with fish cuts and lemon", compositeArt: true, caption: "Fresh Seer & Sare Steaks Zero-Compromise Coastal Taste" }
];
/** Uses the slides from the admin panel, when they have loaded. */
function setHeroSlides() {
  if (!window.ELITE_HERO_SLIDES?.length) return;
  HERO_SLIDES = window.ELITE_HERO_SLIDES;
  heroSlidesPreloaded = false;
  if (document.getElementById("heroHeadline")) startHeroSlides();
}
window.setHeroSlides = setHeroSlides;
let currentHeroSlide = 0;
let heroSlideTimer;

// Initialize when DOM is ready
async function initializeStorefront() {
  loadCartFromStorage();
  renderCart();
  if (!document.getElementById("fromMenuGrid")) return;

  if (window.ELITE_HERO_SLIDES?.length) setHeroSlides();
  else startHeroSlides();
  initializeQualityCarousel();
  initializeTestimonialSlider();
  initializeMobileHoverEffects();
  initializeAppShowcase();
  showCatalog();
  window.addEventListener("elite-catalog", showCatalog);
  initializeTodayMenuPhotoSpin();
  startHeroIconCarousel();
  window.addEventListener("popstate", syncCategoryPageFromUrl);
  syncCategoryPageFromUrl();
}

/** Puts the current catalog on the page. Runs again whenever the catalog is loaded or a price changes. */
function showCatalog() {
  PRODUCTS_DATA = Array.isArray(window.ELITE_PRODUCTS) ? window.ELITE_PRODUCTS : [];
  fillProductCards();
  renderTodayMenuFeaturedProduct();
  renderBestSellingCarousel();
  renderFromMenuProducts(...lastMenuView);
}

/** Fills the cards written in legacy-home-body.html with the catalog's price, badges and stock. */
function fillProductCards() {
  if (!PRODUCTS_DATA.length) return;
  document.querySelectorAll("[data-price-of]").forEach(element => {
    const product = findCatalogProduct(element.dataset.priceOf);
    if (product) element.textContent = productPriceFormat.format(product.price);
    else element.closest(".app-mock-item")?.remove();
  });
  document.querySelectorAll("[data-product-id]").forEach(card => {
    const product = findCatalogProduct(card.dataset.productId);
    if (!product) {
      card.remove();
      return;
    }
    card.dataset.menuPrice = product.price;
    card.querySelector(".product-badges")?.remove();
    const badges = card.dataset.productBadges?.split("|") || product.badges;
    card.insertAdjacentHTML("afterbegin", renderProductBadges({ ...product, badges }));
    card.querySelectorAll(".product-price").forEach(element => {
      element.innerHTML = renderProductPrice(product.price, product.regularPrice);
    });
    const button = card.querySelector(".today-add-btn, .seller-showcase-overlay button");
    if (button) {
      button.disabled = !product.inStock;
      button.title = product.inStock ? "" : "Out of stock";
    }
    if (card.querySelector(".product-detail-link, .seller-card-link")) return;
    const link = document.createElement("a");
    link.href = productDetailUrl(product.id);
    const title = card.querySelector(".today-card-title");
    if (title) {
      link.className = "product-detail-link";
      link.textContent = title.textContent.trim();
      title.replaceChildren(link);
    } else {
      link.className = "seller-card-link";
      link.setAttribute("aria-label", product.name);
      card.prepend(link);
    }
  });
}

function escapeFromMenuHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function renderProductBadges(product) {
  const colors = new Map([
    ["top seller", "top-seller"], ["fresh cut", "fresh"], ["premium", "premium"], ["new", "new"]
  ]);
  const labels = Array.isArray(product.badges) ? product.badges : [];
  const badges = [...new Set(labels.filter(label => typeof label === "string").map(label => label.trim()).filter(Boolean))]
    .filter(label => !/^\d+(?:\.\d+)?\s*%\s*(?:off)?$/i.test(label))
    .map(label => `<span class="product-badge product-badge--${colors.get(label.toLowerCase()) || "default"}">${escapeFromMenuHtml(label)}</span>`);
  const price = Number(product.price);
  const regularPrice = Number(product.regularPrice);
  const discount = Number.isFinite(regularPrice) && price > 0 && regularPrice > price
    ? Math.floor((regularPrice - price) * 100 / regularPrice) : 0;
  if (discount > 0) badges.push(`<span class="product-badge product-badge--discount">${discount}% OFF</span>`);
  return badges.length ? `<span class="product-badges">${badges.join("")}</span>` : "";
}

const productPriceFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  trailingZeroDisplay: "stripIfInteger"
});

function renderProductPrice(price, regularPrice) {
  const current = Number(price);
  const regular = Number(regularPrice);
  const previous = Number.isFinite(regular) && current >= 0 && regular > current
    ? `<del class="product-price-regular" aria-label="Regular price ${productPriceFormat.format(regular)}">${productPriceFormat.format(regular)}</del>`
    : "";
  return `<span class="product-price-current">${productPriceFormat.format(current)}</span>${previous}`;
}

let lastMenuView = ["all", false];

function renderFromMenuProducts(category = "all", showEverything = false) {
  lastMenuView = [category, showEverything];
  const grid = document.getElementById("fromMenuGrid");
  if (!grid) return;

  const categoriesByFilter = {
    seafood: ["fish", "prawns", "crabs"],
    hen: ["chicken"],
    goat: ["mutton"],
    "ready-to-cook": ["starters"]
  };
  const source = PRODUCTS_DATA;
  let products = source;
  if (headerSearchActive) {
    const selectedCategory = headerProductCategory;
    products = source.filter(product => {
      const productCategory = product.category?.toLowerCase() || "";
      const productText = `${product.name} ${product.desc} ${product.category} ${product.unit || ""}`.toLowerCase();
      let categoryMatches = selectedCategory === "all";
      if (selectedCategory === "seafood") categoryMatches = ["fish", "prawns", "crabs"].includes(productCategory);
      else if (selectedCategory === "freshwater") categoryMatches = productCategory === "fish" && /fresh\s*water|freshwater/i.test(productText);
      else if (selectedCategory === "eggs") categoryMatches = /egg/i.test(productText);
      else if (selectedCategory !== "all") categoryMatches = productCategory === selectedCategory;
      return categoryMatches && (!headerProductQuery || productText.includes(headerProductQuery));
    });
  } else if (category === "all" && showEverything) {
    products = source;
  } else if (category === "all") {
    const previewOrder = ["fish", "prawns", "crabs", "chicken", "mutton", "pickles"];
    products = previewOrder.map(name => source.find(product => product.category?.toLowerCase() === name)).filter(Boolean);
  } else if (category === "eggs") {
    products = source.filter(product => /egg/i.test(`${product.name} ${product.desc}`));
  } else if (category === "freshwater") {
    products = source.filter(product => product.category?.toLowerCase() === "fish" && /fresh\s*water|freshwater/i.test(`${product.name} ${product.desc}`));
  } else if (["boneless", "coldcuts"].includes(category)) {
    products = source.filter(product => `${product.name} ${product.desc} ${product.category}`.toLowerCase().includes(category));
  } else {
    const categories = categoriesByFilter[category] || [category];
    products = source.filter(product => categories.includes(product.category?.toLowerCase()));
  }

  const filters = document.getElementById("catalogFilters");
  filters.hidden = !document.body.classList.contains("category-page");
  if (!filters.hidden) products = refineCatalog(products, category === "all" ? source : products, category);
  if (!products.length) {
    const message = !source.length
      ? "Loading products…"
      : headerSearchActive ? "No products match this search." : "No items are available in this category right now.";
    grid.innerHTML = `<div class="from-menu-empty">${message}</div>`;
    return;
  }

  const visibleProducts = showEverything ? products : products.slice(0, 6);
  grid.innerHTML = visibleProducts.map(product => {
    const name = escapeFromMenuHtml(product.name);
    const image = escapeFromMenuHtml(product.img);
    const description = escapeFromMenuHtml(product.desc);
    const productCategory = escapeFromMenuHtml(product.category);
    const unit = escapeFromMenuHtml(product.unit || "Fresh");
    const price = Number(product.price) || 0;
    const priceHtml = renderProductPrice(price, product.regularPrice);
    return `<article class="seller-showcase-card" data-category="${productCategory}">
      <div class="seller-showcase-photo"><img src="${image}" alt="${name}" loading="lazy" decoding="async"></div>
      ${renderProductBadges(product)}
      <div class="seller-showcase-info"><h3>${name}</h3><p>${description}</p><small>${unit}</small><span class="product-price">${priceHtml}</span></div>
      ${product.id ? `<a class="seller-card-link" href="${escapeFromMenuHtml(productDetailUrl(product.id))}" aria-label="${name}"></a>` : ""}
      <div class="seller-showcase-overlay"><div aria-hidden="true"><span class="seller-showcase-overlay-name">${name}</span><span class="product-price">${priceHtml}</span></div>
      <div style="display:flex;gap:6px;align-items:center;">
      ${product.id ? `<button type="button" onclick="window.EliteWebsiteUI?.openProductConfigurator?.('${escapeFromMenuHtml(product.id)}')" aria-label="Customize cut for ${name}" title="Customize Cut &amp; Weight" style="width:auto;padding:0 10px;border-radius:999px;font-size:11px;font-weight:700;">Cuts</button>` : ""}
      <button type="button" onclick="addProductToCart('${escapeFromMenuHtml(product.id)}')" ${product.inStock ? "" : 'disabled title="Out of stock"'} aria-label="Add ${name} to cart"><i class="fa-solid fa-cart-plus" aria-hidden="true"></i></button></div></div>
    </article>`;
  }).join("");
}

function addProductToCart(id) {
  const product = findCatalogProduct(id);
  if (!product) {
    showToast("Prices are still loading. Please try again in a moment.");
    return;
  }
  if (!product.inStock) {
    showToast(`${product.name} is out of stock right now.`);
    return;
  }
  quickAddToCart(product.name, product.price, product.img, product.category, {
    id: product.id, sku: product.sku, weight: product.unit, fulfilmentType: product.fulfilmentType
  });
}

function filterFromMenu(category, button, showEverything = false) {
  headerSearchActive = false;
  headerProductQuery = "";
  headerProductCategory = "all";
  const searchInput = document.getElementById("headerProductSearch");
  const searchCategory = document.getElementById("headerSearchCategory");
  if (searchInput) searchInput.value = "";
  if (searchCategory) searchCategory.value = "all";
  button ||= document.querySelector('.from-menu-tab[data-category="all"]');
  document.querySelectorAll(".from-menu-tab").forEach(tab => {
    const active = tab === button;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  renderFromMenuProducts(category, showEverything);
}

function searchProductsFromHeader() {
  const searchInput = document.getElementById("headerProductSearch");
  const categorySelect = document.getElementById("headerSearchCategory");
  headerProductQuery = searchInput?.value.trim().toLowerCase() || "";
  headerProductCategory = categorySelect?.value || "all";
  headerSearchActive = Boolean(headerProductQuery) || headerProductCategory !== "all";

  const selectedTabCategory = headerProductCategory === "freshwater" ? "fish" : headerProductCategory;
  document.querySelectorAll(".from-menu-tab").forEach(tab => {
    const active = headerSearchActive && tab.dataset.category === selectedTabCategory;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  if (!headerSearchActive) {
    const allTab = document.querySelector('.from-menu-tab[data-category="all"]');
    allTab?.classList.add("active");
    allTab?.setAttribute("aria-selected", "true");
  }
  renderFromMenuProducts(new URLSearchParams(location.search).get("category") || "all", true);
}

function showAllFromMenu() {
  openCategoryPage("all");
}

function startHeroIconCarousel() {
  const viewport = document.querySelector(".hero-vector-viewport");
  const track = viewport?.querySelector(".hero-vector-pills");
  if (!viewport || !track || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let intervalId;
  let transitionTimeout;

  const slideNext = () => {
    const firstCard = track.firstElementChild;
    if (!firstCard) return;

    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = firstCard.getBoundingClientRect().width + gap;
    track.style.transition = "transform 420ms ease";
    track.style.transform = `translateX(-${step}px)`;

    window.clearTimeout(transitionTimeout);
    transitionTimeout = window.setTimeout(() => {
      track.style.transition = "none";
      track.appendChild(firstCard);
      track.style.transform = "translateX(0)";
      track.offsetHeight;
      track.style.transition = "";
    }, 440);
  };

  const start = () => {
    window.clearInterval(intervalId);
    intervalId = window.setInterval(slideNext, 2200);
  };
  const pause = () => window.clearInterval(intervalId);

  viewport.addEventListener("mouseenter", pause);
  viewport.addEventListener("mouseleave", start);
  viewport.addEventListener("focusin", pause);
  viewport.addEventListener("focusout", event => {
    if (!viewport.contains(event.relatedTarget)) start();
  });

  start();
}

let heroSlidesPreloaded = false;
let heroSlidePaused = false;

function preloadHeroSlides() {
  if (heroSlidesPreloaded) return;
  heroSlidesPreloaded = true;
  const run = () => {
    HERO_SLIDES.forEach((item, i) => {
      if (i === 0) return;
      const pre = new Image();
      pre.decoding = "async";
      pre.src = item.image;
    });
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(run, { timeout: 1200 });
  } else {
    window.setTimeout(run, 350);
  }
}

function startHeroSlides() {
  showHeroSlide(0);
  preloadHeroSlides();

  const wrap = document.querySelector(".hero-image-wrap");
  if (wrap && !wrap.dataset.hoverBound) {
    wrap.dataset.hoverBound = "true";
    wrap.addEventListener("mouseenter", () => { heroSlidePaused = true; });
    wrap.addEventListener("mouseleave", () => { heroSlidePaused = false; });
  }

  window.clearInterval(heroSlideTimer);
  heroSlideTimer = window.setInterval(() => {
    if (heroSlidePaused || document.hidden) return;
    showHeroSlide((currentHeroSlide + 1) % HERO_SLIDES.length);
  }, 4600);
}

async function showHeroSlide(index) {
  currentHeroSlide = (index + HERO_SLIDES.length) % HERO_SLIDES.length;
  const slide = HERO_SLIDES[currentHeroSlide];
  const headline = document.getElementById("heroHeadline");
  const image = document.getElementById("heroFoodImage");
  if (!headline || !image) return;

  const nextImage = image.cloneNode(false);
  nextImage.classList.remove("hero-food-exiting", "is-entering");
  nextImage.src = slide.image;
  nextImage.alt = slide.alt;
  nextImage.dataset.url = slide.url || "";
  try {
    await nextImage.decode();
  } catch {
    return;
  }
  if (slide !== HERO_SLIDES[currentHeroSlide]) return;

  let slot = headline.querySelector(".hero-headline-slot");
  const previousCaption = slot?.querySelector(".hero-headline-current");
  if (!slot) {
    slot = document.createElement("span");
    slot.className = "hero-headline-slot";
    headline.replaceChildren(slot);
  }
  const nextPair = document.createElement("span");
  nextPair.className = "hero-headline-pair hero-headline-current";
  const l1 = document.createElement("span");
  l1.className = "hero-hl-navy";
  l1.textContent = slide.line1 || slide.headline;
  const l2 = document.createElement("span");
  l2.className = "hero-hl-red";
  l2.textContent = slide.line2 || "Processed with Strict Hygiene";
  nextPair.append(l1, l2);
  slot.append(nextPair);

  const wrap = image.parentElement;
  const backdrop = wrap?.closest(".hero-red-backdrop");

  // Clean up any unfinished exiting clones so rapid switches stay spotless
  if (wrap) {
    wrap.querySelectorAll(".hero-food-exiting").forEach(el => {
      el.getAnimations().forEach(a => a.cancel());
      el.remove();
    });
  }

  image.replaceWith(nextImage);

  if (!previousCaption) {
    return;
  }

  // Trigger synchronized studio spotlight glow & disc breath
  if (backdrop) {
    backdrop.classList.remove("is-switching");
    void backdrop.offsetWidth;
    backdrop.classList.add("is-switching");
  }
  if (wrap) {
    wrap.classList.remove("is-revealing");
    void wrap.offsetWidth;
    wrap.classList.add("is-revealing");
  }

  // Position outgoing dish in the exact same absolute slot as incoming dish (zero layout jump)
  image.removeAttribute("id");
  image.setAttribute("aria-hidden", "true");
  image.classList.add("hero-food-exiting", "is-entering");
  image.getAnimations().forEach(a => a.cancel());
  nextImage.before(image);
  nextImage.classList.add("is-entering");

  const smoothTiming = {
    duration: 850,
    easing: "cubic-bezier(0.37, 0, 0.2, 1)",
    fill: "forwards"
  };

  const exitAnim = image.animate(
    [
      {
        opacity: 1,
        transform: "scale(1)",
        filter: "blur(0px) drop-shadow(0 28px 30px rgba(15, 42, 63, 0.28))"
      },
      {
        opacity: 0,
        transform: "scale(1.035)",
        filter: "blur(5px) drop-shadow(0 24px 26px rgba(15, 42, 63, 0.14))"
      }
    ],
    smoothTiming
  );
  exitAnim.onfinish = () => image.remove();

  const enterAnim = nextImage.animate(
    [
      {
        opacity: 0,
        transform: "scale(0.94)",
        filter: "blur(5px) drop-shadow(0 22px 24px rgba(15, 42, 63, 0.16))"
      },
      {
        opacity: 1,
        transform: "scale(1)",
        filter: "blur(0px) drop-shadow(0 28px 30px rgba(15, 42, 63, 0.28))"
      }
    ],
    {
      duration: 850,
      easing: "cubic-bezier(0.37, 0, 0.2, 1)"
    }
  );
  enterAnim.onfinish = () => {
    nextImage.classList.remove("is-entering");
  };

  // Smooth crossfade for the 2-line editorial headline
  previousCaption.classList.remove("hero-headline-current");
  previousCaption.setAttribute("aria-hidden", "true");
  previousCaption.animate(
    [
      { opacity: 1, transform: "translate3d(0, 0, 0)" },
      { opacity: 0, transform: "translate3d(0, -6px, 0)" }
    ],
    { duration: 520, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" }
  ).onfinish = () => previousCaption.remove();

  nextPair.animate(
    [
      { opacity: 0, transform: "translate3d(0, 8px, 0)" },
      { opacity: 1, transform: "translate3d(0, 0, 0)" }
    ],
    { duration: 760, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
  );
}
// ==========================================
// 3. CART OPERATIONS
// ==========================================
function loadCartFromStorage() {
  try {
    const saved = localStorage.getItem("elite_cart");
    if (saved) {
      cart = JSON.parse(saved);
    }
  } catch (e) {
    cart = [];
  }
}

function saveCartToStorage() {
  try {
    localStorage.setItem("elite_cart", JSON.stringify(cart));
  } catch (e) {
    console.warn("Storage error", e);
  }
}

function syncCartFromReact(nextCart) {
  cart = Array.isArray(nextCart) ? [...nextCart] : [];
  saveCartToStorage();
  renderCart();
}
window.syncCartFromReact = syncCartFromReact;

function quickAddToCart(name, price, img, category = "general", meta = {}) {
  if (window.EliteWebsiteUI?.canOrder && !window.EliteWebsiteUI.canOrder()) {
    showToast("Browse-only mode: Enter a serviceable Hyderabad PIN code to place orders.");
    window.EliteWebsiteUI.openLocation?.();
    return;
  }
  const cut = meta?.cut || null;
  const weight = meta?.weight || meta?.unit || null;
  const existing = cart.find(item => item.name === name && (item.cut || null) === cut && (item.weight || null) === weight);
  if (existing) {
    existing.qty += Number(meta?.qty) || 1;
  } else {
    cart.push({
      id: meta?.id || ("item-" + Date.now()),
      sku: meta?.sku || "",
      name,
      price,
      img,
      category,
      cut,
      weight,
      fulfilmentType: meta?.fulfilmentType || "same_day_meat",
      qty: Number(meta?.qty) || 1
    });
  }
  saveCartToStorage();
  renderCart();
  window.EliteWebsiteUI?.syncCartFromLegacy?.(cart);
  showToast(`Added ${name} to your cart!`);
}

// The cart itself (items, coupon, bill) is shown by the React CartDrawer.
function renderCart() {
  const badge = document.getElementById("cartCountBadge");
  if (badge) badge.textContent = cart.reduce((sum, item) => sum + item.qty, 0);
}

// ==========================================
// 5. DRAWER & MODAL TOGGLES
// ==========================================
function openCartDrawer() {
  window.EliteWebsiteUI?.openCartDrawer?.();
}

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.style.display = "flex";
    setTimeout(() => modal.classList.add("open"), 10);
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove("open");
    setTimeout(() => modal.style.display = "none", 280);
  }
}

function openLocationModal() {
  if (window.EliteWebsiteUI?.openLocation) {
    window.EliteWebsiteUI.openLocation();
    return;
  }
  openModal("locationModal");
  requestAnimationFrame(() => document.getElementById("locationPincode")?.focus());
}

function validateDeliveryPincode(source = "header") {
  const input = document.getElementById(`${source}Pincode`);
  const status = document.getElementById(`${source}PincodeStatus`);
  const pincode = input?.value.trim() || "";
  if (!status) return;

  status.classList.remove("success", "neutral");
  if (!/^\d{6}$/.test(pincode)) {
    status.textContent = "Enter a valid 6-digit PIN code.";
    return;
  }
  if (!HYDERABAD_PINCODES.has(pincode)) {
    status.textContent = "This PIN code is not listed for Hyderabad.";
    return;
  }

  const zone = DELIVERY_PINCODE_ZONES[pincode];
  if (zone) {
    currentLocality = zone;
    status.classList.add("success");
    const headerLoc = document.getElementById("headerLocText");
    if (headerLoc) headerLoc.textContent = zone.name;
    status.textContent = `Delivery zone: ${zone.name}`;
    return;
  }

  status.classList.add("neutral");
  status.textContent = "Valid Hyderabad PIN. Delivery zone needs address confirmation.";
}

function showHeroCategoryProducts(category, clickedCard) {
  document.querySelectorAll(".vector-pill-card.spinning").forEach(card => card.classList.remove("spinning"));
  clickedCard?.classList.add("spinning");
  window.setTimeout(() => clickedCard?.classList.remove("spinning"), 700);

  const results = document.getElementById("heroCategoryResults");
  if (!results) return;
  results.hidden = false;
  results.innerHTML = '<span class="hero-category-loading">Loading fresh cuts…</span>';

  const fallback = {
    fish: { name: "Fresh Fish", img: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=500&q=80" },
    prawns: { name: "Fresh Prawns", img: "https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=500&q=80" },
    crabs: { name: "Fresh Crabs", img: "https://images.unsplash.com/photo-1559737558-2f5a35f4523b?auto=format&fit=crop&w=500&q=80" },
    seafood: { name: "Fresh Sea Food", img: "/assets/images/hero-prawns-platter.jpg" },
    chicken: { name: "Fresh Hen", img: "https://images.squarespace-cdn.com/content/v1/66170b72a097de7cff8e88ee/1720991999000-M6CNR19PJTHC8MHXN0EA/wholechicken.jpg?format=600w" },
    mutton: { name: "Fresh Goat Meat", img: "https://princifoodservices.com/cdn/shop/files/Goat-65_1910a2f3-a57a-4ce1-9fd7-5776a9b3bfaf.webp?v=1762331857&width=600" },
    pickles: { name: "Pickles & Marinades", img: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=500&q=80" },
    starters: { name: "Ready-to-Cook Starters", img: "https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=500&q=80" },
    eggs: { name: "Farm Fresh Eggs", img: "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=500&q=80" },
    combos: { name: "Family Combo", img: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=500&q=80" }
  }[category];
  const products = category === "seafood"
    ? PRODUCTS_DATA.filter(product => ["fish", "prawns", "crabs"].includes(product.category?.toLowerCase()))
    : PRODUCTS_DATA.filter(product => product.category?.toLowerCase() === category);
  const cards = products.length ? products.slice(0, 3) : (fallback ? [fallback] : []);
  const categoryLabel = ({ seafood: "Sea Food", chicken: "Hen", mutton: "Goat" })[category]
    || category.charAt(0).toUpperCase() + category.slice(1);
  results.innerHTML = `
    <div class="hero-category-results-header">
      <div class="hero-category-results-heading">${categoryLabel}</div>
      <button class="hero-category-close" type="button" onclick="closeHeroCategoryProducts()" aria-label="Close category photos" title="Close">&times;</button>
    </div>
    <div class="hero-category-result-list">
      ${cards.map(product => {
        const name = escapeFromMenuHtml(product.name);
        const content = `<img src="${escapeFromMenuHtml(product.img)}" alt="" onerror="this.onerror=null;this.src='${fallback?.img || ""}'"><span class="hero-category-result-name">${name}</span>${renderProductBadges(product)}`;
        return product.id
          ? `<a class="hero-category-result-card" href="${escapeFromMenuHtml(productDetailUrl(product.id))}">${content}</a>`
          : `<div class="hero-category-result-card">${content}</div>`;
      }).join("")}
      <button class="hero-category-view-all" type="button" onclick="filterByCategory('${category}')">View all</button>
    </div>`;
}

function closeHeroCategoryProducts() {
  const results = document.getElementById("heroCategoryResults");
  if (!results) return;
  results.hidden = true;
  results.innerHTML = "";
  document.querySelectorAll(".vector-pill-card.spinning").forEach(card => card.classList.remove("spinning"));
}

function navigateHeroCategory(category, clickedCard) {
  document.querySelectorAll(".vector-pill-card.spinning").forEach(card => card.classList.remove("spinning"));
  clickedCard?.classList.add("spinning");
  window.setTimeout(() => clickedCard?.classList.remove("spinning"), 700);
  filterByCategory(category);
}
function openPartnerModal() { openModal("partnerModal"); }
function openUserModal() {
  if (window.EliteWebsiteUI?.openAccount) {
    window.EliteWebsiteUI.openAccount("profile");
    return;
  }
  showToast("Account signed in as Guest (Hyderabad Customer).");
}

function openWalletModal() {
  if (window.EliteWebsiteUI?.openWallet) {
    window.EliteWebsiteUI.openWallet();
    return;
  }
  showToast("Wallet balance and transaction history are not available yet.");
}

function openFaqModal() {
  if (window.EliteWebsiteUI?.openFaq) {
    window.EliteWebsiteUI.openFaq();
    return;
  }
  showToast("FAQ: We deliver 100% halal meat, vacuum-packed, in 30 minutes!");
}
function openPrivacyModal() {
  if (window.EliteWebsiteUI?.openPrivacy) {
    window.EliteWebsiteUI.openPrivacy();
    return;
  }
  showToast("Privacy: Elite Non-Veg strictly adheres to data protection guidelines.");
}
function openTermsModal() {
  if (window.EliteWebsiteUI?.openTerms) {
    window.EliteWebsiteUI.openTerms();
    return;
  }
  showToast("Terms: All cuts are subject to daily dawn batch quality inspection.");
}

// ==========================================
// 6. CHECKOUT STEPS LOGIC
// ==========================================
function openCheckoutModal() {
  if (window.EliteWebsiteUI?.canOrder && !window.EliteWebsiteUI.canOrder()) {
    showToast("Ordering is disabled outside Hyderabad. Enter your PIN code to continue.");
    window.EliteWebsiteUI.openLocation?.();
    return;
  }
  if (cart.length === 0) {
    showToast("Please add at least one cut to your cart first!");
    return;
  }
  window.EliteWebsiteUI?.openCheckout?.();
}

// ==========================================
// 7. CATEGORY NAVIGATION
// ==========================================
const CATEGORY_PAGE_TITLES = { all: "All Products", seafood: "Sea Food", freshwater: "Freshwater Fish", fish: "Freshwater Fish", prawns: "Prawns", crabs: "Crabs", chicken: "Chicken", mutton: "Mutton", pickles: "Pickles", starters: "Ready to Cook", eggs: "Eggs", combos: "Combos", exotic: "Duck & Quails", boneless: "Boneless", coldcuts: "Cold Cuts" };

function filterByCategory(cat) {
  const category = String(cat || "all").toLowerCase();
  if (Object.prototype.hasOwnProperty.call(CATEGORY_PAGE_TITLES, category)) openCategoryPage(category);
}

function categoryPageTitle(category) {
  return CATEGORY_PAGE_TITLES[category] || "Products";
}

function openCategoryLink(event, category) {
  if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1)) return;
  event?.preventDefault();
  openCategoryPage(category);
}

function openCategoryPage(category) {
  if (!Object.prototype.hasOwnProperty.call(CATEGORY_PAGE_TITLES, category)) return;
  const url = new URL(window.location.href);
  url.hash = "";
  url.searchParams.delete("q");
  url.searchParams.set("category", category);
  window.history.pushState({ category }, "", url);
  renderCategoryPage(category);
}

function renderCategoryPage(category) {
  const title = categoryPageTitle(category);
  document.body.classList.add("category-page");
  document.getElementById("categoryPageTitle").textContent = title;
  document.getElementById("shopCrumbTitle").textContent = title;
  const tab = Array.from(document.querySelectorAll(".from-menu-tab")).find(item => item.dataset.category === category || (category === "freshwater" && item.dataset.category === "fish"));
  filterFromMenu(category, tab, true);
  document.getElementById("from-our-menu")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function syncCategoryPageFromUrl() {
  const category = new URLSearchParams(window.location.search).get("category")?.toLowerCase();
  if (category && Object.prototype.hasOwnProperty.call(CATEGORY_PAGE_TITLES, category)) {
    renderCategoryPage(category);
    const query = new URLSearchParams(location.search).get("q");
    if (query) {
      document.getElementById("headerProductSearch").value = query;
      document.getElementById("headerSearchCategory").value = category;
      searchProductsFromHeader();
    }
    return;
  }
  document.body.classList.remove("category-page");
}

function returnToCategoryCarousel() {
  const url = new URL(window.location.href);
  url.searchParams.delete("category");
  window.history.pushState({}, "", url);
  syncCategoryPageFromUrl();
  document.getElementById("categories")?.scrollIntoView({ behavior: "smooth", block: "start" });
}
function scrollToCategories() {
  const url = new URL(window.location.href);
  url.searchParams.delete("category");
  if (document.body.classList.contains("category-page")) window.history.pushState({}, "", url);
  syncCategoryPageFromUrl();
  document.getElementById("categories")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function scrollToMenu() {
  const el = document.getElementById("today-menu");
  if (el) el.scrollIntoView({ behavior: "smooth" });
}

function scrollBestSelling(direction) {
  const row = document.getElementById("bestSellingRow");
  const page = row?.querySelector(".best-selling-page");
  if (!row || !page) return;
  row.scrollBy({ left: direction * page.getBoundingClientRect().width, behavior: "smooth" });
}

// ==========================================
// 9. LOCALITY SELECTOR
// ==========================================
function selectLocality(name, eta) {
  currentLocality = { name, eta };
  const headerLoc = document.getElementById("headerLocText");
  if (headerLoc) headerLoc.textContent = name;
  closeModal("locationModal");
  showToast(`Delivery location set to ${name}`);
}

// ==========================================
// 10. FORMS HANDLING
// ==========================================
function handlePartnerSubmit(e) {
  e.preventDefault();
  closeModal("partnerModal");
  showToast("🎉 Thank you for applying! Our fleet operations team will call you within 2 hours.");
}

function handleNewsletter(e) {
  e.preventDefault();
  const email = document.getElementById("nlEmail")?.value;
  showToast(`Subscribed ${email} to weekly Sunday meat offers!`);
  document.getElementById("nlEmail").value = "";
}

function toggleMobileNav() {
  const nav = document.getElementById("navLinks");
  if (!nav) return;
  const isOpen = nav.classList.toggle("is-mobile-open");
  document.querySelector(".mobile-menu-btn")?.setAttribute("aria-expanded", String(isOpen));
}

function toggleFishDropdown(event) {
  event?.stopPropagation();
  const dropdown = document.getElementById("fishNavDropdown");
  if (!dropdown) return;
  const isOpen = dropdown.classList.toggle("is-open");
  dropdown.querySelector(".nav-dropdown-toggle")?.setAttribute("aria-expanded", String(isOpen));
}

function navigateHeaderCategory(category, event) {
  if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1)) return;
  event?.preventDefault();
  openCategoryPage(category === "freshwater" ? "freshwater" : category);
  document.getElementById("fishNavDropdown")?.classList.remove("is-open");
  document.querySelector('#fishNavDropdown .nav-dropdown-toggle')?.setAttribute("aria-expanded", "false");
  const nav = document.getElementById("navLinks");
  if (window.matchMedia("(max-width: 1024px)").matches && nav) {
    nav.classList.remove("is-mobile-open");
    document.querySelector(".mobile-menu-btn")?.setAttribute("aria-expanded", "false");
  }
}

// ==========================================
// 11. TOAST NOTIFICATIONS
// ==========================================
function showToast(message) {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `<i class="fa-solid fa-circle-info text-red"></i> <span>${message}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function renderBestSellingCarousel() {
  const row = document.getElementById("bestSellingRow");
  if (!row) return;

  const source = PRODUCTS_DATA;
  const priority = ["p2", "p1", "p4", "p3"].map(findCatalogProduct).filter(Boolean);
  const products = [...priority, ...source.filter(product => !priority.includes(product))].slice(0, 12);
  const escape = escapeFromMenuHtml;
  const pages = [];

  for (let start = 0; start < products.length; start += 6) {
    const pageProducts = products.slice(start, start + 6);
    const cards = pageProducts.map(product => {
      const name = escape(product.name);
      const image = escape(product.img);
      const price = Number(product.price) || 0;
      const subtitle = escape(product.desc || `${product.category || "Fresh cuts"} • ${product.unit || "Fresh"}`);
      return `<article class="best-pill-card">
        <img src="${image}" alt="${name}" class="pill-thumb" loading="lazy" decoding="async">
        <div class="pill-info">
          <h4 class="pill-title">${product.id ? productLinkHtml(product.id, name) : name}</h4>
          <span class="pill-sub">${subtitle}</span>
          ${renderProductBadges(product)}
          <span class="pill-price product-price">${renderProductPrice(price, product.regularPrice)}</span>
        </div>
        <button type="button" class="pill-add-btn" onclick="addProductToCart('${escape(product.id)}')" ${product.inStock ? "" : 'disabled title="Out of stock"'} aria-label="Add ${name} to cart">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
        </button>
      </article>`;
    }).join("");
    pages.push(`<div class="best-selling-page" aria-label="Best Selling products ${pages.length + 1}">${cards}</div>`);
  }

  row.innerHTML = pages.join("");
}

function switchShowcaseTab(tabKey) {
  const section = document.getElementById("ready-to-cook-pickles");
  if (!section) return;
  const tabs = section.querySelectorAll("[data-showcase-tab]");
  const panels = section.querySelectorAll("[data-showcase-panel]");
  const viewAllLink = document.getElementById("showcaseViewAllLink");

  tabs.forEach((btn) => {
    const active = btn.dataset.showcaseTab === tabKey;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
    if (active && viewAllLink && btn.dataset.viewAll) {
      viewAllLink.setAttribute("href", btn.dataset.viewAll);
    }
  });

  panels.forEach((panel) => {
    const active = panel.dataset.showcasePanel === tabKey;
    panel.hidden = !active;
    panel.classList.toggle("is-active-panel", active);
    if (active) panel.scrollLeft = 0;
  });
}

function scrollSellerShowcase(direction = 1, containerId) {
  let targetId = containerId;
  if (!targetId) {
    const activePanel = document.querySelector("#ready-to-cook-pickles [data-showcase-panel]:not([hidden])");
    targetId = activePanel?.id || "seller-showcase-slides";
  }
  const target = document.getElementById(targetId) ? targetId : "seller-showcase-slides";
  scrollProductCarousel(target, ".seller-showcase-card", direction);
}

function scrollProductCarousel(id, cardSelector, direction) {
  const row = document.getElementById(id);
  if (!row) return;
  const end = row.scrollWidth - row.clientWidth;
  if (end <= 1) return;
  const firstCard = row.querySelector(cardSelector);
  if (!firstCard) return;
  const gap = Number.parseFloat(getComputedStyle(row).columnGap) || 0;
  const step = firstCard.getBoundingClientRect().width + gap;
  if (direction > 0 && row.scrollLeft >= end - 8) row.scrollTo({ left: 0 });
  else if (direction < 0 && row.scrollLeft <= 8) row.scrollTo({ left: end });
  else row.scrollBy({ left: direction * step });
}

function initializeQualityCarousel() {
  const slides = document.getElementById("quality-slides");
  if (!slides) return;
  const dots = slides.parentElement.querySelectorAll(".why-quality-pagination button");

  dots.forEach((dot, index) => {
    dot.addEventListener("click", () => slides.scrollTo({ left: index * slides.clientWidth }));
  });
  slides.addEventListener("scroll", () => {
    if (!slides.clientWidth) return;
    const current = Math.round(slides.scrollLeft / slides.clientWidth);
    dots.forEach((dot, index) => dot.setAttribute("aria-current", String(index === current)));
  }, { passive: true });
}

function initializeMobileHoverEffects() {
  const bindGroupTap = (selector) => {
    const items = Array.from(document.querySelectorAll(selector));
    if (!items.length) return items;
    items.forEach((el) => {
      if (el.dataset.touchBound === "1") return;
      el.dataset.touchBound = "1";
      el.addEventListener("click", () => {
        const wasActive = el.classList.contains("is-touch-active");
        items.forEach((item) => item.classList.remove("is-touch-active"));
        if (!wasActive) el.classList.add("is-touch-active");
      }, { passive: true });
    });
    return items;
  };

  const orderSteps = bindGroupTap(".order-guide-steps li");
  bindGroupTap(".why-quality-points li");
  bindGroupTap(".trust-col");
  bindGroupTap(".why-order-card");

  // Auto-highlight the centered "How to Order" step while scrolling on mobile/touchscreens
  if (orderSteps.length && "IntersectionObserver" in window && window.matchMedia("(max-width: 900px)").matches) {
    const observer = new IntersectionObserver((entries) => {
      let best = null;
      for (const entry of entries) {
        if (entry.isIntersecting && (!best || entry.intersectionRatio > best.intersectionRatio)) {
          best = entry;
        }
      }
      if (best && best.target) {
        orderSteps.forEach((step) => step.classList.remove("is-touch-active"));
        best.target.classList.add("is-touch-active");
      }
    }, { rootMargin: "-32% 0px -38% 0px", threshold: [0.25, 0.5, 0.75] });
    orderSteps.forEach((step) => observer.observe(step));
  }
}

function initializeAppShowcase() {
  const banner = document.querySelector(".app-showcase-pro");
  if (!banner || banner.dataset.appInit === "1") return;
  banner.dataset.appInit = "1";

  const tabs = banner.querySelectorAll(".app-feature-tab");
  const feedback = document.getElementById("appDownloadFeedback");
  const cartBadge = document.getElementById("appMockCartCount");

  const setTab = (mode) => {
    banner.setAttribute("data-app-tab", mode);
    tabs.forEach((btn) => {
      const active = btn.dataset.appPreview === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  };

  tabs.forEach((btn) => {
    btn.addEventListener("click", () => setTab(btn.dataset.appPreview || "shop"));
  });

  // Clicking either phone mockup brings it smoothly to the front
  const shopPhone = banner.querySelector(".app-phone-shop");
  const trackPhone = banner.querySelector(".app-phone-tracking");
  if (shopPhone) {
    shopPhone.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      if (banner.getAttribute("data-app-tab") === "track") setTab("shop");
    });
  }
  if (trackPhone) {
    trackPhone.addEventListener("click", () => setTab("track"));
  }

  // Interactive mini "+ Add" buttons inside phone preview
  banner.querySelectorAll(".app-mock-add").forEach((addBtn) => {
    addBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      addBtn.classList.add("is-added");
      addBtn.textContent = "✓";
      if (cartBadge) cartBadge.textContent = String((parseInt(cartBadge.textContent || "2", 10) || 2) + 1);
      setTimeout(() => {
        addBtn.classList.remove("is-added");
        addBtn.textContent = "+";
      }, 1200);
    });
  });

  // One-click coupon copy inside Rewards phone view
  const copyBtn = banner.querySelector(".app-mock-copy-btn");
  if (copyBtn) {
    copyBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const code = copyBtn.dataset.copyCode || "NEW20";
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).catch(() => {});
      copyBtn.textContent = "Copied!";
      if (feedback) feedback.textContent = "Coupon " + code + " copied — apply at checkout for 20% OFF!";
      setTimeout(() => { copyBtn.textContent = code; }, 1800);
    });
  }

  // Primary PWA Install button triggers native install or guidance
  const pwaBtn = document.getElementById("appSectionPwaBtn");
  if (pwaBtn) {
    pwaBtn.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("elite-open-pwa-install"));
      const navInstallBtn = document.querySelector("[data-pwa-install-trigger], button[aria-label*='Install']");
      if (navInstallBtn && navInstallBtn !== pwaBtn) {
        navInstallBtn.click();
      } else if (feedback) {
        feedback.textContent = "Tap your browser menu → 'Add to Home Screen' / 'Install App' for instant 1-tap access!";
      }
    });
  }

  // Store platform buttons give friendly instant status
  banner.querySelectorAll(".app-store-btn-pro").forEach((storeBtn) => {
    storeBtn.addEventListener("click", () => {
      const platform = storeBtn.dataset.storePlatform || "Store";
      if (feedback) {
        feedback.textContent = platform + " native listing launching soon — use 'Install Elite App' now for the full instant app!";
      }
    });
  });
}

function initializeTestimonialSlider() {
  const slides = document.getElementById("testimonial-slides");
  if (!slides || slides.children.length < 2) return;

  const controls = slides.nextElementSibling;
  let pageOffsets = [];

  function updateControls() {
    let currentPage = 0;
    pageOffsets.forEach((offset, index) => {
      if (Math.abs(slides.scrollLeft - offset) < Math.abs(slides.scrollLeft - pageOffsets[currentPage])) {
        currentPage = index;
      }
    });
    Array.from(controls.children).forEach((dot, index) => {
      dot.setAttribute("aria-current", String(index === currentPage));
    });
  }

  function updatePages() {
    const cardsPerPage = Number(getComputedStyle(slides).getPropertyValue("--testi-visible")) || 1;
    const end = slides.scrollWidth - slides.clientWidth;
    const firstLeft = slides.firstElementChild.offsetLeft;
    const count = Math.ceil(slides.children.length / cardsPerPage);
    pageOffsets = Array.from({ length: count }, (_, index) => {
      return Math.min(end, slides.children[index * cardsPerPage].offsetLeft - firstLeft);
    });

    if (controls.children.length !== count) {
      controls.replaceChildren(...pageOffsets.map((_, index) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.setAttribute("aria-label", `Show testimonial page ${index + 1}`);
        dot.setAttribute("aria-controls", slides.id);
        dot.addEventListener("click", () => slides.scrollTo({ left: pageOffsets[index] }));
        return dot;
      }));
    }
    updateControls();
  }

  slides.addEventListener("scroll", updateControls, { passive: true });
  window.addEventListener("resize", updatePages);
  updatePages();
}

function renderTodayMenuFeaturedProduct() {
  const grid = document.getElementById("today-menu-slides");
  const product = findCatalogProduct("p2");
  if (!grid || !product) return;

  // Deduplicate: remove any previously injected featured card or duplicate titles
  const targetTitle = String(product.name || "").trim().toLowerCase();
  grid.querySelectorAll('.today-card[data-featured-today-id="p2"]').forEach(el => el.remove());
  const seenTitles = new Set();
  grid.querySelectorAll(".today-card").forEach(card => {
    const t = (card.querySelector(".today-card-title")?.textContent || "").trim().toLowerCase();
    if (!t) return;
    if (seenTitles.has(t) || t === targetTitle) {
      card.remove();
    } else {
      seenTitles.add(t);
    }
  });

  const name = escapeFromMenuHtml(product.name);
  const category = escapeFromMenuHtml(product.category);
  const image = escapeFromMenuHtml(product.img);
  const desc = escapeFromMenuHtml(
    product.desc || "100% tender, skinless, trimmed lean fillets ideal for grilled chicken, curries and tikkas."
  );
  const price = Number(product.price);
  if (!Number.isFinite(price) || price < 0) return;

  grid.insertAdjacentHTML("afterbegin", `<article class="today-card" data-featured-today-id="p2" data-menu-category="${category}" data-menu-price="${price}">
    ${renderProductBadges(product)}
    <div class="today-card-img"><img src="${image}" alt="" loading="lazy" decoding="async"></div>
    <h4 class="today-card-title">${name}</h4>
    <p class="today-card-desc">${desc}</p>
    <div class="today-card-footer">
      <span class="today-price product-price">${renderProductPrice(price, product.regularPrice)}</span>
      <button type="button" class="today-add-btn" onclick="addProductToCart('p2')" ${product.inStock ? "" : 'disabled title="Out of stock"'} aria-label="Add ${name} to cart"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add To Cart</button>
    </div>
  </article>`);
}

function animateTodayCards(cards) {
  cards.forEach(card => {
    card.classList.remove('is-entering');
    void card.offsetWidth;
    card.classList.add('is-entering');
  });
  window.setTimeout(() => cards.forEach(card => card.classList.remove('is-entering')), 600);
}

function filterTodayMenu(category, button) {
  const grid = document.querySelector('.today-menu-grid');
  if (!grid) return;
  const visibleCards = [];
  grid.querySelectorAll('.today-card').forEach(card => {
    card.hidden = category !== 'all' && card.dataset.menuCategory !== category;
    if (!card.hidden) visibleCards.push(card);
  });
  document.querySelectorAll('.today-category-btn').forEach(tab => {
    const active = tab === button;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-pressed', String(active));
  });
  animateTodayCards(visibleCards);
}

function sortTodayMenu(sortOrder) {
  const grid = document.querySelector('.today-menu-grid');
  if (!grid) return;
  const cards = [...grid.querySelectorAll('.today-card')];
  cards.forEach((card, index) => {
    if (card.dataset.featuredOrder === undefined) card.dataset.featuredOrder = String(index);
  });
  if (sortOrder === 'price-low') cards.sort((a, b) => Number(a.dataset.menuPrice) - Number(b.dataset.menuPrice));
  else if (sortOrder === 'price-high') cards.sort((a, b) => Number(b.dataset.menuPrice) - Number(a.dataset.menuPrice));
  else cards.sort((a, b) => Number(a.dataset.featuredOrder) - Number(b.dataset.featuredOrder));
  cards.forEach(card => grid.appendChild(card));
  animateTodayCards(cards.filter(card => !card.hidden));
}
function initializeTodayMenuPhotoSpin() {
  // Handled smoothly via GPU-composited CSS platter lift & zoom on hover.
}

function scrollTodayMenuCarousel(direction = 1) {
  scrollProductCarousel("today-menu-slides", ".today-card:not([hidden])", direction);
}

const shopBranches = document.querySelectorAll("#fishNavDropdown .shop-branch");
for (const branch of shopBranches) {
  branch.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse" || !window.matchMedia("(min-width: 1025px)").matches) return;
    branch.open = true;
  });
  branch.addEventListener("pointerleave", event => {
    if (event.pointerType !== "mouse" || !window.matchMedia("(min-width: 1025px)").matches) return;
    if (!branch.contains(document.activeElement)) branch.open = false;
  });
}

function refineCatalog(products, source, category) {
  const form = document.getElementById("catalogFilters");
  const choices = document.getElementById("filterCategories");
  const categories = [...new Set(source.map(item => item.category).filter(Boolean))].sort();
  const names = { starters: "Ready to Cook", fish: "Fish", coldcuts: "Cold Cuts" };
  const label = key => names[key] || key.charAt(0).toUpperCase() + key.slice(1);
  if (choices.dataset.keys !== JSON.stringify(categories)) {
    const selected = new Set([...choices.querySelectorAll(":checked")].map(input => input.value));
    choices.replaceChildren();
    for (const category of categories) {
      const row = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.value = category;
      box.checked = selected.has(category);
      row.append(box, label(category));
      choices.append(row);
    }
    choices.dataset.keys = JSON.stringify(categories);
  }
  const {minimum, maximum, sorting} = form.elements;
  const ceiling = Math.ceil(Math.max(0, ...source.map(item => Number(item.price) || 0)));
  if (maximum.max !== String(ceiling)) {
    minimum.max = maximum.max = ceiling;
    maximum.defaultValue = ceiling;
    maximum.value = ceiling;
  }
  const low = Number(minimum.value), high = Number(maximum.value);
  const checked = [...choices.querySelectorAll(":checked")];
  const selected = new Set(checked.map(box => box.value));
  const result = products.filter(item => (!selected.size || selected.has(item.category)) && item.price >= low && item.price <= high);
  if (sorting.value) result.sort((a,b) => sorting.value === "low" ? a.price-b.price : b.price-a.price);
  const update = () => renderFromMenuProducts(category, true);
  const chips = document.getElementById("filterChips");
  chips.replaceChildren();
  function chip(text, remove) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text + " ×";
    button.setAttribute("aria-label", "Remove " + text);
    button.onclick = () => { remove(); update(); };
    chips.append(button);
  }
  for (const box of checked) chip(label(box.value), () => {box.checked = false;});
  if (low || high !== ceiling) chip("₹" + low + " – ₹" + high, () => {minimum.value = 0; maximum.value = ceiling;});
  if (headerProductQuery) chip(headerProductQuery, () => {document.getElementById("headerProductSearch").value = ""; searchProductsFromHeader();});
  if (!chips.childElementCount) chips.textContent = "All products";
  document.getElementById("minimumValue").textContent = "₹" + low;
  document.getElementById("maximumValue").textContent = "₹" + high;
  document.getElementById("filterCount").textContent = result.length + (result.length === 1 ? " product" : " products");
  form.oninput = event => {
    if (Number(minimum.value) > Number(maximum.value)) {
      if (event.target === minimum) minimum.value = maximum.value;
      else maximum.value = minimum.value;
    }
    update();
  };
  form.onreset = () => setTimeout(() => {
    document.getElementById("headerProductSearch").value = "";
    document.getElementById("headerSearchCategory").value = "all";
    searchProductsFromHeader();
  }, 0);
  return result;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeStorefront, {once: true});
} else {
  initializeStorefront();
}

function productLinkHtml(id, escapedName) {
  return '<a class="product-detail-link" href="' + escapeFromMenuHtml(productDetailUrl(id)) + '">' + escapedName + '</a>';
}
