import { api } from './client';
import { Scholarship } from './scholarships';

export type HomeScholarship = Scholarship & { views?: number };

const counted = new Set<string>();

export const HomeApi = {
  popular: (limit = 12, auth = false): Promise<HomeScholarship[]> =>
    api.get('/home/popular', { auth, query: { limit: String(limit) } }),
  noIelts: (auth = false): Promise<HomeScholarship[]> => api.get('/home/no-ielts', { auth }),
  /** Counts one open of this scholarship per app session. Never blocks or fails the screen. */
  view(id: string): void {
    if (!id || counted.has(id)) return;
    counted.add(id);
    api.post(`/home/view/${id}`, undefined).catch(() => counted.delete(id));
  },
};
