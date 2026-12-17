import { createApiClient } from '@elite/api-client';

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000/api/v1';

export function getCartSessionId(): string {
  if (typeof window === 'undefined') return 'ssr_session';
  let sid = window.sessionStorage.getItem('elite_cart_session');
  if (!sid) {
    sid = `sess_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    window.sessionStorage.setItem('elite_cart_session', sid);
  }
  return sid;
}

export const api = createApiClient({
  baseUrl: API_BASE,
  getToken: () => (typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_customer_token') : null),
  getSessionId: getCartSessionId,
  onUnauthorized: () => {
    if (typeof window !== 'undefined') window.sessionStorage.removeItem('elite_customer_token');
  },
});

/** Server-side ISR/SSR fetch helper for Next.js App Router Server Components */
export async function serverApiGet<T>(path: string, revalidateSeconds = 60): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`, {
      next: { revalidate: revalidateSeconds },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: T };
    return json.data ?? null;
  } catch {
    return null;
  }
}
