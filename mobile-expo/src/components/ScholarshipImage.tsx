import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { resolveImageUrl } from '../api/scholarshipImage';

/**
 * A drawn campus-style picture for a scholarship (no photo needed, so it is always licensed and always loads).
 * The look is picked from the scholarship id, so the same scholarship always gets the same picture.
 */
const PALETTES = [
  { bg: '#0B3A5E', a: '#0F4E7E', b: '#029BDA', icon: 'school' },
  { bg: '#0B5C7A', a: '#117396', b: '#5CC6E8', icon: 'library' },
  { bg: '#134E5E', a: '#1B6B80', b: '#4FD1C5', icon: 'book' },
  { bg: '#1F3A8A', a: '#2B4FB5', b: '#7FA8FF', icon: 'earth' },
  { bg: '#0F4C5C', a: '#1C6B7E', b: '#9AD1D4', icon: 'ribbon' },
  { bg: '#163E73', a: '#21579C', b: '#6EC1FF', icon: 'bulb' },
] as const;

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function ScholarshipImage({
  id, provider, height = 150, imageUrl, children,
}: {
  id: string; provider: string; height?: number; imageUrl?: string | null; children?: React.ReactNode;
}) {
  const [failed, setFailed] = React.useState(false);
  const uri = failed ? null : resolveImageUrl(imageUrl);
  const p = PALETTES[hash(id || provider || 'x') % PALETTES.length];
  return (
    <View style={[s.box, { height, backgroundColor: p.bg }]}>
      <View style={[s.circle, { width: height * 1.5, height: height * 1.5, borderRadius: height * 0.75, right: -height * 0.35, top: -height * 0.55, backgroundColor: p.a }]} />
      <View style={[s.circle, { width: height * 0.9, height: height * 0.9, borderRadius: height * 0.45, left: -height * 0.25, bottom: -height * 0.4, backgroundColor: p.b, opacity: 0.35 }]} />
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />
      ) : (
        <>
      <Ionicons name={p.icon as any} size={height * 0.62} color="#fff" style={s.bigIcon} />
      <Ionicons name="school-outline" size={22} color="rgba(255,255,255,0.35)" style={{ position: 'absolute', left: 18, top: height * 0.34 }} />
      <Ionicons name="book-outline" size={18} color="rgba(255,255,255,0.3)" style={{ position: 'absolute', left: '44%', top: 16 }} />
        </>
      )}
      <View style={s.scrim}>
        <Text style={s.provider} numberOfLines={1}>{provider}</Text>
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  box: { overflow: 'hidden', width: '100%' },
  circle: { position: 'absolute' },
  bigIcon: { position: 'absolute', right: 14, top: '14%', opacity: 0.22 },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(5,25,45,0.55)', paddingHorizontal: 12, paddingVertical: 7 },
  provider: { color: '#fff', fontSize: 12.5, fontWeight: '700', letterSpacing: 0.2 },
});
