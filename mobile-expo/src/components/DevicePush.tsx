import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const sget = (k: string) => SecureStore.getItemAsync(k).catch(() => null);
const sset = (k: string, v: string) => SecureStore.setItemAsync(k, v).catch(() => {});

/** Registers this phone for new-scholarship alerts. Works with or without an account:
 *  signed-out visitors are registered anonymously, and the phone is linked to the user once they sign in. */
export default function DevicePush() {
  const { user } = useAuth();
  const running = useRef(false);

  const register = useCallback(async () => {
    if (running.current || !Device.isDevice) return;
    running.current = true;
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Scholarship alerts',
          importance: Notifications.AndroidImportance.HIGH,
        });
      }
      let perm = await Notifications.getPermissionsAsync();
      if (perm.status !== 'granted') {
        if (!perm.canAskAgain || (await sget('og_push_asked'))) return; // asked before: never nag
        await sset('og_push_asked', '1');
        perm = await Notifications.requestPermissionsAsync();
        if (perm.status !== 'granted') return;
      }
      const projectId = (Constants.expoConfig as any)?.extra?.eas?.projectId ?? (Constants as any).easConfig?.projectId;
      const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
      if (!token) return;

      const sig = `${token}|${user?.id ?? ''}`;
      const saved = await sget('og_push_sig');
      const savedAt = Number(await sget('og_push_at')) || 0;
      if (saved === sig && Date.now() - savedAt < WEEK_MS) return; // already registered recently

      await api.post('/notifications/device', { token, platform: Platform.OS }, { auth: !!user });
      await sset('og_push_sig', sig);
      await sset('og_push_at', String(Date.now()));
    } catch {
      /* no network or Google services: try again next time the app opens */
    } finally {
      running.current = false;
    }
  }, [user]);

  useEffect(() => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
      } as any),
    });
    const t = setTimeout(register, 6000); // let the home screen and other pop-ups settle first
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') register(); });
    return () => { clearTimeout(t); sub.remove(); };
  }, [register]);

  return null;
}
