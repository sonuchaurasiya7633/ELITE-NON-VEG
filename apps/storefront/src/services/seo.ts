/** Search data of one page, worked out by the API (apps/api/src/modules/seo/resolvePage.ts). */
export interface SeoPage {
  status: 'ok' | 'redirect' | 'not_found';
  redirectTo?: string;
  permanent?: boolean;
  title: string;
  description: string;
  canonical: string;
  image: string;
  noindex: boolean;
  kind: string;
  heading: string;
  answer: string;
  faqs: Array<{ question: string; answer: string }>;
  breadcrumbs: Array<{ name: string; path: string }>;
  paragraphs: string[];
  sections: Array<{ title: string; body: string }>;
  links: Array<{ label: string; path: string; note?: string }>;
  jsonLd: Record<string, unknown> | null;
  verification: { google: string; bing: string };
}

const API = `${(process.env.API_INTERNAL_URL || 'http://127.0.0.1:5000').replace(/\/$/, '')}/api/v1`;
/** An admin change is in the HTML for search engines after this many seconds. Visitors see it at once. */
const REFRESH_SECONDS = 60;

/** Null when the API does not answer: the website then loads without search data instead of failing. */
export async function loadSeoPage(path: string): Promise<SeoPage | null> {
  try {
    const res = await fetch(`${API}/seo/page?path=${encodeURIComponent(path)}`, {
      next: { revalidate: REFRESH_SECONDS },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    return ((await res.json()) as { data?: SeoPage }).data ?? null;
  } catch {
    return null;
  }
}

/** Sends a text file that the API makes (sitemap, robots, AI guide). */
export async function sendSeoFile(name: 'sitemap.xml' | 'robots.txt' | 'llms.txt'): Promise<Response> {
  const type = name.endsWith('.xml') ? 'application/xml; charset=utf-8' : 'text/plain; charset=utf-8';
  try {
    const res = await fetch(`${API}/seo/${name}`, { next: { revalidate: REFRESH_SECONDS }, signal: AbortSignal.timeout(8000) });
    if (res.ok) return new Response(await res.text(), { headers: { 'Content-Type': type } });
  } catch {
    // Answered below
  }
  // 503 tells search engines to come back later. An empty or missing file would change what they may read.
  return new Response('Please try again later.', { status: 503, headers: { 'Content-Type': 'text/plain', 'Retry-After': '300' } });
}
