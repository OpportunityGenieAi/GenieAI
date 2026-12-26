import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { CvApi } from '../api/cv';

/** Profile card for the Genie Europass CV Builder (hidden until the server switch is on). */
export default function CvProfileCard() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const [on, setOn] = useState(false);

  useEffect(() => {
    let alive = true;
    CvApi.enabled().then((r) => { if (alive) setOn(!!r?.enabled); }).catch(() => { if (alive) setOn(false); });
    return () => { alive = false; };
  }, [user]);

  if (!on) return null;
  return (
    <View style={s.card}>
      <View style={s.top}>
        <View style={s.avatar}><Ionicons name="document-text" size={25} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Genie Europass CV Builder</Text>
          <Text style={s.sub}>CV, Europass CV or Resume in minutes</Text>
        </View>
      </View>
      <Text style={s.body}>
        Pick a template, fill in your details, and download a tailored 500 to 800 word document as a PDF or Word file.
      </Text>
      <View style={s.priceRow}>
        <Text style={s.price}>$1.99</Text>
        <Text style={s.priceNote}>one time</Text>
      </View>
      <Pressable style={({ pressed }) => [s.btn, pressed && { opacity: 0.9 }]} onPress={() => navigation.navigate('CvIntro')}>
        <Ionicons name="document-text-outline" size={17} color="#fff" />
        <Text style={s.btnText}>Create my CV</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 20, marginBottom: 16, ...shadow.card },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#3B3F9F', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.extraBold, fontSize: 16.5, color: colors.ink },
  sub: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.inkSoft, marginTop: 1 },
  body: { fontFamily: fonts.regular, fontSize: 13, color: colors.inkSoft, lineHeight: 19, marginBottom: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 14 },
  price: { fontFamily: fonts.extraBold, fontSize: 24, color: '#3B3F9F' },
  priceNote: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.inkSoft },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#3B3F9F', borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 16 },
  btnText: { fontFamily: fonts.bold, fontSize: 14.5, color: '#fff' },
});
