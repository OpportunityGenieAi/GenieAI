import { api } from './client';
import { API_BASE_URL } from '../config/env';

export const APPLICATION_SKU = 'application_week';
export const APPLICATION_FALLBACK_PRICE = '$27.00';

export type DocKind = 'cv' | 'motivation' | 'sop' | 'language' | 'other';
export interface AppFile { id: string; kind: DocKind; filename: string; size: number }
export interface AppRequest {
  id: string;
  status: 'paid' | 'submitted';
  upload_token: string;
  created_at: string | null;
  files: AppFile[];
}
export interface AppForm {
  full_name: string; email: string; age: string; country: string; education_level: string;
  study_interest: string; scholarships_interested: string; ielts_score: string; toefl_score: string; message: string;
}

export const ApplicationServiceApi = {
  verify: (purchase_token: string, product_id: string): Promise<AppRequest> =>
    api.post('/application-service/verify', { purchase_token, product_id }, { auth: true }),
  mine: (): Promise<AppRequest[]> => api.get('/application-service/mine', { auth: true }),
  submit: (id: string, form: AppForm): Promise<{ ok: boolean; email_sent: boolean }> =>
    api.post(`/application-service/${id}/submit`, form, { auth: true }),
  uploadUrl: (token: string) =>
    `${String(API_BASE_URL).replace(/\/+$/, '')}/application-service/upload-page#t=${encodeURIComponent(token)}`,
};
