import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius } from '../theme/colors';
import { daysLeft } from '../utils/scholarshipUi';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pretty(d: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : d;
}

/** Deadline countdown for a saved scholarship, plus whether we will remind you. */
export default function DeadlineLine({ deadline, status }: { deadline?: string | null; status: string }) {
  const remindable = status === 'saved';
  const left = daysLeft(deadline);

  if (!deadline) {
    return (
      <View style={s.wrap}>
        <Text style={s.muted}>No deadline date listed yet, so no reminder. Check the official page.</Text>
      </View>
    );
  }
  if (left === null) {
    return (
      <View style={s.wrap}>
        <Text style={s.muted}>Deadline passed ({pretty(deadline)})</Text>
      </View>
    );
  }
  const tone = left <= 2 ? colors.red : left <= 7 ? colors.amber : colors.blue;
  const label = left === 0 ? 'Closes today' : left === 1 ? '1 day left' : `${left} days left`;
  return (
    <View style={s.wrap}>
      <View style={[s.chip, { borderColor: tone }]}>
        <Ionicons name="alarm-outline" size={13} color={tone} />
        <Text style={[s.chipText, { color: tone }]}>{label}</Text>
      </View>
      <Text style={s.date}>Closes {pretty(deadline)}</Text>
      {remindable && (
        <Text style={s.remind}>
          {left > 7 ? 'Reminders: 7 days and 48 hours before' : left > 2 ? 'Reminder: 48 hours before' : 'Final reminder sent at 48 hours'}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginTop: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  chipText: { fontFamily: fonts.bold, fontSize: 11.5 },
  date: { fontFamily: fonts.regular, fontSize: 12, color: colors.inkSoft, marginTop: 5 },
  remind: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.blue, marginTop: 2 },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.inkFaint },
});
