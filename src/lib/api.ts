import { supabase } from './supabase';

const parse = async (res: Response) => {
  const text = await res.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { error: text || 'Unexpected response' };
  }
  if (!res.ok) {
    throw new Error(body?.error || `Request failed (${res.status})`);
  }
  return body;
};

const request = async (path: string, init?: RequestInit) => {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const headers = new Headers(init?.headers);
  if (data.session?.access_token) {
    headers.set('Authorization', `Bearer ${data.session.access_token}`);
  }
  return fetch(path, { ...init, headers }).then(parse);
};

export const api = {
  get: (path: string) => request(path),
  post: (path: string, data: unknown) =>
    request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  put: (path: string, data: unknown) =>
    request(path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  del: (path: string, data: unknown) =>
    request(path, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
};
