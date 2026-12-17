'use client';

const RECENT_KEY = 'elite_recent_searches_v1';

export const TRENDING_SEARCHES = [
  'Vanjaram Fish',
  'Mutton Biryani',
  'Chicken Boneless',
  'Tiger Prawns',
  'Natu Kodi',
  'Mutton Pickle',
  'Murrel Steaks',
  'Ready to Cook',
];

// Indian regional, culinary, and meat/seafood synonym expansions
const SYNONYM_GROUPS = [
  ['vanjaram', 'vanjram', 'seer', 'surmai', 'kingfish', 'king fish', 'neymeen', 'anjal'],
  ['korameenu', 'koramenu', 'murrel', 'maral', 'snakehead'],
  ['prawns', 'prawn', 'shrimp', 'shrimps', 'jhinga', 'royyalu', 'tiger prawn', 'white prawn'],
  ['chicken', 'kodi', 'murg', 'murgh', 'poultry', 'broiler', 'natu', 'country chicken', 'hen'],
  ['mutton', 'goat', 'lamb', 'gosht', 'bakra', 'keema', 'kheema', 'nalli', 'paya', 'mamsam'],
  ['crab', 'crabs', 'kekda', 'nandu', 'peetha', 'mud crab', 'blue crab'],
  ['fish', 'machli', 'machi', 'chepa', 'rohu', 'catla', 'pomfret', 'paplet', 'basa', 'salmon', 'apollo'],
  ['pickle', 'pickles', 'achaar', 'achar', 'pachadi', 'andhra'],
  ['starter', 'starters', 'marinated', 'tikka', 'kebab', 'kabab', 'tandoori', 'ready to cook', 'ready to fry', 'fry'],
  ['egg', 'eggs', 'anda', 'guddu', 'country egg'],
  ['boneless', 'fillet', 'fillets', 'breast', 'cubes', 'lean', 'gym', 'protein'],
  ['biryani', 'biriyani', 'dum', 'pulao'],
  ['curry', 'korma', 'masala', 'gravy'],
];

function normalize(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Fast bounded Levenshtein distance for typo tolerance
function levenshtein(a, b, maxDist = 2) {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (la === 0) return lb;
  if (lb === 0) return la;

  let prev = new Array(lb + 1);
  let curr = new Array(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[lb];
}

function expandSynonyms(tokens) {
  const expanded = new Set(tokens);
  const fullJoined = tokens.join(' ');
  for (const group of SYNONYM_GROUPS) {
    const hit = group.some(
      (term) =>
        fullJoined.includes(term) ||
        tokens.some((tok) => tok.length >= 3 && (term === tok || levenshtein(tok, term, tok.length >= 6 ? 2 : 1) <= 1))
    );
    if (hit) {
      for (const term of group) expanded.add(term);
    }
  }
  return Array.from(expanded);
}

/**
 * Smart search with weighted relevance, Indian synonym expansion,
 * and typo tolerance (Levenshtein distance <= 2).
 */
export function smartSearchProducts(catalog, rawQuery) {
  const clean = normalize(rawQuery);
  if (!clean) return catalog.map((item) => ({ item, score: 1, matchType: 'all' }));

  const tokens = clean.split(' ').filter(Boolean);
  const synonyms = expandSynonyms(tokens);

  const scored = [];
  for (const item of catalog) {
    const name = normalize(item.name);
    const cat = normalize(item.category);
    const desc = normalize(item.desc);
    const sku = normalize(item.sku);
    const unit = normalize(item.unit);
    const haystack = `${name} ${cat} ${desc} ${sku} ${unit}`;
    const nameWords = name.split(' ').filter(Boolean);
    const allWords = haystack.split(' ').filter(Boolean);

    let score = 0;
    let matchType = 'exact';

    if (name === clean) score += 160;
    else if (name.startsWith(clean)) score += 120;
    else if (name.includes(clean)) score += 95;
    else if (sku && sku.includes(clean)) score += 85;
    else if (haystack.includes(clean)) score += 65;

    // Multi-word AND / partial matching
    let tokenHits = 0;
    let fuzzyHits = 0;
    for (const tok of tokens) {
      if (name.includes(tok)) {
        score += 45;
        tokenHits += 1;
      } else if (cat.includes(tok) || desc.includes(tok)) {
        score += 24;
        tokenHits += 1;
      } else if (tok.length >= 4) {
        const maxD = tok.length >= 6 ? 2 : 1;
        const fuzzyName = nameWords.some((w) => w.length >= 3 && levenshtein(tok, w, maxD) <= maxD);
        const fuzzyAny = !fuzzyName && allWords.some((w) => w.length >= 4 && levenshtein(tok, w, 1) <= 1);
        if (fuzzyName) {
          score += 30;
          fuzzyHits += 1;
        } else if (fuzzyAny) {
          score += 18;
          fuzzyHits += 1;
        }
      }
    }

    // Synonym expansion score
    let synHit = false;
    for (const syn of synonyms) {
      if (tokens.includes(syn)) continue;
      if (name.includes(syn)) {
        score += 36;
        synHit = true;
      } else if (cat.includes(syn) || desc.includes(syn)) {
        score += 20;
        synHit = true;
      }
    }

    if (score > 0) {
      if (tokenHits === 0 && synHit) matchType = 'synonym';
      else if (tokenHits === 0 && fuzzyHits > 0) matchType = 'fuzzy';
      // Small boost for in-stock items
      if (item.inStock !== false) score += 5;
      scored.push({ item, score, matchType });
    }
  }

  return scored.sort((a, b) => b.score - a.score);
}

/**
 * Splits text into segments for safe React highlighting (no dangerouslySetInnerHTML).
 */
export function getHighlightParts(text, rawQuery) {
  const str = String(text || '');
  const tokens = normalize(rawQuery)
    .split(' ')
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return [{ text: str, hit: false }];

  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const re = new RegExp(`(${escaped})`, 'gi');
  const parts = str.split(re).filter(Boolean);
  return parts.map((p) => ({
    text: p,
    hit: tokens.some((t) => p.toLowerCase() === t.toLowerCase()),
  }));
}

export function getRecentSearches() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function saveRecentSearch(term) {
  if (typeof window === 'undefined') return [];
  const clean = String(term || '').trim();
  if (clean.length < 2) return getRecentSearches();
  const prev = getRecentSearches().filter((x) => x.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...prev].slice(0, 6);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
  return next;
}

export function clearRecentSearches() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(RECENT_KEY);
  } catch {
    // ignore
  }
}
