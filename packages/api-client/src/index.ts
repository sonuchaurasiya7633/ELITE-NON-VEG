import type { ApiResponse } from '@elite/types';

export interface ApiClientConfig {
  baseUrl: string;
  getToken?: () => string | null;
  getSessionId?: () => string | null;
  onUnauthorized?: () => void;
}

export class ApiError extends Error {
  status: number;
  errors?: Array<{ field?: string; message: string }>;

  constructor(message: string, status: number, errors?: Array<{ field?: string; message: string }>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

export class EliteApiClient {
  private config: ApiClientConfig;

  constructor(config: ApiClientConfig) {
    this.config = config;
  }

  async request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };

    const token = this.config.getToken?.();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const sessionId = this.config.getSessionId?.();
    if (sessionId) headers['X-Cart-Session'] = sessionId;

    const url = `${this.config.baseUrl.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
    const res = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

    const json = (await res.json().catch(() => ({
      success: false,
      message: res.statusText || 'Request failed',
    }))) as ApiResponse<T>;

    if (res.status === 401) {
      this.config.onUnauthorized?.();
    }

    if (!res.ok || json.success === false) {
      throw new ApiError(json.message || 'Request failed', res.status, json.errors);
    }

    return json;
  }

  get<T>(path: string) {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(path: string) {
    return this.request<T>(path, { method: 'DELETE' });
  }
}

export function createApiClient(config: ApiClientConfig) {
  return new EliteApiClient(config);
}
