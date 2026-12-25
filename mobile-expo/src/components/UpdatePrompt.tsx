import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '../theme/colors';
import { VersionInfo, compareVersions, getVersionInfo } from '../api/appVersion';

const PACKAGE = Constants.expoConfig?.android?.package || 'opportunitygenie.org';
const CURRENT = Constants.nativeAppVersion || Constants.expoConfig?.version || '0.0.0';
const CHECK_GAP_MS = 20 * 60 * 1000; // never ask the server more than once every 20 minutes
const DEFAULT_TEXT = "We've added improvements and fixes to make your experience smoother.";

/** "New update" pop-up. Two cases:
 *  1. A fast update (no Play Store needed): downloaded in the app, then the app restarts.
 *  2. A newer version on Google Play: opens the Play Store. Forced when this version is below the minimum. */
export default function UpdatePrompt() {
  const { isUpdateAvailable, isUpdatePending } = Updates.useUpdates();
  const [store, setStore] = useState<VersionInfo | null>(null);
  const [laterOta, setLaterOta] = useState(false);
  const [laterStore, setLaterStore] = useState('');
  const [busy, setBusy] = useState(false);
  const lastCheck = useRef(0);

  const check = useCallback(async () => {
    if (Date.now() - lastCheck.current < CHECK_GAP_MS) return;
    lastCheck.current = Date.now();
    try { setStore(await getVersionInfo()); } catch { /* offline: try again later */ }
    if (Updates.isEnabled && !__DEV__) {
      try { await Updates.checkForUpdateAsync(); } catch { /* the hook above reports what was found */ }
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(check, 3000); // let the home screen appear first
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => { clearTimeout(t); sub.remove(); };
  }, [check]);

  const storeNewer = !!store?.latest && compareVersions(store.latest, CURRENT) > 0;
  const forced = !!store?.min && compareVersions(store.min, CURRENT) > 0;
  const showStore = storeNewer && (forced || laterStore !== store?.latest);
  const showOta = !showStore && !__DEV__ && Updates.isEnabled && (isUpdateAvailable || isUpdatePending) && !laterOta;
  if (!showStore && !showOta) return null;

  const later = () => { if (showStore) setLaterStore(store!.latest); else setLaterOta(true); };

  const updateNow = async () => {
    if (showStore) {
      Linking.openURL(`market://details?id=${PACKAGE}`).catch(() => Linking.openURL(store!.url));
      return;
    }
    setBusy(true);
    try {
      if (!isUpdatePending) await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch {
      setBusy(false);
      Alert.alert('Update failed', 'Please check your internet connection and try again.');
    }
  };

  const text = showStore ? (store?.message || DEFAULT_TEXT) : DEFAULT_TEXT;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => { if (!(showStore && forced)) later(); }}>
      <View style={st.backdrop}>
        <View style={st.card}>
          <View style={st.iconWrap}><Ionicons name="sync" size={44} color="#fff" /></View>
          <Text style={st.title}>New Update is here!</Text>
          <Text style={st.body}>{text}</Text>
          <View style={st.row}>
            {!(showStore && forced) && (
              <Pressable style={st.later} onPress={later} disabled={busy}>
                <Text style={st.laterText}>Maybe Later</Text>
              </Pressable>
            )}
            <Pressable style={[st.now, (showStore && forced) && { flex: 1 }]} onPress={updateNow} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={st.nowText}>Update Now</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 380, backgroundColor: colors.card, borderRadius: 28, paddingVertical: 28, paddingHorizontal: 24, alignItems: 'center' },
  iconWrap: { width: 78, height: 78, borderRadius: 39, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { fontFamily: fonts.extraBold, fontSize: 22, color: colors.blue, textAlign: 'center' },
  body: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 22, color: colors.inkSoft, textAlign: 'center', marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 24, width: '100%' },
  later: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  laterText: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  now: { flex: 1.2, backgroundColor: colors.blue, borderRadius: 28, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  nowText: { fontFamily: fonts.bold, fontSize: 15, color: '#fff' },
});
