import { ApiErrorBody, type ErrorCode } from '@omega/shared';
import { webEnv } from '@/env';

/** Every failed API call ends up as this, so pages handle one error shape. */
export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

async function toApiError(res: Response): Promise<ApiClientError> {
  const body: unknown = await res.json().catch(() => undefined);
  const parsed = ApiErrorBody.safeParse(body);
  if (parsed.success) {
    const { code, message, details } = parsed.data.error;
    return new ApiClientError(res.status, code, message, details);
  }
  // Not our API's error shape (proxy HTML page, crashed server): keep the status only.
  return new ApiClientError(res.status, 'INTERNAL', `HTTP ${res.status}`);
}

async function request<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    // status 0 = never reached the API (offline, DNS, refused).
    throw new ApiClientError(0, 'INTERNAL', 'Network request failed', { cause: String(err) });
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Server components: call the API directly at API_URL, always fresh. */
export const serverApi = {
  get: <T>(path: string) => request<T>(`${webEnv().API_URL}${path}`, { cache: 'no-store' }),
};

const JSON_HEADERS = { 'content-type': 'application/json' };

/** Browser: same-origin /api, rewritten to the API by next.config.ts. */
export const clientApi = {
  get: <T>(path: string) => request<T>(`/api${path}`, {}),
  post: <T>(path: string, body: unknown) =>
    request<T>(`/api${path}`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify(body),
    }),
  del: <T = void>(path: string) => request<T>(`/api${path}`, { method: 'DELETE' }),
};
