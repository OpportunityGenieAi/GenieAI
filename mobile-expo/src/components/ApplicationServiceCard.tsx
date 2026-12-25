import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../theme/colors';
import { AppRequest, ApplicationServiceApi, APPLICATION_FALLBACK_PRICE } from '../api/applicationService';

export default function ApplicationServiceCard() {
  const navigation = useNavigation<any>();
  const [waiting, setWaiting] = useState<AppRequest | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      ApplicationServiceApi.mine()
        .then((rows) => { if (alive) setWaiting(rows.find((r) => r.status === 'paid') ?? null); })
        .catch(() => {});
      return () => { alive = false; };
    }, []),
  );

  return (
    <View style={s.card}>
      <View style={s.top}>
        <View style={s.avatar}><Ionicons name="rocket" size={25} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>One-Week Application Service</Text>
          <Text style={s.sub}>We analyse your profile and apply for you</Text>
        </View>
      </View>

      <Text style={s.body}>
        A personal, one-to-one service. We find the scholarships you qualify for, then prepare and submit your applications with you.
      </Text>

      <View style={s.points}>
        <View style={s.point}><Ionicons name="checkmark-circle" size={16} color={colors.green} /><Text style={s.pointText}>Profile analysis and scholarship match</Text></View>
        <View style={s.point}><Ionicons name="checkmark-circle" size={16} color={colors.green} /><Text style={s.pointText}>Application prepared and submitted for you</Text></View>
        <View style={s.point}><Ionicons name="checkmark-circle" size={16} color={colors.green} /><Text style={s.pointText}>One-time payment, no subscription</Text></View>
      </View>

      <View style={s.priceRow}>
        <Text style={s.price}>{APPLICATION_FALLBACK_PRICE}</Text>
        <Text style={s.priceNote}>one time · 7 days</Text>
      </View>

      {waiting && (
        <Pressable style={s.banner} onPress={() => navigation.navigate('ApplicationServiceForm', { id: waiting.id })}>
          <Ionicons name="checkmark-circle" size={18} color={colors.green} />
          <Text style={s.bannerText}>Your service is paid. Tap to finish your details.</Text>
        </Pressable>
      )}

      <Pressable style={({ pressed }) => [s.btn, pressed && { opacity: 0.9 }]} onPress={() => navigation.navigate('ApplicationService')}>
        <Ionicons name="rocket-outline" size={17} color="#fff" />
        <Text style={s.btnText}>Get Started</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 20, marginBottom: 16, ...shadow.card },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.extraBold, fontSize: 16.5, color: colors.ink },
  sub: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.inkSoft, marginTop: 1 },
  body: { fontFamily: fonts.regular, fontSize: 13, color: colors.inkSoft, lineHeight: 19, marginBottom: 12 },
  points: { gap: 7, marginBottom: 14 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pointText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink, flex: 1 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 14 },
  price: { fontFamily: fonts.extraBold, fontSize: 24, color: colors.blue },
  priceNote: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.inkSoft },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#E8F6EF', borderRadius: radius.md, padding: 12, marginBottom: 12 },
  bannerText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.ink, flex: 1 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 14 },
  btnText: { fontFamily: fonts.bold, fontSize: 14.5, color: '#fff' },
});
