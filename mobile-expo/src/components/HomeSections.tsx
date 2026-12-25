import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { colors, fonts, radius, shadow } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useScholarships } from '../context/ScholarshipContext';
import { useTracker } from '../context/TrackerContext';
import { HomeApi, HomeScholarship } from '../api/home';
import { PopularCard, POPULAR_CARD_WIDTH } from './PopularCard';
import { LEVEL_TILES, matchesTile } from '../utils/levels';
import { AdBanner } from './AdBanner';
import HomeExtras from './HomeExtras';

/** Home body when nobody is searching: Popular carousel, then the browse tiles. */
export default function HomeSections() {
  const navigation = useNavigation<any>();
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const scholarships = useScholarships();
  const tracker = useTracker();

  const [popular, setPopular] = useState<HomeScholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!focused) return;
    let alive = true;
    HomeApi.popular(12, !!user)
      .then((r) => { if (alive) { setPopular(r); setFailed(false); } })
      .catch(() => { if (alive) setFailed(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [focused, user]);

  const counts = React.useMemo(() => {
    const out: Record<string, number> = {};
    for (const t of LEVEL_TILES) out[t.key] = scholarships.items.filter((x) => matchesTile(t, x.level, x.name)).length;
    return out;
  }, [scholarships.items]);

  const tileW = (width - 44 - 12) / 2;
  const go = (params: any) => navigation.navigate('ScholarshipList', params);
  const needLogin = (fn: () => void) => () => (user ? fn() : navigation.navigate('Signup'));

  return (
    <View>
      <View style={[s.pad, s.sectionRow]}>
        <Text style={s.title}>Popular scholarships</Text>
        <Pressable hitSlop={8} onPress={() => go({ mode: 'popular', title: 'Popular' })}>
          <Text style={s.seeAll}>See all ›</Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginVertical: 40 }} color={colors.blue} />
      ) : popular.length === 0 ? (
        <Text style={[s.pad, s.note]}>{failed ? "Couldn't load scholarships. Pull to retry or check your connection." : 'No scholarships yet.'}</Text>
      ) : (
        <FlatList
          horizontal
          data={popular}
          keyExtractor={(i) => i.id}
          showsHorizontalScrollIndicator={false}
          snapToInterval={POPULAR_CARD_WIDTH + 14}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 8 }}
          renderItem={({ item }) => (
            <PopularCard
              scholarship={item}
              isBookmarked={tracker.isTracked(item.id)}
              onToggleBookmark={() => {
                if (!user) { navigation.navigate('Signup'); return; }
                tracker.toggle(item.id);
              }}
            />
          )}
        />
      )}

      <View style={s.pad}>
        <AdBanner offsetMs={20000} />
        <Text style={[s.title, { marginTop: 14, marginBottom: 12 }]}>Browse scholarships</Text>

        <View style={s.grid}>
          <Pressable style={[s.tile, s.hero, { width: tileW, backgroundColor: colors.blue }]} onPress={needLogin(() => navigation.navigate('MatchTab'))}>
            <View style={[s.icon, { backgroundColor: 'rgba(255,255,255,0.2)' }]}><Ionicons name="flash" size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.heroLabel}>See my matches</Text>
              <Text style={s.heroSub}>Premium</Text>
            </View>
          </Pressable>
          <Pressable style={[s.tile, s.hero, { width: tileW, backgroundColor: colors.navy }]} onPress={needLogin(() => navigation.navigate('AdvisorTab'))}>
            <View style={[s.icon, { backgroundColor: 'rgba(255,255,255,0.2)' }]}><Ionicons name="chatbubbles" size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.heroLabel}>Talk to Advisor</Text>
              <Text style={s.heroSub}>Premium</Text>
            </View>
          </Pressable>
          <HomeExtras />
          <Pressable
            style={[s.tile, s.hero, { width: '100%', backgroundColor: '#0F8A7E' }]}
            onPress={() => go({ mode: 'noielts', title: 'Without IELTS' })}
          >
            <View style={[s.icon, { backgroundColor: 'rgba(255,255,255,0.2)' }]}><Ionicons name="checkmark-done" size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.heroLabel}>Scholarships without IELTS</Text>
              <Text style={s.heroSub}>Where the listing says IELTS isn't required</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#fff" />
          </Pressable>

          {LEVEL_TILES.map((t) => (
            <Pressable
              key={t.key}
              style={({ pressed }) => [s.tile, { width: tileW, backgroundColor: t.bg }, pressed && { opacity: 0.9 }]}
              onPress={() => go({ mode: 'level', level: t.key, title: t.label })}
            >
              <View style={[s.icon, { backgroundColor: colors.card }]}><Ionicons name={t.icon as any} size={20} color={t.fg} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[s.label, { color: t.fg }]} numberOfLines={2}>{t.label}</Text>
                {scholarships.items.length > 0 && <Text style={s.count}>{counts[t.key]} listed</Text>}
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  pad: { paddingHorizontal: 22 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, marginTop: 4 },
  title: { fontFamily: fonts.extraBold, fontSize: 19, color: colors.ink },
  seeAll: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.blue },
  note: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.inkSoft, paddingVertical: 24, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.lg, paddingHorizontal: 12, paddingVertical: 14, minHeight: 72 },
  hero: { ...shadow.card },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.extraBold, fontSize: 13.5, lineHeight: 17 },
  count: { fontFamily: fonts.medium, fontSize: 11, color: colors.inkSoft, marginTop: 2 },
  heroLabel: { fontFamily: fonts.extraBold, fontSize: 14, color: '#fff', lineHeight: 18 },
  heroSub: { fontFamily: fonts.medium, fontSize: 11.5, color: 'rgba(255,255,255,0.8)', marginTop: 1 },
});
