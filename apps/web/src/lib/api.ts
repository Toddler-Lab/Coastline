import type { ApiEnvelope } from '@coastline/api-contracts';

export const DEMO_COOKIE = 'coastline_demo_user';
export const SESSION_COOKIE = 'coastline_session';
export const CSRF_COOKIE = 'coastline_csrf';
/** Seeded tourist used only when explicitly selecting a local demo persona. */
export const DEFAULT_DEMO_USER = '00000000-0000-4000-8000-000000000002';

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;
  readonly requestId: string;

  constructor(
    status: number,
    body: { code?: string; message?: string; details?: unknown; requestId?: string },
  ) {
    super(body.message ?? 'The request failed.');
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code ?? 'INTERNAL_ERROR';
    this.details = body.details ?? null;
    this.requestId = body.requestId ?? '';
  }
}

export function serverApiUrl(path: string): string {
  const base = (process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3001').replace(/\/$/, '');
  return `${base}/api/v1${path}`;
}

function readCookie(name: string): string {
  if (typeof document === 'undefined') {
    return '';
  }
  const prefix = `${name}=`;
  const match = document.cookie.split('; ').find((entry) => entry.startsWith(prefix));
  if (!match) return '';
  const raw = match.slice(prefix.length);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function parseApiResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const payload = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    const errorBody =
      payload && typeof payload === 'object' && 'error' in payload
        ? (
            payload as {
              error: { code?: string; message?: string; details?: unknown; requestId?: string };
            }
          ).error
        : {};
    throw new ApiError(response.status, errorBody);
  }

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
}

/** Browser fetch through the Next rewrite. A `FormData` body keeps its multipart content type. */
export async function clientApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && init.body instanceof FormData;
  const method = (init.method ?? 'GET').toUpperCase();
  const demoUserId = readCookie(DEMO_COOKIE);
  const csrfToken = MUTATING_METHODS.has(method) ? readCookie(CSRF_COOKIE) : '';

  const response = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: {
      accept: 'application/json',
      ...(init.body && !isForm ? { 'content-type': 'application/json' } : {}),
      ...(demoUserId ? { 'x-demo-user-id': demoUserId } : {}),
      ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      ...init.headers,
    },
  });
  return parseApiResponse<T>(response);
}

export function setDemoUser(userId: string): void {
  document.cookie = `${DEMO_COOKIE}=${encodeURIComponent(userId)}; path=/; max-age=31536000; samesite=lax`;
}

export function clearDemoUser(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${DEMO_COOKIE}=; path=/; max-age=0; samesite=lax`;
}
