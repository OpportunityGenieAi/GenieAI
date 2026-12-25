import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors, fonts, radius } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useTracker } from '../../context/TrackerContext';
import { ScholarshipsApi } from '../../api/scholarships';
import { HomeApi, HomeScholarship } from '../../api/home';
import { ListCard } from '../../components/ListCard';
import { AdBanner } from '../../components/AdBanner';
import { NativeAdCard } from '../../components/NativeAdCard';
import { matchesTile, tileByKey } from '../../utils/levels';

type Mode = 'popular' | 'all' | 'level' | 'noielts';

const MID_ADS: Record<number, number> = { 5: 20000, 19: 40000 };
const NATIVE_EVERY = 7;

/** "See all", a level, or Without IELTS: one vertical list you can scroll and search. */
export default function ScholarshipListScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();
  const tracker = useTracker();

  const [mode, setMode] = useState<Mode>(route.params?.mode || 'all');
  const [levelKey] = useState<string | undefined>(route.params?.level);
  const [title, setTitle] = useState<string>(route.params?.title || 'All scholarships');
  const [items, setItems] = useState<HomeScholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => { navigation.setOptions({ title }); }, [title, navigation]);
  useEffect(() => { if (user) tracker.fetch(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user]);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      let data: HomeScholarship[];
      if (mode === 'popular') data = await HomeApi.popular(2000, !!user);
      else if (mode === 'noielts') data = await HomeApi.noIelts(!!user);
      else {
        data = await ScholarshipsApi.list({ auth: !!user });
        if (mode === 'level') {
          const tile = tileByKey(levelKey);
          if (tile) data = data.filter((x) => matchesTile(tile, x.level, x.name));
        }
      }
      setItems(data);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [mode, levelKey, user]);

  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((x) =>
      x.name.toLowerCase().includes(q) || x.provider.toLowerCase().includes(q) ||
      x.country.toLowerCase().includes(q) || (x.field || '').toLowerCase().includes(q));
  }, [items, query]);

  const clearFilter = () => { setMode('all'); setTitle('All scholarships'); };

  const header = (
    <View style={{ paddingBottom: 8 }}>
      <View style={s.search}>
        <Ionicons name="search" size={17} color={colors.blue} />
        <TextInput
          style={s.searchInput}
          placeholder="Search in this list…"
          placeholderTextColor={colors.inkSoft}
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <View style={s.filterRow}>
        {mode !== 'all' && (
          <Pressable style={s.filter} onPress={clearFilter} accessibilityLabel={`Remove ${title} filter`}>
            <Text style={s.filterText}>{title}</Text>
            <Ionicons name="close" size={15} color="#fff" />
          </Pressable>
        )}
        {!loading && <Text style={s.count}>{shown.length} scholarship{shown.length === 1 ? '' : 's'}</Text>}
      </View>
      {mode === 'noielts' && !loading && shown.length > 0 && (
        <Text style={s.note}>These listings say IELTS is not required or is waived. Rules change, so always confirm on the official page.</Text>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={loading ? [] : shown}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: 22, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        initialNumToRender={6}
        windowSize={7}
        renderItem={({ item, index }) => (
          <View>
            <ListCard
              scholarship={item}
              showMatch={!!user}
              isBookmarked={tracker.isTracked(item.id)}
              onToggleBookmark={() => {
                if (!user) { navigation.navigate('Signup'); return; }
                tracker.toggle(item.id);
              }}
            />
            {MID_ADS[index] !== undefined ? <AdBanner offsetMs={MID_ADS[index]} /> : null}
            {index % NATIVE_EVERY === 1 ? <NativeAdCard /> : null}
          </View>
        )}
        ListEmptyComponent={
          loading ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.blue} /> : failed ? (
            <View style={s.empty}>
              <Text style={s.emptyText}>Couldn't load this list. Check your connection.</Text>
              <Pressable style={s.retry} onPress={load}><Text style={s.retryText}>Try again</Text></Pressable>
            </View>
          ) : (
            <View style={s.empty}>
              <Text style={s.emptyText}>
                {mode === 'noielts'
                  ? "No listing says IELTS is waived yet. Open a scholarship's details to check its language requirement."
                  : 'Nothing found here yet.'}
              </Text>
            </View>
          )
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: colors.line, marginBottom: 12,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 14.5, color: colors.ink, padding: 0 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.blue, borderRadius: radius.pill, paddingLeft: 14, paddingRight: 10, paddingVertical: 7 },
  filterText: { fontFamily: fonts.bold, fontSize: 13, color: '#fff' },
  count: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.inkSoft },
  note: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.inkSoft, lineHeight: 18, marginBottom: 8 },
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 10 },
  emptyText: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.inkSoft, textAlign: 'center', lineHeight: 20 },
  retry: { marginTop: 14, backgroundColor: colors.blue, borderRadius: radius.md, paddingVertical: 11, paddingHorizontal: 24 },
  retryText: { fontFamily: fonts.bold, fontSize: 14, color: '#fff' },
});
