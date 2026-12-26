import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { CvApi } from '../api/cv';

/** Home: the Genie Europass CV Builder banner (shown once the server switch is on). */
export default function HomeExtras() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const [cvOn, setCvOn] = useState(false);

  useEffect(() => {
    let alive = true;
    CvApi.enabled().then((r) => { if (alive) setCvOn(!!r?.enabled); }).catch(() => { if (alive) setCvOn(false); });
    return () => { alive = false; };
  }, [user]);

  if (!cvOn) return null;
  return (
    <Pressable style={[s.cv, { width: '100%' }]} onPress={() => navigation.navigate('CvIntro')}>
      <View style={s.cvIcon}><Ionicons name="document-text" size={24} color="#fff" /></View>
      <View style={{ flex: 1 }}>
        <Text style={s.cvTitle}>Genie Europass CV Builder</Text>
        <Text style={s.cvSub}>Tailored CV, Europass CV or Resume (500 to 800 words) as PDF or Word. One-time $1.99.</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#fff" />
    </Pressable>
  );
}

const s = StyleSheet.create({
  cv: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#3B3F9F', borderRadius: radius.lg, padding: 14, ...shadow.card },
  cvIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  cvTitle: { fontFamily: fonts.extraBold, fontSize: 15, color: '#fff' },
  cvSub: { fontFamily: fonts.regular, fontSize: 11.5, color: 'rgba(255,255,255,0.85)', marginTop: 2, lineHeight: 16 },
});
