export interface LevelTile {
  key: string;
  label: string;
  icon: string;      // Ionicons name
  bg: string;        // pastel tile colour
  fg: string;        // icon / accent colour
  any: string[];     // match if the level text contains one of these
  not?: string[];    // ...and none of these
  alsoName?: boolean; // also look in the scholarship name
}

/** Tiles on Home, in the order shown. Matching is by words in the scholarship's "level" text. */
export const LEVEL_TILES: LevelTile[] = [
  { key: 'honours', label: 'Honours', icon: 'ribbon-outline', bg: '#E4F4E4', fg: '#2E8B57', any: ['honours', 'honors'] },
  { key: 'pgdip', label: 'Postgraduate Diploma', icon: 'document-text-outline', bg: '#FFF1D6', fg: '#C77700', any: ['postgraduate diploma', 'post-graduate diploma', 'pg diploma', 'pgdip', 'postgraduate certificate'] },
  { key: 'undergrad', label: 'Undergraduate', icon: 'school-outline', bg: '#E1ECFF', fg: '#2F5FD0', any: ['undergraduate', 'bachelor'] },
  { key: 'diploma', label: 'Diploma', icon: 'reader-outline', bg: '#E8F4FB', fg: '#0071BB', any: ['diploma'], not: ['postgraduate', 'post-graduate', 'pg '] },
  { key: 'masters', label: 'Masters', icon: 'library-outline', bg: '#F2E6FA', fg: '#8A3FB8', any: ['master', 'msc', 'mba'] },
  { key: 'postgrad', label: 'Postgraduate', icon: 'podium-outline', bg: '#FDE6EE', fg: '#C2336B', any: ['postgraduate', 'post-graduate'], not: ['postgraduate diploma', 'post-graduate diploma'] },
  { key: 'phd', label: 'PhD', icon: 'flask-outline', bg: '#E0F5F3', fg: '#0F8A7E', any: ['phd', 'doctor', 'dphil'], not: ['postdoc', 'post-doc'] },
  { key: 'fellowship', label: 'Fellowship', icon: 'people-outline', bg: '#FFE9E0', fg: '#D2552B', any: ['fellow'], alsoName: true },
  { key: 'highschool', label: 'High School', icon: 'book-outline', bg: '#FFF8CC', fg: '#A68A00', any: ['high school', 'secondary', 'a-level', 'a level'] },
  { key: 'postdoc', label: 'Postdoctoral', icon: 'telescope-outline', bg: '#E4E9FB', fg: '#4B5BD6', any: ['postdoc', 'post-doc'], alsoName: true },
];

export function tileByKey(key?: string): LevelTile | undefined {
  return LEVEL_TILES.find((t) => t.key === key);
}

const norm = (v?: string | null) => (v || '').toLowerCase().replace(/[’'`]/g, '');

export function matchesTile(tile: LevelTile, level?: string | null, name?: string | null): boolean {
  const lv = norm(level);
  const nm = tile.alsoName ? norm(name) : '';
  const hay = `${lv} | ${nm}`;
  if (!tile.any.some((w) => hay.includes(w))) return false;
  if (tile.not && tile.not.some((w) => lv.includes(w))) return false;
  return true;
}
