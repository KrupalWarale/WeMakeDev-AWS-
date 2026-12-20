const base = (import.meta.env?.VITE_API_URL ?? '').replace(/\/$/, '');
export const socketUrl = import.meta.env?.VITE_SOCKET_URL || undefined;
const TOKEN_KEY = 'winter-ledger-access-token';
export function getToken() { return window.sessionStorage.getItem(TOKEN_KEY); }
export function setToken(token: string | null) {
  if (token) window.sessionStorage.setItem(TOKEN_KEY, token); else window.sessionStorage.removeItem(TOKEN_KEY);
}
export class ApiError extends Error { constructor(message: string, public status: number, public code?: string) { super(message); } }
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  let response: Response;
  try { response = await fetch(`${base}/api/v1${path}`, { ...options, headers, signal: options.signal ?? AbortSignal.timeout(70000) }); }
  catch { throw new ApiError('Cannot reach Winter Ledger. Check your connection and try again.', 0); }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token && getToken() === token) { setToken(null); window.dispatchEvent(new Event('winter-ledger:session-expired')); }
    const detail = body?.error?.details?.[0];
    throw new ApiError(detail ? `${detail.path.join('.')}: ${detail.message}` : body?.error?.message ?? `Request failed (${response.status})`, response.status, body?.error?.code);
  }
  if (!body || typeof body !== 'object') throw new ApiError('Invalid server response. Check the backend URL and try again.', 502);
  return body as T;
}
export async function data<T>(path: string, options?: RequestInit): Promise<T> { return (await api<{ data: T }>(path, options)).data; }
export const post = <T>(path: string, body: unknown) => data<T>(path, { method: 'POST', body: JSON.stringify(body) });
export const patch = <T>(path: string, body: unknown) => data<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
export async function all<T>(path: string): Promise<T[]> {
  const records: T[] = [];
  for (let page = 1; ; page++) {
    const batch = await data<T[]>(`${path}${path.includes('?') ? '&' : '?'}limit=100&page=${page}`);
    records.push(...batch);
    if (batch.length < 100) return records;
  }
}
export async function upload(file: File, purpose: 'animal' | 'shelter' | 'care' | 'receipt') {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG, or WebP image.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Choose an image smaller than 8 MB.');
  const form = new FormData(); form.append('purpose', purpose); form.append('file', file);
  return data<{ id: string }>('/media', { method: 'POST', body: form });
}
