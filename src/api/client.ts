import { API_BASE_URL, REQUEST_TIMEOUT_MS } from './config';
import { clearTokens, getAccessToken, getRefreshToken, setAccessToken } from './tokenStorage';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let activeOrganizationId: string | null = null;

export function setActiveOrganizationId(orgId: string | null): void {
  activeOrganizationId = orgId;
}

export function getActiveOrganizationId(): string | null {
  return activeOrganizationId;
}

/** Set by AuthContext so the client can force a sign-out when the refresh token itself is invalid/expired. */
let onSessionExpired: (() => void) | null = null;
export function registerSessionExpiredHandler(handler: () => void): void {
  onSessionExpired = handler;
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  meta?: Record<string, unknown>;
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    const json = (await res.json()) as ApiEnvelope<{ accessToken: string; refreshToken: string }>;
    if (!res.ok || !json.data) return null;

    await setAccessToken(json.data.accessToken);
    return json.data.accessToken;
  } catch {
    return null;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  /** Skip attaching Authorization — used only by the auth endpoints that don't need it. */
  skipAuth?: boolean;
  /** Internal: prevents infinite retry loops after a refresh attempt. */
  _isRetry?: boolean;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

/**
 * Core request function every `*.api.ts` module funnels through. Handles JSON encode/decode,
 * Bearer token attachment, a single silent-refresh-and-retry on 401, request timeout, and
 * unwrapping the backend's `{success, data, message}` envelope into just `data` (throwing
 * `ApiError(message, status)` on any non-2xx or `success:false` response).
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, skipAuth, _isRetry } = options;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (activeOrganizationId) {
    headers['X-Organization-Id'] = activeOrganizationId;
  }
  if (!skipAuth) {
    const token = await getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      // RN's fetch typings (from react-native's own lib) and the DOM AbortSignal type this
      // project's tsconfig also pulls in don't structurally match — safe to bridge with a cast,
      // the runtime object is the same either way.
      signal: controller.signal as RequestInit['signal'],
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('Request timed out. Check your connection and the server address in src/api/config.ts.', 0);
    }
    throw new ApiError('Network error — is the backend server reachable from this device?', 0);
  }
  clearTimeout(timeout);

  if (res.status === 401 && !skipAuth && !_isRetry) {
    if (!refreshPromise) refreshPromise = refreshAccessToken().finally(() => (refreshPromise = null));
    const newToken = await refreshPromise;
    if (newToken) {
      return apiRequest<T>(path, { ...options, _isRetry: true });
    }
    await clearTokens();
    onSessionExpired?.();
    throw new ApiError('Session expired. Please sign in again.', 401);
  }

  let json: ApiEnvelope<T> | null = null;
  try {
    json = (await res.json()) as ApiEnvelope<T>;
  } catch {
    // no body (e.g. some 204s) — fall through to status check below
  }

  if (!res.ok || json?.success === false) {
    throw new ApiError(json?.message ?? `Request failed (${res.status})`, res.status);
  }

  return (json?.data ?? (json as unknown as T)) as T;
}

export interface ListMeta {
  page?: number;
  limit?: number;
  total?: number;
  [key: string]: unknown;
}

/** For list endpoints that return both `data` and `meta` — apiRequest only surfaces `data`, so this variant keeps both. */
export async function apiRequestWithMeta<T>(path: string, options: RequestOptions = {}): Promise<{ data: T; meta: ListMeta }> {
  const { method = 'GET', body, query } = options;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (activeOrganizationId) {
    headers['X-Organization-Id'] = activeOrganizationId;
  }
  const token = await getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    // Reuse the same refresh-and-retry path as apiRequest for consistency.
    const data = await apiRequest<T>(path, options);
    return { data, meta: {} };
  }

  const json = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok || json.success === false) throw new ApiError(json.message ?? `Request failed (${res.status})`, res.status);
  return { data: json.data as T, meta: (json.meta as ListMeta) ?? {} };
}
