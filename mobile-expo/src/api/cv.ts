import { api } from './client';
import { API_BASE_URL } from '../config/env';

export const CV_SKU = 'cv_export';
export const CV_FALLBACK_PRICE = '$1.99';

export type DocType = 'cv' | 'europass' | 'resume';
export type Purpose = { kind: 'job' | 'internship' | 'scholarship' | 'other'; profession: string; scholarship_name?: string; scholarship_details?: string; target_course?: string };
export interface BuildBody {
  template_id: string; doc_type: DocType; purpose: Purpose; data: any; format: 'pdf' | 'docx'; show_photo: boolean; order_id?: string;
}
export interface CheckResult { words: number; trimmed: boolean; min: number; max: number; under_min: boolean }
export interface GenResult { download_path: string; filename: string; words: number; trimmed: boolean; under_min: boolean; uses_left: number }
export interface CvOrderInfo { order_id: string; uses_left: number }

export const CvApi = {
  enabled: (): Promise<{ enabled: boolean }> => api.get('/cv/enabled', { auth: true }),
  verify: (purchase_token: string, product_id: string): Promise<CvOrderInfo> =>
    api.post('/cv/verify', { purchase_token, product_id }, { auth: true }),
  orders: (): Promise<CvOrderInfo[]> => api.get('/cv/orders/mine', { auth: true }),
  check: (b: BuildBody): Promise<CheckResult> => api.post('/cv/check', b, { auth: true }),
  generate: (b: BuildBody): Promise<GenResult> => api.post('/cv/generate', b, { auth: true }),
  downloadUrl: (path: string) => `${String(API_BASE_URL).replace(/\/+$/, '')}${path}`,
};
