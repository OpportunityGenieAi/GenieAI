import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { initConnection, getAvailablePurchases, finishTransaction } from 'expo-iap';
import { SubscriptionApi } from '../api/subscription';
import { useAuth } from '../context/AuthContext';

const IDS = ['premium_monthly', 'premium_annual'];
const MIN_GAP_MS = 15 * 60 * 1000; // normal re-check at most every 15 minutes
const RETRY_MS = 2 * 60 * 1000;    // while a payment is still waiting, look again every 2 minutes
const MAX_RETRIES = 20;

const tokenOf = (p: any): string | undefined => p?.purchaseToken ?? p?.purchaseTokenAndroid;

/** Runs quietly in the background. Finds Premium purchases that Google has but our server has not confirmed
 *  (a payment that was pending, or a screen that was closed too early), confirms them, and acknowledges them.
 *  Google cancels a purchase that is not acknowledged within 3 days, so this must not depend on one screen. */
export default function PurchaseSync() {
  const { user } = useAuth();
  const last = useRef(0);
  const retries = useRef(0);
  const timer = useRef<any>(null);
  const running = useRef(false);

  const run = useCallback(async (force = false) => {
    if (!user || running.current) return;
    if (!force && Date.now() - last.current < MIN_GAP_MS) return;
    running.current = true;
    last.current = Date.now();
    let waiting = false;
    try {
      await initConnection();
      const list: any[] = ((await getAvailablePurchases()) as any) ?? [];
      for (const p of list.filter((x) => IDS.includes(x?.productId))) {
        const token = tokenOf(p);
        if (!token) continue;
        const needsAck = p.isAcknowledgedAndroid !== true;
        try {
          const status = await SubscriptionApi.verify(token, p.productId);
          if (status?.premium) {
            if (needsAck) { try { await finishTransaction({ purchase: p, isConsumable: false }); } catch { /* already done */ } }
          } else if (needsAck) {
            waiting = true; // Google has not confirmed the payment yet: look again soon
          }
        } catch {
          if (needsAck) waiting = true;
        }
      }
    } catch { /* store not reachable: try again on the next check */ }
    running.current = false;
    clearTimeout(timer.current);
    if (waiting && retries.current < MAX_RETRIES) {
      retries.current += 1;
      timer.current = setTimeout(() => run(true), RETRY_MS);
    } else {
      retries.current = 0;
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const first = setTimeout(() => run(true), 4000); // shortly after the app opens
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') run(); });
    return () => { clearTimeout(first); clearTimeout(timer.current); sub.remove(); };
  }, [user, run]);

  return null;
}
