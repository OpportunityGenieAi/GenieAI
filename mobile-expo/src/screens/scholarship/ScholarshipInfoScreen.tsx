import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadow } from '../../theme/colors';
import { ScholarshipInfo, ScholarshipInfoApi } from '../../api/scholarshipInfo';
import { useInterstitialAd } from '../../hooks/useInterstitialAd';

const PENDING = 'Not confirmed. Check the official page.';

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.card}>
      <Text style={s.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Fact({ icon, label, value }: { icon: any; label: string; value?: string }) {
  if (!value) return null;
  return (
    <View style={s.fact}>
      <View style={s.factIcon}><Ionicons name={icon} size={18} color={colors.blue} /></View>
      <View style={{ flex: 1 }}>
        <Text style={s.factLabel}>{label}</Text>
        <Text style={s.factValue}>{value}</Text>
      </View>
    </View>
  );
}

export default function ScholarshipInfoScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { showIfFirstTimeThisSession } = useInterstitialAd();
  const id: string = route.params?.id;

  const [info, setInfo] = useState<ScholarshipInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try { setInfo(await ScholarshipInfoApi.get(id)); } catch { setFailed(true); }
    setLoading(false);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const apply = () => {
    if (!info) return;
    showIfFirstTimeThisSession();
    Linking.openURL(info.official_link).catch(() => {});
  };

  if (loading) return <ActivityIndicator style={{ marginTop: 60 }} color={colors.blue} />;
  if (failed || !info) {
    return (
      <View style={s.center}>
        <Text style={s.muted}>We couldn't load this scholarship just now.</Text>
        <Pressable style={s.retry} onPress={load}><Text style={s.retryText}>Try again</Text></Pressable>
      </View>
    );
  }

  const d = info.details;
  const language = (d?.language ?? []).filter((l) => l.test);
  const interview = d?.interview;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 130 }}>
        <Text style={s.title}>{info.name}</Text>
        <Text style={s.provider}>{info.provider}</Text>
        <View style={s.chips}>
          {[info.country, info.level, info.funding].filter(Boolean).map((c) => (
            <View key={c} style={s.chip}><Text style={s.chipText}>{c}</Text></View>
          ))}
        </View>

        <Card title="About this scholarship">
          <Text style={s.body}>{d?.intro || info.blurb}</Text>
          {!!d?.disciplines?.length && (
            <View style={s.chips}>
              {d.disciplines.map((x) => <View key={x} style={s.tag}><Text style={s.tagText}>{x}</Text></View>)}
            </View>
          )}
        </Card>

        <Card title="At a glance">
          <Fact icon="cash-outline" label="Funding" value={[d?.funding || info.funding, info.funding_amount].filter(Boolean).join(' · ')} />
          <Fact icon="calendar-outline" label="Application period" value={d?.period || info.deadline_window} />
          <Fact icon="pricetag-outline" label="Application fee" value={d?.fee || PENDING} />
        </Card>

        {d ? (
          <>
            <Card title="Admission Requirements">
              {!!d.academic && (
                <View style={s.block}>
                  <View style={s.blockHead}><Ionicons name="school-outline" size={20} color={colors.blue} /><Text style={s.blockTitle}>Academic Requirements</Text></View>
                  <Text style={s.body}>{d.academic}</Text>
                </View>
              )}
              {language.length > 0 && (
                <View style={s.block}>
                  <View style={s.blockHead}><Ionicons name="language-outline" size={20} color={colors.blue} /><Text style={s.blockTitle}>Language Proficiency</Text></View>
                  {language.map((l, i) => (
                    <View key={l.test + i} style={[s.row, i > 0 && s.rowLine]}>
                      <Text style={s.rowLabel}>{l.test}</Text>
                      <Text style={s.rowValue}>{l.score || 'See official page'}</Text>
                    </View>
                  ))}
                </View>
              )}
              {!!interview && (
                <View style={[s.block, s.interviewRow]}>
                  <View style={s.blockHead}><Ionicons name="people-outline" size={20} color={colors.blue} /><Text style={s.blockTitle}>Interview</Text></View>
                  <View style={s.pill}><Text style={s.pillText}>{interview}</Text></View>
                </View>
              )}
            </Card>

            {!!d.documents?.length && (
              <Card title="Required Documents">
                {d.documents.map((x, i) => (
                  <View key={i} style={s.bulletRow}><Text style={s.bullet}>•</Text><Text style={s.bodyFlex}>{x}</Text></View>
                ))}
              </Card>
            )}

            {!!d.process?.length && (
              <Card title="Application Process">
                {d.process.map((x, i) => (
                  <View key={i} style={s.step}>
                    <View style={s.stepLeft}>
                      <View style={s.stepNum}><Text style={s.stepNumText}>{i + 1}</Text></View>
                      {i < d.process!.length - 1 && <View style={s.stepLine} />}
                    </View>
                    <Text style={[s.bodyFlex, { paddingBottom: 16 }]}>{x}</Text>
                  </View>
                ))}
              </Card>
            )}

            {!!d.crucial?.length && (
              <Card title="Important to know">
                {d.crucial.map((x, i) => (
                  <View key={i} style={s.bulletRow}><Ionicons name="alert-circle-outline" size={17} color={colors.amber} style={{ marginTop: 2 }} /><Text style={s.bodyFlex}>{x}</Text></View>
                ))}
              </Card>
            )}
          </>
        ) : (
          <Card title="Requirements">
            <Text style={s.body}>
              Full requirements, documents and the application process for this scholarship are being added. Until then, please read the official page for the latest rules, and use Check Eligibility to see how your profile fits.
            </Text>
          </Card>
        )}

        <Text style={s.disclaimer}>
          {d?.confidence === 'low' ? 'Some details for this scholarship could not be confirmed. ' : ''}
          This summary is a guide. Requirements, fees and dates change, so always confirm them on the official website before you apply.
          {d?.updated ? ` Last updated ${d.updated}.` : ''}
        </Text>
      </ScrollView>

      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable style={({ pressed }) => [s.outline, pressed && { opacity: 0.88 }]} onPress={() => navigation.navigate('Eligibility', { id: info.id, name: info.name })}>
          <Text style={s.outlineText}>Check Eligibility</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [s.fill, pressed && { opacity: 0.88 }]} onPress={apply}>
          <Text style={s.fillText}>Apply Now</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  muted: { fontFamily: fonts.regular, fontSize: 14, color: colors.inkSoft, textAlign: 'center' },
  retry: { backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 11, paddingHorizontal: 22 },
  retryText: { fontFamily: fonts.bold, fontSize: 14, color: '#fff' },
  title: { fontFamily: fonts.extraBold, fontSize: 22, lineHeight: 29, color: colors.ink },
  provider: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.inkSoft, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { backgroundColor: colors.blueTint, borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: 12 },
  chipText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.blue },
  tag: { backgroundColor: colors.pill, borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: 12 },
  tagText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.inkSoft },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 18, marginTop: 16, ...shadow.card },
  cardTitle: { fontFamily: fonts.extraBold, fontSize: 18, color: colors.ink, marginBottom: 12 },
  body: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 23, color: colors.inkSoft },
  bodyFlex: { flex: 1, fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 23, color: colors.inkSoft },
  fact: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginBottom: 14 },
  factIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  factLabel: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.5, color: colors.inkFaint, textTransform: 'uppercase' },
  factValue: { fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 21, color: colors.ink, marginTop: 1 },
  block: { backgroundColor: colors.bg, borderRadius: radius.md, padding: 16, marginBottom: 12 },
  blockHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  blockTitle: { fontFamily: fonts.extraBold, fontSize: 16, color: colors.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  rowLabel: { fontFamily: fonts.regular, fontSize: 14.5, color: colors.inkSoft },
  rowValue: { fontFamily: fonts.extraBold, fontSize: 14.5, color: colors.ink, flexShrink: 1, textAlign: 'right' },
  interviewRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { backgroundColor: colors.pill, borderRadius: radius.pill, paddingVertical: 7, paddingHorizontal: 14 },
  pillText: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.inkSoft },
  bulletRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 10 },
  bullet: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 23, color: colors.ink },
  step: { flexDirection: 'row', gap: 14 },
  stepLeft: { alignItems: 'center', width: 30 },
  stepNum: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontFamily: fonts.extraBold, fontSize: 13, color: '#fff' },
  stepLine: { flex: 1, width: 2, backgroundColor: colors.line, marginVertical: 4 },
  disclaimer: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.inkFaint, marginTop: 18, textAlign: 'center' },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 12, paddingTop: 12, paddingHorizontal: 16, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
  outline: { flex: 1, borderWidth: 1.5, borderColor: colors.blue, borderRadius: 28, paddingVertical: 15, alignItems: 'center' },
  outlineText: { fontFamily: fonts.extraBold, fontSize: 15, color: colors.blue },
  fill: { flex: 1, backgroundColor: colors.blue, borderRadius: 28, paddingVertical: 15, alignItems: 'center' },
  fillText: { fontFamily: fonts.extraBold, fontSize: 15, color: '#fff' },
});
