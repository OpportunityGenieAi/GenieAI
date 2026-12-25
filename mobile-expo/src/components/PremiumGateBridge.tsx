import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { PremiumGate } from '../api/premiumGate';
import { api } from '../api/client';
import { TrialDetails, trialDetails } from '../api/trialInfo';
import { fonts } from '../theme/colors';

type Feature = 'match' | 'eligibility' | 'advisor';

const GATED = /match|advisor/i;
const MATCH_ENTRY = /match/i; // every time the user lands on Match

/** Names of every screen currently open, e.g. "Main/Tabs/Match". */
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

/** Which feature did the user just hit? Decided from the request address, then from the open screen. */
function featureOf(url: string, screens: string): Feature {
  const u = (url || '').toLowerCase();
  if (/advisor|chat/.test(u)) return 'advisor';
  if (/eligib/.test(u)) return 'eligibility';
  if (/match|recommend/.test(u)) return 'match';
  if (/advisor/i.test(screens)) return 'advisor';
  if (/match/i.test(screens)) return 'match';
  return 'eligibility';
}

const FALLBACK: TrialDetails = { days: 3, price: '$2.99', period: 'month' };

const COPY: Record<Feature, { title: string; body: (d: TrialDetails) => string; bullets: [string, string][] }> = {
  match: {
    title: 'See Your Matches Free for 3 Days',
    body: (d) =>
      `See your matches for the first ${d.days} days at $0, then go premium at only ${d.price}/${d.period} and access unlimited recommendations, chat with the AI Advisor and check your eligibility score for any scholarship.`,
    bullets: [
      ['Scholarship Matches: ', 'Get matched to scholarships you have a high chance of winning.'],
      ['Unlimited Recommendations: ', 'Fresh picks based on your profile.'],
      ['AI Advisor + Eligibility Scores: ', 'Chat with the Advisor and check any scholarship.'],
    ],
  },
  eligibility: {
    title: 'Check Your Eligibility Free for 3 Days',
    body: (d) =>
      `Check your eligibility scores for any scholarship for the first ${d.days} days at $0, then go premium at only ${d.price}/${d.period} and access your scholarship matches, unlimited AI Advisor, unlimited eligibility checks and personal guidance and support.`,
    bullets: [
      ['Unlimited Eligibility Checks: ', 'Check your score for any scholarship.'],
      ['Scholarship Matches: ', 'See where your profile fits best.'],
      ['AI Advisor: ', 'Personal guidance and support.'],
    ],
  },
  advisor: {
    title: 'Chat With the AI Advisor Free for 3 Days',
    body: (d) =>
      `Chat with the AI Advisor for the first ${d.days} days at $0, then go premium at only ${d.price}/${d.period} and get access to eligibility check scores for any scholarship and get matched to scholarships you have a high chance of winning.`,
    bullets: [
      ['Unlimited AI Advisor: ', 'Ask anything about eligibility and applications.'],
      ['Eligibility Check Scores: ', 'For any scholarship.'],
      ['Scholarship Matches: ', 'Scholarships you have a high chance of winning.'],
    ],
  },
};

export default function PremiumGateBridge() {
  const navigation = useNavigation<any>();
  const pending = useRef<Feature | null>(null); // a Match/Advisor request failed while the user was elsewhere
  const open = useRef(false);
  const [view, setView] = useState<{ feature: Feature; trial: TrialDetails } | null>(null);

  const close = () => { open.current = false; setView(null); };
  const start = () => { close(); navigation.navigate('Upgrade'); };

  useEffect(() => {
    const onGatedScreen = (state?: any) => GATED.test(openScreens(state ?? navigation.getState?.()));

    const show = async (feature: Feature) => {
      if (open.current) return;
      open.current = true;
      pending.current = null;
      const t = (await trialDetails().catch(() => null)) ?? FALLBACK;
      setView({ feature, trial: t });
    };

    const unsubGate = PremiumGate.subscribe(() => {
      const url = String((PremiumGate as any).lastUrl ?? '');
      const feature = featureOf(url, openScreens(navigation.getState?.()));
      // Eligibility checks are always started by the user, so ask right away. Match/Advisor wait for their tab.
      if (feature === 'eligibility' || onGatedScreen()) show(feature);
      else pending.current = feature;
    });

    let onMatch = false;
    const unsubNav = navigation.addListener?.('state', (e: any) => {
      const path = openScreens(e?.data?.state ?? navigation.getState?.());
      if (pending.current && onGatedScreen(e?.data?.state)) show(pending.current);
      const nowOnMatch = MATCH_ENTRY.test(path);
      if (nowOnMatch && !onMatch) {
        api.get('/subscription/status', { auth: true })
          .then((st: any) => { if (st && st.premium === false) show('match'); })
          .catch(() => {});
      }
      onMatch = nowOnMatch;
    });

    return () => { unsubGate?.(); unsubNav?.(); };
  }, [navigation]);

  const c = view ? COPY[view.feature] : null;
  const days = view?.trial.days ?? 3;
  return (
    <Modal visible={!!view} transparent animationType="fade" onRequestClose={close}>
      <View style={s.overlay}>
        <View style={s.card}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 22 }}>
            <View style={s.pill}><Text style={s.pillText}>{days} DAYS FREE</Text></View>
            <Text style={s.title}>{c?.title}</Text>
            <Text style={s.sub}>{view ? c!.body(view.trial) : ''}</Text>
            <View style={s.rule} />
            {c?.bullets.map(([b, t]) => (
              <Text key={b} style={s.bullet}><Text style={s.bold}>{b}</Text>{t}</Text>
            ))}
            <Pressable style={({ pressed }) => [s.cta, pressed && { opacity: 0.88 }]} onPress={start}>
              <Text style={s.ctaText}>START MY FREE TRIAL</Text>
            </Pressable>
            <Pressable onPress={close} style={s.later} hitSlop={8}>
              <Text style={s.laterText}>Maybe Later</Text>
            </Pressable>
            <Text style={s.legal}>
              Pay through Google Play. After the {days}-day free trial your subscription renews at {view?.trial.price} per {view?.trial.period}. Cancel any time in Google Play before the trial ends to avoid being charged.
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const NAVY = '#16294A';
const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(5,12,28,0.72)', justifyContent: 'center', padding: 18 },
  card: { backgroundColor: NAVY, borderRadius: 22, maxHeight: '92%', overflow: 'hidden' },
  pill: { alignSelf: 'center', backgroundColor: 'rgba(52,199,120,0.16)', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 14, marginBottom: 14 },
  pillText: { fontFamily: fonts.extraBold, fontSize: 12, letterSpacing: 0.6, color: '#3DDC97' },
  title: { fontFamily: fonts.extraBold, fontSize: 23, lineHeight: 29, color: '#fff', textAlign: 'center' },
  sub: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: '#E6EEFB', textAlign: 'center', marginTop: 10 },
  rule: { height: 1, backgroundColor: 'rgba(255,255,255,0.14)', marginVertical: 18 },
  bullet: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: '#DCE6F6', marginBottom: 12 },
  bold: { fontFamily: fonts.extraBold, color: '#fff' },
  cta: { backgroundColor: '#8EE0D2', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 12 },
  ctaText: { fontFamily: fonts.extraBold, fontSize: 15.5, letterSpacing: 0.4, color: NAVY },
  later: { alignSelf: 'center', paddingVertical: 14 },
  laterText: { fontFamily: fonts.bold, fontSize: 14, color: '#C9D8EF' },
  legal: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 17, color: '#9FB2D1', textAlign: 'center' },
});
