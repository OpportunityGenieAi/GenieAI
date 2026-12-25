import { Scholarship } from '../api/scholarships';
import { HomeApi } from '../api/home';

/** Days until the deadline, or null when there is no usable future date. */
export function daysLeft(deadline?: string | null, now: Date = new Date()): number | null {
  if (!deadline) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(deadline);
  if (!m) return null;
  const end = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d = Math.round((end.getTime() - start.getTime()) / 86400000);
  return d >= 0 ? d : null;
}

export function deadlineLabel(s: Pick<Scholarship, 'deadline_date' | 'deadline_window'>): string {
  const d = daysLeft(s.deadline_date);
  if (d === null) return s.deadline_window || 'Check official page';
  if (d === 0) return 'Last day';
  return d === 1 ? '1 day left' : `${d} days left`;
}

export function formatViews(n?: number): string | null {
  if (!n || n < 1) return null;
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, '')}k`;
}

/** Opens the general details page and counts the view. */
export function openScholarship(navigation: any, s: Pick<Scholarship, 'id' | 'name'>) {
  HomeApi.view(s.id);
  navigation.navigate('ScholarshipDetail', { id: s.id });
}
