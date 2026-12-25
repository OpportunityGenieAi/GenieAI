import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../theme/colors';
import { HomeScholarship } from '../api/home';
import { ScholarshipImage } from './ScholarshipImage';
import { deadlineLabel, formatViews, openScholarship } from '../utils/scholarshipUi';

function matchColor(tier?: string | null) {
  return tier === 'green' ? colors.green : tier === 'yellow' ? colors.amber : tier === 'red' ? colors.red : colors.blue;
}

/** Full-width card used in "See all" and the level / no-IELTS lists. */
export function ListCard({
  scholarship: sc, showMatch, isBookmarked, onToggleBookmark,
}: {
  scholarship: HomeScholarship; showMatch?: boolean; isBookmarked?: boolean; onToggleBookmark?: () => void;
}) {
  const navigation = useNavigation<any>();
  const views = formatViews(sc.views);
  return (
    <Pressable style={({ pressed }) => [s.card, pressed && { opacity: 0.95 }]} onPress={() => openScholarship(navigation, sc)}>
      <ScholarshipImage id={sc.id} provider={sc.provider} height={150} imageUrl={sc.image_url}>
        {views && (
          <View style={s.views}>
            <Ionicons name="eye-outline" size={12} color="#fff" />
            <Text style={s.viewsText}>{views}</Text>
          </View>
        )}
        {showMatch && sc.match_score != null && (
          <View style={[s.match, { borderColor: matchColor(sc.match_tier) }]}>
            <Text style={[s.matchText, { color: matchColor(sc.match_tier) }]}>{sc.match_score}% match</Text>
          </View>
        )}
      </ScholarshipImage>
      <View style={s.body}>
        <View style={s.titleRow}>
          <Text style={s.title} numberOfLines={3}>{sc.name}</Text>
          <Pressable
            hitSlop={8}
            onPress={onToggleBookmark}
            style={[s.bookmark, isBookmarked && { backgroundColor: colors.blue, borderColor: colors.blue }]}
          >
            <Ionicons name={isBookmarked ? 'bookmark' : 'bookmark-outline'} size={17} color={isBookmarked ? '#fff' : colors.inkSoft} />
          </Pressable>
        </View>
        <View style={s.grid}>
          <Cell label="Study in" value={sc.country} />
          <Cell label="Degree" value={sc.level} />
          <Cell label="Funding" value={sc.funding} />
          <Cell label="Deadline" value={deadlineLabel(sc)} />
        </View>
      </View>
    </Pressable>
  );
}

function Cell({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={s.cell}>
      <Text style={s.cellLabel}>{label}</Text>
      <Text style={s.cellValue} numberOfLines={2}>{value || '—'}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, marginBottom: 16, ...shadow.card },
  views: {
    position: 'absolute', right: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(11,58,94,0.8)', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4,
  },
  viewsText: { fontFamily: fonts.bold, fontSize: 11, color: '#fff' },
  match: { position: 'absolute', left: 10, top: 10, backgroundColor: colors.card, borderRadius: radius.pill, borderWidth: 1.5, paddingHorizontal: 10, paddingVertical: 3 },
  matchText: { fontFamily: fonts.extraBold, fontSize: 11.5 },
  body: { padding: 16 },
  titleRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 12 },
  title: { flex: 1, fontFamily: fonts.extraBold, fontSize: 16, color: colors.ink, lineHeight: 22 },
  bookmark: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.pill, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  cell: { width: '50%', paddingRight: 8 },
  cellLabel: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.inkFaint, marginBottom: 2 },
  cellValue: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
});
