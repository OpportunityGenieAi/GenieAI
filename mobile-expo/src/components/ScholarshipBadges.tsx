import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '../theme/colors';
import { Scholarship } from '../api/scholarships';

/** Server times are UTC without a "Z"; add it so phones in any time zone count correctly. */
function parseTime(value?: string | null): number | null {
  if (!value) return null;
  const s = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`;
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

/** "just now", "1 hour ago", "a few hours ago", "1 day ago", "2 days ago", "1 month ago", "1 year ago" ... */
export function timeAgo(value?: string | null, now: number = Date.now()): string | null {
  const t = parseTime(value);
  if (t === null) return null;
  const mins = Math.floor((now - t) / 60000);
  if (mins < 60) return 'just now';
  const hours = Math.floor(mins / 60);
  if (hours < 2) return '1 hour ago';
  if (hours < 6) return 'a few hours ago';
  if (hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days < 2) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 2) return '1 month ago';
  if (months < 12) return `${months} months ago`;
  const years = Math.floor(days / 365);
  return years < 2 ? '1 year ago' : `${years} years ago`;
}

function openOfficial(link?: string | null) {
  if (!link) return;
  const url = /^https?:\/\//i.test(link) ? link : `https://${link}`;
  Linking.openURL(url).catch(() => {});
}

/** The two chips under a scholarship's title: how long ago it went live, and a link to the official page. */
export default function ScholarshipBadges({ scholarship }: { scholarship: Scholarship }) {
  const ago = timeAgo(scholarship.created_at);
  const hasLink = !!scholarship.official_link;
  if (!ago && !hasLink) return null;
  return (
    <View style={st.row}>
      {!!ago && (
        <View style={[st.chip, { backgroundColor: colors.greenTint }]}>
          <Ionicons name="checkmark-circle" size={15} color={colors.green} />
          <Text style={[st.text, { color: colors.green }]}>Verified active {ago}</Text>
        </View>
      )}
      {hasLink && (
        <Pressable
          onPress={() => openOfficial(scholarship.official_link)}
          style={({ pressed }) => [st.chip, { backgroundColor: colors.blueTint }, pressed && { opacity: 0.8 }]}
          hitSlop={6}
          accessibilityRole="link"
          accessibilityLabel="Open the official source"
        >
          <Text style={[st.text, { color: colors.blue }]}>Official Source</Text>
          <Ionicons name="arrow-up-outline" size={14} color={colors.blue} style={{ transform: [{ rotate: '45deg' }] }} />
        </Pressable>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginBottom: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 },
  text: { fontFamily: fonts.bold, fontSize: 12 },
});
