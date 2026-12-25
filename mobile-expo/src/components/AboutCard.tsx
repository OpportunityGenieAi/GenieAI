import React from 'react';
import { Alert, Linking, Pressable, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius, shadow, isDark } from '../theme/colors';

const PLAY_URL = 'https://play.google.com/store/apps/details?id=opportunitygenie.org';
const SHARE_MESSAGE = `Get matched to scholarships with OpportunityGenie AI: ${PLAY_URL}`;
const CONTACT_EMAIL = 'info@opportunitygenie.org';

async function applyTheme(dark: boolean) {
  try {
    const SecureStore = require('expo-secure-store');
    SecureStore.setItem('og_theme', dark ? 'dark' : 'light');
  } catch {
    Alert.alert('Could not save', 'Your theme could not be saved on this device.');
    return;
  }
  try {
    const Updates = require('expo-updates');
    await Updates.reloadAsync(); // restart so every screen picks up the colours
  } catch {
    Alert.alert('Theme saved', 'Close the app fully and open it again to see the change.');
  }
}

function Row({ icon, label, sub, onPress, right }: {
  icon: any; label: string; sub?: string; onPress?: () => void; right?: React.ReactNode;
}) {
  return (
    <Pressable style={({ pressed }) => [s.row, pressed && onPress ? { opacity: 0.7 } : null]} onPress={onPress} disabled={!onPress}>
      <View style={s.icon}><Ionicons name={icon} size={19} color={colors.blue} /></View>
      <View style={{ flex: 1 }}>
        <Text style={s.label}>{label}</Text>
        {sub ? <Text style={s.sub}>{sub}</Text> : null}
      </View>
      {right ?? <Ionicons name="chevron-forward" size={18} color={colors.inkFaint} />}
    </Pressable>
  );
}

/** Dark mode, Share app, Contact us and Rate the app. */
export default function AboutCard() {
  const share = () => { Share.share({ message: SHARE_MESSAGE }).catch(() => {}); };
  const contact = () => {
    Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('OpportunityGenie AI')}`)
      .catch(() => Alert.alert('No email app found', `Write to us at ${CONTACT_EMAIL}`));
  };
  const rate = async () => {
    try { await Linking.openURL('market://details?id=opportunitygenie.org'); }
    catch { Linking.openURL(PLAY_URL).catch(() => {}); }
  };

  return (
    <View style={s.card}>
      <Text style={s.title}>App</Text>
      <Row
        icon="moon-outline"
        label="Dark mode"
        sub="The app restarts to apply it"
        right={
          <Switch
            value={isDark}
            onValueChange={applyTheme}
            trackColor={{ false: colors.line, true: colors.blue }}
            thumbColor="#fff"
          />
        }
      />
      <Row icon="share-social-outline" label="Share app" onPress={share} />
      <Row icon="mail-outline" label="Contact us" sub={CONTACT_EMAIL} onPress={contact} />
      <Row icon="star-outline" label="Rate the app" onPress={rate} />
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 18, marginBottom: 16, ...shadow.card },
  title: { fontFamily: fonts.extraBold, fontSize: 15.5, color: colors.ink, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.ink },
  sub: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.inkSoft, marginTop: 1 },
});
