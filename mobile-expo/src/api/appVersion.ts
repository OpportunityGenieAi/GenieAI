import { api } from './client';

export interface VersionInfo {
  latest: string;
  min: string;
  url: string;
  message: string;
}

export const getVersionInfo = (): Promise<VersionInfo> => api.get('/app-version');

/** Positive when a is newer than b, negative when older, 0 when equal. "1.10.0" > "1.9.0". */
export function compareVersions(a: string, b: string): number {
  const pa = String(a || '').split('.').map((x) => parseInt(x, 10) || 0);
  const pb = String(b || '').split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}
