import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  initConnection, fetchProducts, requestPurchase, finishTransaction,
  purchaseUpdatedListener, purchaseErrorListener,
} from 'expo-iap';
import { colors, fonts, radius, shadow } from '../../theme/colors';
import { APPLICATION_FALLBACK_PRICE, APPLICATION_SKU, ApplicationServiceApi } from '../../api/applicationService';

const tokenOf = (p: any): string | undefined => p?.purchaseToken ?? p?.purchaseTokenAndroid;

const STEPS = [
  { icon: 'card-outline', text: 'Pay once with Google Play. No subscription.' },
  { icon: 'document-text-outline', text: 'Fill in a short form and upload your CV and documents.' },
  { icon: 'search-outline', text: 'We analyse your profile and email you the scholarships you qualify for.' },
  { icon: 'send-outline', text: 'You choose, and we prepare and submit those applications within your week.' },
] as const;

export default function ApplicationServiceScreen() {
  const navigation = useNavigation<any>();
  const [price, setPrice] = useState(APPLICATION_FALLBACK_PRICE);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let upd: any; let err: any; let alive = true;
    (async () => {
      try {
        await initConnection();
        upd = purchaseUpdatedListener(async (purchase: any) => {
          if (purchase?.productId !== APPLICATION_SKU) return;
          try {
            const token = tokenOf(purchase);
            if (!token) throw new Error('No purchase token found.');
            const req = await ApplicationServiceApi.verify(token, purchase.productId);
            await finishTransaction({ purchase, isConsumable: true });
            setBusy(false);
            navigation.replace('ApplicationServiceForm', { id: req.id });
          } catch (e: any) {
            setBusy(false);
            Alert.alert('We could not confirm your payment yet', String(e?.message ?? e) + '\n\nIf you were charged, reopen this screen in a minute. Your purchase will be restored automatically.');
          }
        });
        err = purchaseErrorListener((e: any) => {
          setBusy(false);
          if (/cancel/i.test(`${e?.code ?? ''} ${e?.message ?? ''}`)) return;
          Alert.alert('Payment not completed', String(e?.message ?? 'Please try again.'));
        });
        const result: any[] = ((await fetchProducts({ skus: [APPLICATION_SKU], type: 'in-app' })) as any) ?? [];
        const p = result.find((x) => (x?.id ?? x?.productId) === APPLICATION_SKU);
        if (alive && p?.displayPrice) setPrice(p.displayPrice);
      } catch { /* the button still shows the standard price */ }
      if (alive) setReady(true);
    })();
    return () => { alive = false; upd?.remove?.(); err?.remove?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pay = async () => {
    setBusy(true);
    try {
      await requestPurchase({ type: 'in-app', request: { google: { skus: [APPLICATION_SKU] } } } as any);
    } catch (e: any) {
      setBusy(false);
      if (!/cancel/i.test(String(e?.message ?? ''))) Alert.alert('Payment not started', String(e?.message ?? 'Please try again.'));
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 22, paddingBottom: 60 }}>
      <View style={s.hero}>
        <View style={s.avatar}><Ionicons name="rocket" size={30} color="#fff" /></View>
        <Text style={s.title}>One-Week Application Service</Text>
        <Text style={s.heroBody}>
          A personal, one-to-one service. We analyse your profile, note the scholarships you qualify for, then prepare and submit your applications with you.
        </Text>
        <Text style={s.price}>{price}</Text>
        <Text style={s.priceNote}>one-time payment · 7 days</Text>
      </View>

      <Text style={s.h}>How it works</Text>
      {STEPS.map((st, i) => (
        <View key={i} style={s.step}>
          <View style={s.stepIcon}><Ionicons name={st.icon} size={18} color={colors.blue} /></View>
          <Text style={s.stepText}>{st.text}</Text>
        </View>
      ))}

      <View style={s.note}>
        <Ionicons name="information-circle-outline" size={18} color={colors.inkSoft} />
        <Text style={s.noteText}>
          We cannot promise that any scholarship will be awarded, because that decision belongs to the scholarship provider. Fees charged by scholarship providers or universities are not included. We never ask for your passwords.
        </Text>
      </View>

      <Pressable style={[s.pay, (busy || !ready) && { opacity: 0.6 }]} disabled={busy || !ready} onPress={pay}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.payText}>Pay {price} with Google Play</Text>}
      </Pressable>
      <Text style={s.fine}>One-time payment, not a subscription. Your details form opens right after payment.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: colors.navy, borderRadius: radius.xl, padding: 22, alignItems: 'center', marginBottom: 22, ...shadow.card },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  title: { fontFamily: fonts.extraBold, fontSize: 20, color: '#fff', textAlign: 'center' },
  heroBody: { fontFamily: fonts.regular, fontSize: 13, color: 'rgba(255,255,255,0.8)', textAlign: 'center', lineHeight: 19, marginTop: 10 },
  price: { fontFamily: fonts.extraBold, fontSize: 32, color: '#fff', marginTop: 14 },
  priceNote: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.teal, marginTop: 2 },
  h: { fontFamily: fonts.extraBold, fontSize: 15, color: colors.ink, marginBottom: 12 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  stepIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.ink, flex: 1, lineHeight: 19 },
  note: { flexDirection: 'row', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, marginTop: 8 },
  noteText: { fontFamily: fonts.regular, fontSize: 12, color: colors.inkSoft, flex: 1, lineHeight: 17 },
  pay: { backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 16, alignItems: 'center', marginTop: 18 },
  payText: { fontFamily: fonts.bold, fontSize: 15, color: '#fff' },
  fine: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.inkFaint, textAlign: 'center', marginTop: 10, lineHeight: 16 },
});
