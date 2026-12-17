'use client';

import { ApiError, createApiClient } from '@elite/api-client';

const TOKEN_KEY = 'elite_rider_token';

export const readToken = () => (typeof window !== 'undefined' ? window.sessionStorage.getItem(TOKEN_KEY) : null);
export const saveToken = (token: string | null) =>
  token ? window.sessionStorage.setItem(TOKEN_KEY, token) : window.sessionStorage.removeItem(TOKEN_KEY);

const client = createApiClient({
  baseUrl: typeof window !== 'undefined' ? '/api/v1' : process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:5000/api/v1',
  getToken: readToken,
});

let renewing: Promise<string | null> | null = null;
/** A new 15-minute token from the login cookie, or null when the rider has to sign in. Throws when offline. */
export function renewLogin(): Promise<string | null> {
  renewing ??= client
    .post<{ accessToken: string } | null>('/auth/rider/session', {})
    .then((res) => {
      const token = res.data?.accessToken || null;
      saveToken(token);
      if (!token) window.dispatchEvent(new Event('elite:rider-signed-out'));
      return token;
    })
    .finally(() => {
      renewing = null;
    });
  return renewing;
}

async function withLogin<T>(send: () => Promise<T>): Promise<T> {
  try {
    return await send();
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401 || !(await renewLogin())) throw err;
    return send();
  }
}

export const riderApi = {
  get: <T>(path: string) => withLogin(() => client.get<T>(path)),
  post: <T>(path: string, body?: unknown) => withLogin(() => client.post<T>(path, body)),
  patch: <T>(path: string, body?: unknown) => withLogin(() => client.patch<T>(path, body)),
  /** Without renewing: a wrong password also answers 401. */
  login: (email: string, password: string) => client.post<{ accessToken: string }>('/auth/admin/login', { email, password }),
  logout: () => client.post('/auth/rider/logout', {}).catch(() => {}),
};
