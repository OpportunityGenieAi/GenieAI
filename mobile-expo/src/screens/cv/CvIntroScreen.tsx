import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { CV_FALLBACK_PRICE, CV_SKU } from '../../api/cv';
import { WHY_POINTS } from './cvTemplates';

export default function CvIntroScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const [price, setPrice] = useState(CV_FALLBACK_PRICE);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const iap: any = require('expo-iap');
        await iap.initConnection();
        const res: any[] = (await iap.fetchProducts({ skus: [CV_SKU], type: 'in-app' })) ?? [];
        const p = res.find((x) => (x?.id ?? x?.productId) === CV_SKU);
        if (alive && p?.displayPrice) setPrice(p.displayPrice);
      } catch { /* the standard price stays */ }
    })();
    return () => { alive = false; };
  }, []);

  const start = () => (user ? navigation.navigate('CvBuilder') : navigation.navigate('Signup'));

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 22, paddingBottom: 60 }}>
      <View style={s.hero}>
        <View style={s.badge}><Ionicons name="document-text" size={30} color="#fff" /></View>
        <Text style={s.title}>Genie Europass CV Builder</Text>
        <Text style={s.body}>
          Fill in your details once and get a clear, tailored CV, Europass CV or Resume of about 500 to 800 words, ready to download as a PDF or a Word document.
        </Text>
        <Text style={s.price}>{price}</Text>
        <Text style={s.priceNote}>one-time payment through Google Play</Text>
      </View>

      <Text style={s.h}>Why Students & Professionals Love Genie Europass CV</Text>
      {WHY_POINTS.map((p) => (
        <View key={p.title} style={s.point}>
          <Ionicons name="checkmark-circle" size={22} color={colors.green} />
          <View style={{ flex: 1 }}>
            <Text style={s.pointTitle}>{p.title}</Text>
            <Text style={s.pointBody}>{p.body}</Text>
          </View>
        </View>
      ))}

      <Text style={[s.h, { marginTop: 18 }]}>How it works</Text>
      {['Choose CV, Europass CV or Resume', 'Pick your profession, or a specific scholarship', 'Swipe through the templates and choose one', 'Fill in your details', `Pay ${price} once, then download your PDF or Word file`].map((t, i) => (
        <View key={i} style={s.step}>
          <View style={s.num}><Text style={s.numText}>{i + 1}</Text></View>
          <Text style={s.stepText}>{t}</Text>
        </View>
      ))}

      <Pressable style={s.cta} onPress={start}>
        <Text style={s.ctaText}>{user ? 'Create my CV' : 'Sign in to create my CV'}</Text>
      </Pressable>
      <Text style={s.fine}>
        We only use what you enter. We never make up grades, dates or qualifications. Your payment covers a few downloads, so you can switch between PDF and Word.
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: '#3B3F9F', borderRadius: radius.xl, padding: 22, alignItems: 'center', marginBottom: 22, ...shadow.card },
  badge: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  title: { fontFamily: fonts.extraBold, fontSize: 21, color: '#fff', textAlign: 'center' },
  body: { fontFamily: fonts.regular, fontSize: 13.5, color: 'rgba(255,255,255,0.85)', textAlign: 'center', lineHeight: 20, marginTop: 10 },
  price: { fontFamily: fonts.extraBold, fontSize: 32, color: '#fff', marginTop: 14 },
  priceNote: { fontFamily: fonts.medium, fontSize: 12.5, color: '#BFC6FF', marginTop: 2 },
  h: { fontFamily: fonts.extraBold, fontSize: 16, color: colors.ink, marginBottom: 12 },
  point: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  pointTitle: { fontFamily: fonts.extraBold, fontSize: 14, color: colors.ink },
  pointBody: { fontFamily: fonts.regular, fontSize: 13, color: colors.inkSoft, lineHeight: 19, marginTop: 2 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: fonts.extraBold, fontSize: 13, color: colors.blue },
  stepText: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.ink, flex: 1 },
  cta: { backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  ctaText: { fontFamily: fonts.bold, fontSize: 15, color: '#fff' },
  fine: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.inkFaint, textAlign: 'center', marginTop: 10, lineHeight: 16 },
});
