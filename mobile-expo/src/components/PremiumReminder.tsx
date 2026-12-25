import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { radius } from '../theme/colors';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const EVERY_MS = 72 * 60 * 60 * 1000;   // show at most once every 3 days
const CHECK_GAP_MS = 30 * 60 * 1000;    // and never look more than once every 30 minutes
const FALLBACK_PRICE = '$2.99';         // shown only if Google Play's own price can't be read
const MONO = Platform.select({ android: 'monospace', ios: 'Menlo', default: 'monospace' });

function openScreens(state: any): string {
  const names: string[] = [];
  let s = state;
  while (s && s.routes) {
    const r = s.routes[s.index ?? 0];
    if (r?.name) names.push(String(r.name));
    s = r?.state;
  }
  return names.join('/');
}

/** Price of the monthly plan as Google Play shows it. Falls back to FALLBACK_PRICE. */
async function monthlyPrice(): Promise<string> {
  try {
    const { initConnection, fetchProducts } = require('expo-iap');
    await initConnection();
    const list: any[] = ((await fetchProducts({ skus: ['premium_monthly'], type: 'subs' })) as any) ?? [];
    return list[0]?.displayPrice || FALLBACK_PRICE;
  } catch {
    return FALLBACK_PRICE;
  }
}

/** A small reminder, every 3 days, for signed-in users who are not Premium yet. */
export default function PremiumReminder() {
  const { user } = useAuth();
  const navigation = useNavigation<any>();
  const [visible, setVisible] = useState(false);
  const [price, setPrice] = useState(FALLBACK_PRICE);
  const lastCheck = useRef(0);
  const busy = useRef(false);

  const check = useCallback(async () => {
    if (!user || busy.current) return;
    if (Date.now() - lastCheck.current < CHECK_GAP_MS) return;
    lastCheck.current = Date.now();
    busy.current = true;
    try {
      const key = `og_premium_reminder_${user.id}`;
      const last = Number(await SecureStore.getItemAsync(key)) || 0;
      if (!last) { await SecureStore.setItemAsync(key, String(Date.now())); return; } // the 3 days start now
      if (Date.now() - last < EVERY_MS) return;
      if (openScreens(navigation.getState?.()).includes('Upgrade')) return;
      const status: any = await api.get('/subscription/status', { auth: true });
      if (status?.premium) return;
      setPrice(await monthlyPrice());
      await SecureStore.setItemAsync(key, String(Date.now()));
      setVisible(true);
    } catch { /* offline or not signed in: try again later */ }
    finally { busy.current = false; }
  }, [user, navigation]);

  useEffect(() => {
    if (!user) return;
    const t = setTimeout(check, 8000); // let the home screen and other pop-ups settle first
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') check(); });
    return () => { clearTimeout(t); sub.remove(); };
  }, [user, check]);

  if (!visible) return null;
  const go = () => { setVisible(false); navigation.navigate('Upgrade'); };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setVisible(false)}>
      <View style={s.backdrop}>
        <View style={s.card}>
          <View style={s.head}>
            <Ionicons name="hardware-chip-outline" size={18} color="#EADFFF" />
            <Text style={s.headText}>{'> SYSTEM_MESSAGE'}</Text>
          </View>
          <Text style={s.body}>
            {'Go Premium and unlock:\n'}
            {'• Unlimited eligibility checks\n'}
            {'• Scholarship recommendations\n'}
            {'• Chat with the AI Advisor\n\n'}
            {`3 days free, then ${price} a month.`}
          </Text>
          <Pressable style={({ pressed }) => [s.accept, pressed && { opacity: 0.88 }]} onPress={go}>
            <Text style={s.acceptText}>GO PREMIUM</Text>
          </Pressable>
          <Pressable style={s.later} onPress={() => setVisible(false)} hitSlop={8}>
            <Text style={s.laterText}>maybe later</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,10,45,0.65)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { width: '100%', maxWidth: 340, backgroundColor: '#7352C9', borderRadius: radius.lg, borderWidth: 1, borderColor: '#A58BE8', padding: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  headText: { fontFamily: MONO, fontSize: 11.5, color: '#EADFFF', letterSpacing: 1 },
  body: { fontFamily: MONO, fontSize: 12.5, lineHeight: 19, color: '#FFFFFF', marginBottom: 16 },
  accept: { backgroundColor: '#FFFFFF', borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' },
  acceptText: { fontFamily: MONO, fontSize: 13, fontWeight: '700', color: '#6A47C2', letterSpacing: 1 },
  later: { alignItems: 'center', paddingTop: 14 },
  laterText: { fontFamily: MONO, fontSize: 12, color: 'rgba(255,255,255,0.85)' },
});
