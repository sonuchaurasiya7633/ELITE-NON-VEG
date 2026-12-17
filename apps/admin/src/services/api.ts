import { createApiClient } from '@elite/api-client';

const API_BASE = typeof window !== 'undefined' ? '/api/v1' : (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:5000/api/v1');

export const adminApi = createApiClient({
  baseUrl: API_BASE,
  getToken: () => (typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_admin_token') : null),
  onUnauthorized: () => {
    if (typeof window !== 'undefined') window.sessionStorage.removeItem('elite_admin_token');
  },
});
