import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../theme/colors';
import { HomeScholarship } from '../api/home';
import { ScholarshipImage } from './ScholarshipImage';
import { deadlineLabel, formatViews, openScholarship } from '../utils/scholarshipUi';

export const POPULAR_CARD_WIDTH = 272;

/** Carousel card: picture on top, tap anywhere to open the scholarship's general details. */
export function PopularCard({
  scholarship: sc, isBookmarked, onToggleBookmark,
}: {
  scholarship: HomeScholarship; isBookmarked?: boolean; onToggleBookmark?: () => void;
}) {
  const navigation = useNavigation<any>();
  const views = formatViews(sc.views);
  return (
    <Pressable
      style={({ pressed }) => [s.card, pressed && { opacity: 0.94 }]}
      onPress={() => openScholarship(navigation, sc)}
      accessibilityRole="button"
      accessibilityLabel={`${sc.name}, open details`}
    >
      <ScholarshipImage id={sc.id} provider={sc.provider} height={140} imageUrl={sc.image_url}>
        <View style={s.chip}>
          <Ionicons name="time-outline" size={12} color="#fff" />
          <Text style={s.chipText} numberOfLines={1}>{deadlineLabel(sc)}</Text>
        </View>
        {views && (
          <View style={s.views}>
            <Ionicons name="eye-outline" size={12} color="#fff" />
            <Text style={s.chipText}>{views}</Text>
          </View>
        )}
      </ScholarshipImage>
      <View style={s.body}>
        <Text style={s.title} numberOfLines={2}>{sc.name}</Text>
        <View style={s.row}>
          <Ionicons name="location-outline" size={13} color={colors.blue} />
          <Text style={s.meta} numberOfLines={1}>{sc.country}</Text>
        </View>
        <View style={[s.row, { justifyContent: 'space-between', marginTop: 8 }]}>
          <View style={s.level}><Text style={s.levelText} numberOfLines={1}>{sc.level}</Text></View>
          <Pressable
            hitSlop={8}
            onPress={onToggleBookmark}
            style={[s.bookmark, isBookmarked && { backgroundColor: colors.blue, borderColor: colors.blue }]}
          >
            <Ionicons name={isBookmarked ? 'bookmark' : 'bookmark-outline'} size={16} color={isBookmarked ? '#fff' : colors.inkSoft} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    width: POPULAR_CARD_WIDTH, backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden',
    borderWidth: 1, borderColor: colors.line, marginRight: 14, ...shadow.card,
  },
  chip: {
    position: 'absolute', left: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '70%',
    backgroundColor: 'rgba(11,58,94,0.8)', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4,
  },
  views: {
    position: 'absolute', right: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(11,58,94,0.8)', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4,
  },
  chipText: { fontFamily: fonts.bold, fontSize: 11, color: '#fff' },
  body: { padding: 14 },
  title: { fontFamily: fonts.extraBold, fontSize: 15, color: colors.ink, lineHeight: 20, minHeight: 40, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  meta: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.inkSoft, flex: 1 },
  level: { backgroundColor: colors.blueTint, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 4, maxWidth: '78%' },
  levelText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.blue },
  bookmark: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.pill,
    alignItems: 'center', justifyContent: 'center',
  },
});
