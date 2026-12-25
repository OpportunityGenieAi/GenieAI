import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, fonts, radius } from '../theme/colors';
import { Scholarship } from '../api/scholarships';
import { TrackerApi } from '../api/tracker';

/** Request Info + Track buttons shown on scholarship cards and the detail page. */
export default function ScholarshipActions({
  scholarship, isBookmarked, onToggleBookmark,
}: {
  scholarship: Scholarship;
  isBookmarked?: boolean;
  onToggleBookmark?: () => void;
}) {
  const navigation = useNavigation<any>();
  const [added, setAdded] = useState(false);
  const tracked = onToggleBookmark ? !!isBookmarked : added;

  const track = async () => {
    if (onToggleBookmark) return onToggleBookmark();
    try {
      await TrackerApi.add(scholarship.id);
      setAdded(true);
      Alert.alert('Added to your tracker', 'You can follow this scholarship from the Tracker tab.');
    } catch { /* a Premium or login prompt is shown by the app when needed */ }
  };

  return (
    <View style={s.row}>
      <Pressable
        style={({ pressed }) => [s.info, pressed && { opacity: 0.88 }]}
        onPress={() => navigation.navigate('ScholarshipInfo', { id: scholarship.id, name: scholarship.name })}
      >
        <Ionicons name="document-text-outline" size={16} color="#fff" />
        <Text style={s.infoText}>Request Info</Text>
      </Pressable>
      <Pressable style={({ pressed }) => [s.track, tracked && s.trackOn, pressed && { opacity: 0.88 }]} onPress={track}>
        <Ionicons name={tracked ? 'bookmark' : 'bookmark-outline'} size={15} color={tracked ? '#fff' : colors.blue} />
        <Text style={[s.trackText, tracked && { color: '#fff' }]}>{tracked ? 'Tracked' : 'Track'}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', gap: 10 },
  info: { flex: 1.25, flexDirection: 'row', gap: 6, backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 13, alignItems: 'center', justifyContent: 'center' },
  infoText: { fontFamily: fonts.bold, fontSize: 13.5, color: '#fff' },
  track: { flex: 1, flexDirection: 'row', gap: 6, borderWidth: 1.5, borderColor: colors.blue, borderRadius: radius.md, paddingVertical: 11.5, alignItems: 'center', justifyContent: 'center' },
  trackOn: { backgroundColor: colors.blue },
  trackText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.blue },
});
