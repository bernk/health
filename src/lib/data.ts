import type { Draw, Goal, Result } from './model.ts';
import type { ParsedDraw } from './parse.ts';

export interface RawData { draws: Draw[]; results: Result[]; goals: Goal[] }

const CACHE_KEY = 'labs-cache-v2';

export class AuthError extends Error {}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    credentials: 'same-origin',
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) throw new AuthError(body.error ?? 'Not signed in');
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body as T;
}

export async function checkSession(): Promise<boolean> {
  return (await api<{ authenticated: boolean }>('session')).authenticated;
}

export async function login(password: string): Promise<void> {
  await api('login', { method: 'POST', body: JSON.stringify({ password }) });
}

export async function logout(): Promise<void> {
  clearCache();
  await api('logout', { method: 'POST' });
}

export async function loadData(): Promise<RawData> {
  const data = await api<RawData>('data');
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* quota */ }
  return data;
}

export function cachedData(): RawData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as RawData) : null;
  } catch {
    return null;
  }
}

export function clearCache() {
  localStorage.removeItem(CACHE_KEY);
}

export async function saveParsedDraw(p: ParsedDraw, source: string): Promise<void> {
  if (!p.collected_on) throw new Error('No collection date found in this report.');
  await api('draws', { method: 'POST', body: JSON.stringify({ ...p, source }) });
}

export async function deleteDraw(id: string): Promise<void> {
  await api(`draws?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function setGoal(analyte: string, target: number | null): Promise<void> {
  await api('goals', { method: 'PUT', body: JSON.stringify({ analyte, target }) });
}
