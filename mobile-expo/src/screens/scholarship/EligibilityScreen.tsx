import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../../theme/colors';
import { Eligibility, ScholarshipInfoApi } from '../../api/scholarshipInfo';

const STEPS = [
  'Reading the scholarship requirements…',
  'Checking your academic profile…',
  'Comparing it with your readiness score…',
  'Preparing your advice…',
];

const VERDICT: Record<string, { label: string; color: string }> = {
  strong: { label: 'Strong fit', color: colors.green },
  good: { label: 'Good fit', color: colors.green },
  partial: { label: 'Partly meets the requirements', color: colors.amber },
  low: { label: 'Needs strengthening', color: colors.red },
};

function List({ title, icon, color, items }: { title: string; icon: any; color: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <View style={s.card}>
      <View style={s.head}><Ionicons name={icon} size={20} color={color} /><Text style={s.headText}>{title}</Text></View>
      {items.map((x, i) => (
        <View key={i} style={s.item}><Text style={[s.dot, { color }]}>•</Text><Text style={s.itemText}>{x}</Text></View>
      ))}
    </View>
  );
}

export default function EligibilityScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { id, name } = route.params as { id: string; name?: string };

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<Eligibility | null>(null);
  const [error, setError] = useState<{ text: string; premium?: boolean; profile?: boolean } | null>(null);

  const run = useCallback(async () => {
    setLoading(true); setError(null); setResult(null); setStep(0);
    try {
      setResult(await ScholarshipInfoApi.eligibility(id));
    } catch (e: any) {
      const status = Number(e?.status ?? e?.response?.status) || 0;
      const raw = String(e?.detail ?? e?.message ?? '');
      if (status === 402) setError({ text: 'Checking your eligibility is part of OpportunityGenie Premium.', premium: true });
      else if (status === 400) setError({ text: raw || 'Add your academic details in your Profile first.', profile: true });
      else if (status === 429 || status === 503) setError({ text: raw || 'The advisor is busy right now. Please try again in a few minutes.' });
      else if (status === 401 || status === 403) setError({ text: 'Please log in to check your eligibility.' });
      else setError({ text: "We couldn't complete the check just now. Please try again." });
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { run(); }, [run]);
  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setStep((n) => Math.min(n + 1, STEPS.length - 1)), 1800);
    return () => clearInterval(t);
  }, [loading]);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
      <View style={s.top}>
        <View style={s.avatar}><Ionicons name="sparkles" size={22} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.advisor}>AI Advisor</Text>
          <Text style={s.sub} numberOfLines={2}>Eligibility check · {name ?? result?.scholarship ?? 'Scholarship'}</Text>
        </View>
      </View>

      {loading && (
        <View style={s.loading}>
          <ActivityIndicator size="large" color={colors.blue} />
          <Text style={s.loadingText}>{STEPS[step]}</Text>
        </View>
      )}

      {error && (
        <View style={s.card}>
          <Text style={s.errText}>{error.text}</Text>
          {error.premium && (
            <Pressable style={s.primary} onPress={() => navigation.navigate('Upgrade')}><Text style={s.primaryText}>See Premium</Text></Pressable>
          )}
          {error.profile && (
            <Pressable style={s.primary} onPress={() => navigation.navigate('Main', { screen: 'Profile' })}><Text style={s.primaryText}>Open my profile</Text></Pressable>
          )}
          {!error.premium && !error.profile && (
            <Pressable style={s.primary} onPress={run}><Text style={s.primaryText}>Try again</Text></Pressable>
          )}
        </View>
      )}

      {result && (
        <>
          <View style={[s.card, { alignItems: 'center' }]}>
            <Text style={s.scoreLabel}>YOUR ELIGIBILITY SCORE</Text>
            <View style={[s.ring, { borderColor: (VERDICT[result.verdict] ?? VERDICT.partial).color }]}>
              <Text style={[s.score, { color: (VERDICT[result.verdict] ?? VERDICT.partial).color }]}>{result.score}</Text>
              <Text style={s.outOf}>out of 100</Text>
            </View>
            <Text style={[s.verdict, { color: (VERDICT[result.verdict] ?? VERDICT.partial).color }]}>
              {(VERDICT[result.verdict] ?? VERDICT.partial).label}
            </Text>
            {!!result.summary && <Text style={s.summary}>{result.summary}</Text>}
          </View>

          <List title="What matches" icon="checkmark-circle" color={colors.green} items={result.strengths} />
          <List title="Areas to strengthen" icon="alert-circle" color={colors.amber} items={result.gaps} />
          <List title="My advice" icon="bulb" color={colors.blue} items={result.advice} />

          <Pressable style={s.primary} onPress={() => navigation.navigate('AdvisorChat')}>
            <Text style={s.primaryText}>Ask the Advisor a follow-up question</Text>
          </Pressable>
          <Text style={s.fine}>
            This score shows how well your profile fits the published requirements. It is not a prediction of whether you will be selected. Always confirm the requirements on the official website.
          </Text>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  advisor: { fontFamily: fonts.extraBold, fontSize: 18, color: colors.ink },
  sub: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.inkSoft, marginTop: 1 },
  loading: { alignItems: 'center', paddingVertical: 60, gap: 18 },
  loadingText: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.inkSoft },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 18, marginBottom: 14, ...shadow.card },
  errText: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 22, color: colors.ink, marginBottom: 14 },
  scoreLabel: { fontFamily: fonts.extraBold, fontSize: 11.5, letterSpacing: 1, color: colors.inkFaint },
  ring: { width: 138, height: 138, borderRadius: 69, borderWidth: 9, alignItems: 'center', justifyContent: 'center', marginVertical: 16 },
  score: { fontFamily: fonts.extraBold, fontSize: 44, lineHeight: 50 },
  outOf: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.inkFaint },
  verdict: { fontFamily: fonts.extraBold, fontSize: 17 },
  summary: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.inkSoft, textAlign: 'center', marginTop: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  headText: { fontFamily: fonts.extraBold, fontSize: 16, color: colors.ink },
  item: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  dot: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 22 },
  itemText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.inkSoft },
  primary: { backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  primaryText: { fontFamily: fonts.bold, fontSize: 14.5, color: '#fff' },
  fine: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 17, color: colors.inkFaint, textAlign: 'center', marginTop: 14 },
});
