import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../theme/colors';
import { useAuth } from '../context/AuthContext';

/** Home: CV Builder banner, plus Scholarship Readiness Score and One-Week Application Service. */
export default function HomeExtras() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const login = (fn: () => void) => () => (user ? fn() : navigation.navigate('Signup'));

  return (
    <>
      <Pressable style={[s.cv, { width: '100%' }]} onPress={() => navigation.navigate('CvIntro')}>
        <View style={s.cvIcon}><Ionicons name="document-text" size={24} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.cvTitle}>Genie Europass CV Builder</Text>
          <Text style={s.cvSub}>Tailored CV, Europass CV or Resume (500 to 800 words) as PDF or Word. One-time $1.99.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#fff" />
      </Pressable>

      <Pressable style={[s.half, { backgroundColor: '#E8F3EC' }]} onPress={login(() => navigation.navigate('ProfileTab'))}>
        <View style={[s.icon, { backgroundColor: '#fff' }]}><Ionicons name="speedometer" size={20} color="#1F7A4D" /></View>
        <View style={{ flex: 1 }}>
          <Text style={[s.label, { color: '#1F7A4D' }]}>Scholarship Readiness Score</Text>
          <Text style={s.sub}>Like a credit score for your applications</Text>
        </View>
      </Pressable>
      <Pressable style={[s.half, { backgroundColor: '#E6EEFB' }]} onPress={login(() => navigation.navigate('ApplicationService'))}>
        <View style={[s.icon, { backgroundColor: '#fff' }]}><Ionicons name="rocket" size={20} color={colors.blue} /></View>
        <View style={{ flex: 1 }}>
          <Text style={[s.label, { color: colors.blue }]}>One-Week Application Service</Text>
          <Text style={s.sub}>We apply for you</Text>
        </View>
      </Pressable>
    </>
  );
}

const s = StyleSheet.create({
  cv: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#3B3F9F', borderRadius: radius.lg, padding: 14, ...shadow.card },
  cvIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  cvTitle: { fontFamily: fonts.extraBold, fontSize: 15, color: '#fff' },
  cvSub: { fontFamily: fonts.regular, fontSize: 11.5, color: 'rgba(255,255,255,0.85)', marginTop: 2, lineHeight: 16 },
  half: { width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.lg, padding: 12, minHeight: 78 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.extraBold, fontSize: 12.5, lineHeight: 16 },
  sub: { fontFamily: fonts.regular, fontSize: 10.5, color: colors.inkSoft, marginTop: 2, lineHeight: 14 },
});
