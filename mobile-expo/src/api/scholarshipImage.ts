import { api } from './client';
import { API_BASE_URL } from '../config/env';

/** Stored pictures come back as "/scholarship-image/<id>?v=..." (our server); links are used as they are. */
export function resolveImageUrl(url?: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${String(API_BASE_URL).replace(/\/+$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
}

export const ScholarshipImageApi = {
  upload: (id: string, base64: string): Promise<{ ok: boolean; image_url: string }> =>
    api.put(`/scholarship-image/${id}`, { data: base64 }, { auth: true }),
  setLink: (id: string, url: string): Promise<{ ok: boolean; image_url: string }> =>
    api.put(`/scholarship-image/${id}/link`, { url }, { auth: true }),
  remove: (id: string): Promise<{ ok: boolean }> => api.delete(`/scholarship-image/${id}`, { auth: true }),
};
