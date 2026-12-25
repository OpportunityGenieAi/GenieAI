import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, FlatList, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadow, isDark } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useScholarships } from '../../context/ScholarshipContext';
import { useTracker } from '../../context/TrackerContext';
import { ScholarshipCard } from '../../components/ScholarshipCard';
import { AdBanner } from '../../components/AdBanner';
import { NativeAdCard } from '../../components/NativeAdCard';
import HomeSections from '../../components/HomeSections';

const REGIONS = ['All', 'UK', 'USA', 'Europe', 'Africa', 'Asia', 'Other'];

// Banner after these list positions (0-based: 5 = after the 6th scholarship). Value = reload stagger in ms.
const MID_ADS: Record<number, number> = { 5: 20000, 19: 40000 };

// A native ad (it looks like a card) after the 2nd scholarship, then after every 7th one: 2nd, 9th, 16th ...
const NATIVE_EVERY = 7;

// How far (in pixels) the list must move in one direction before the header hides or comes back.
const SCROLL_THRESHOLD = 6;

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { user } = useAuth();
  const scholarships = useScholarships();
  const tracker = useTracker();

  useEffect(() => {
    scholarships.fetch(!!user);
    if (user) tracker.fetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const onSearch = (text: string) => {
    scholarships.setQuery(text);
  };

  useEffect(() => {
    const t = setTimeout(() => scholarships.fetch(!!user), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scholarships.query, scholarships.region]);

  const firstName = user?.name ? user.name.split(' ')[0] : '';
  // Typing in the search box or picking a region shows the plain results list; otherwise the new sections.
  const searching = scholarships.query.trim().length > 0 || (scholarships.region || 'All') !== 'All';

  // Quick-return header: it slides away when you scroll down the list and comes straight back
  // with one small scroll up, from anywhere in the list.
  const [headerH, setHeaderH] = useState(insets.top + 150);
  const translateY = useRef(new Animated.Value(0)).current;
  const lastY = useRef(0);
  const headerShown = useRef(true);

  const setHeaderShown = useCallback((show: boolean) => {
    if (headerShown.current === show) return;
    headerShown.current = show;
    Animated.timing(translateY, {
      toValue: show ? 0 : -headerH,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [headerH, translateY]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = Math.max(e.nativeEvent.contentOffset.y, 0);
    const dy = y - lastY.current;
    lastY.current = y;
    if (y <= 0) { setHeaderShown(true); return; }
    if (dy > SCROLL_THRESHOLD && y > headerH) setHeaderShown(false);
    else if (dy < -SCROLL_THRESHOLD) setHeaderShown(true);
  }, [headerH, setHeaderShown]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {focused && <StatusBar style={isDark ? 'light' : 'dark'} />}

      <FlatList
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: headerH + 6, paddingBottom: 40 }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        data={searching ? scholarships.items : []}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View>
            <View style={styles.pad}>
            {!user && (
              <Pressable style={styles.ctaBanner} onPress={() => navigation.navigate('Signup')}>
                <View style={styles.ctaIcon}><Ionicons name="lock-open-outline" size={19} color="#fff" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ctaTitle}>Create a free account</Text>
                  <Text style={styles.ctaSub}>Unlock Match scores, Tracker, Advisor & more</Text>
                </View>
                <Ionicons name="arrow-forward" size={18} color="#fff" />
              </Pressable>
            )}

            {searching && (
              <View style={styles.sectionRow}>
                <Text style={styles.sectionTitle}>Results</Text>
                <View style={styles.countPill}>
                  <Text style={styles.countText}>{scholarships.items.length}</Text>
                </View>
              </View>
            )}

            {searching && scholarships.loading && <ActivityIndicator style={{ marginVertical: 20 }} color={colors.blue} />}
            </View>
            {!searching ? <HomeSections /> : null}
          </View>
        }
        renderItem={({ item, index }) => (
          <View style={styles.pad}>
            <ScholarshipCard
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
        ListEmptyComponent={searching && !scholarships.loading ? (
          <Text style={[styles.empty, styles.pad]}>No scholarships match those filters yet.</Text>
        ) : null}
        ListFooterComponent={searching && scholarships.items.length > 0 ? <View style={styles.pad}><AdBanner offsetMs={60000} /></View> : null}
      />

      {/* Always-visible banner at the bottom of the screen, just above the tab bar. Takes no space until an ad loads. */}
      <View style={styles.stickyAd}>
        <AdBanner sticky />
      </View>

      {/* Header sits on top of the list and slides in and out. It looks the same as before. */}
      <Animated.View
        onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}
        style={[styles.headerOverlay, { transform: [{ translateY }] }]}
      >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={styles.eyebrow}>{user ? `Hi, ${firstName} 👋` : 'Welcome 👋'}</Text>
            <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>Find Your Scholarship</Text>
          </View>
          {user ? (
            <Pressable style={styles.avatar} onPress={() => navigation.navigate('ProfileTab')}>
              <Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.loginBtn} onPress={() => navigation.navigate('Login')}>
              <Ionicons name="log-in-outline" size={21} color={colors.blue} />
            </Pressable>
          )}
        </View>

        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.blue} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search scholarships, countries…"
            placeholderTextColor={colors.inkSoft}
            value={scholarships.query}
            onChangeText={onSearch}
          />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.chipRow}
      >
        {REGIONS.map((r) => {
          const active = scholarships.region === r;
          return (
            <Pressable
              key={r}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => scholarships.setRegion(r)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{r}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      </Animated.View>

      {/* Keeps the clock and battery area solid while the header is hidden */}
      <View pointerEvents="none" style={[styles.statusCover, { height: insets.top }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 22 },
  stickyAd: { backgroundColor: colors.bg },
  headerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, backgroundColor: colors.bg },
  statusCover: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.bg,
    paddingHorizontal: 26,
    paddingBottom: 4,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  eyebrow: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.inkSoft, marginBottom: 0 },
  heading: { fontFamily: fonts.extraBold, fontSize: 20, color: colors.ink },
  avatar: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: colors.blue,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.extraBold, fontSize: 16, color: '#fff' },
  loginBtn: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line,
    alignItems: 'center', justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card,
    borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderColor: colors.line,
    ...shadow.card,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 14.5, color: colors.ink, padding: 0 },
  chipRow: { paddingHorizontal: 26, paddingTop: 12, paddingBottom: 10 },
  chip: {
    paddingHorizontal: 18, paddingVertical: 9, borderRadius: radius.pill,
    backgroundColor: colors.blueTint, marginRight: 8,
  },
  chipActive: { backgroundColor: colors.accent, ...shadow.card },
  chipText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.blue },
  chipTextActive: { color: '#fff' },
  ctaBanner: {
    backgroundColor: colors.navy, borderRadius: radius.lg, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20,
    ...shadow.card,
  },
  ctaIcon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: colors.teal,
    alignItems: 'center', justifyContent: 'center',
  },
  ctaTitle: { fontFamily: fonts.extraBold, fontSize: 15.5, color: '#fff', marginBottom: 2 },
  ctaSub: { fontFamily: fonts.regular, fontSize: 12.5, color: 'rgba(255,255,255,0.75)' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  sectionTitle: { fontFamily: fonts.extraBold, fontSize: 19, color: colors.ink },
  countPill: { backgroundColor: colors.tealTint, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  countText: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.tealDark },
  empty: { textAlign: 'center', color: colors.inkSoft, fontFamily: fonts.regular, fontSize: 13.5, paddingVertical: 40 },
});
