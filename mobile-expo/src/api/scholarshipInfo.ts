import { api } from './client';

export interface ScholarshipDetails {
  intro?: string;
  disciplines?: string[];
  funding?: string;
  period?: string;
  fee?: string;
  academic?: string;
  language?: { test: string; score: string }[];
  interview?: string;
  documents?: string[];
  process?: string[];
  crucial?: string[];
  confidence?: 'high' | 'medium' | 'low';
  updated?: string;
}

export interface ScholarshipInfo {
  id: string;
  name: string;
  provider: string;
  country: string;
  level: string;
  field: string;
  funding: string;
  funding_amount?: string | null;
  deadline_window: string;
  deadline_date?: string | null;
  official_link: string;
  blurb: string;
  tags: string[];
  details: ScholarshipDetails | null;
}

export interface Eligibility {
  score: number;
  verdict: 'strong' | 'good' | 'partial' | 'low';
  summary: string;
  strengths: string[];
  gaps: string[];
  advice: string[];
  scholarship?: string;
}

export const ScholarshipInfoApi = {
  saveDetails: (id: string, d: ScholarshipDetails): Promise<{ ok: boolean }> => api.put(`/scholarship-info/${id}/details`, d, { auth: true }),
  get: (id: string): Promise<ScholarshipInfo> => api.get(`/scholarship-info/${id}`),
  eligibility: (id: string): Promise<Eligibility> => api.post(`/scholarship-info/${id}/eligibility`, undefined, { auth: true }),
};
