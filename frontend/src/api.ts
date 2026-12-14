import { toast } from 'sonner';
const base = import.meta.env.VITE_API_URL || '/api/v1';
let csrf: string | undefined;
let csrfRequest: Promise<string> | undefined;
let refreshRequest: Promise<unknown> | undefined;
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
async function csrfToken(): Promise<string> {
  if (csrf) return csrf;
  csrfRequest ??= fetch(base + '/csrf', { credentials: 'include' })
    .then(async (response) => {
      if (!response.ok)
        throw new ApiError('Unable to initialize a secure session', response.status);
      const data = (await response.json()) as { token: string };
      csrf = data.token;
      return data.token;
    })
    .finally(() => {
      csrfRequest = undefined;
    });
  return csrfRequest;
}
export async function api<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const write = options.method && !['GET', 'HEAD'].includes(options.method);
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set('content-type', 'application/json');
  if (write) headers.set('x-csrf-token', await csrfToken());
  const response = await fetch(base + path, { ...options, headers, credentials: 'include' });
  if (response.status === 401 && retry && (path.startsWith('/admin') || path === '/auth/me')) {
    refreshRequest ??= api('/auth/refresh', { method: 'POST' }, false).finally(() => {
      refreshRequest = undefined;
    });
    await refreshRequest;
    return api<T>(path, options, false);
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => ({ error: 'Request failed' }))) as {
      error: string;
      issues?: { path: string; message: string }[];
    };
    throw new ApiError(
      data.error +
        (data.issues
          ? '. ' + data.issues.map((issue) => issue.path + ': ' + issue.message).join(', ')
          : ''),
      response.status,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
export const errorToast = (error: unknown) =>
  toast.error(error instanceof Error ? error.message : 'Something went wrong');
export type PageResult<T> = { items: T[]; total: number; page: number; limit: number };
export async function downloadCsv(path: string) {
  const response = await fetch(base + path, { credentials: 'include' });
  if (!response.ok) throw new ApiError('Export failed. Please sign in again.', response.status);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = 'inquiries.csv';
  link.click();
  URL.revokeObjectURL(url);
}
