import { doc, setDoc } from 'firebase/firestore';
import { getTotalSavingsSummary, setSetting } from '../db/financeRepository';
import { getFirestoreDb } from './firebase';

const BRIDGE_COLLECTION = 'rpg_daily_bridge';
const BRIDGE_DOC_ID = 'main_bridge';
const SOURCE_APP = 'muhasebe_defteri';
const SYNC_TIMEOUT_MS = 10000;

export const RPG_BRIDGE_LAST_SYNC_KEY = 'rpg_bridge_last_sync_at';

function withTimeout(promise, ms) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Sync timed out after ${ms}ms`));
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer !== null) {
      clearTimeout(timer);
    }
  });
}

/**
 * Silently merges the current savings summary into Firestore (`rpg_daily_bridge/main_bridge`).
 * Never throws; intended for non-blocking background synchronization.
 */
export async function syncSavingsToRpgBridge() {
  try {
    const db = getFirestoreDb();
    if (!db) {
      console.log('[RPG Bridge] Firebase yapılandırılmadı, eşitleme atlandı.');
      return {
        ok: false,
        skipped: true,
        reason: 'not_configured',
        updatedAt: null,
      };
    }

    const summary = await getTotalSavingsSummary();
    const updatedAt = new Date().toISOString();

    const payload = {
      wealth: {
        totalSavingsTRY: summary.totalSavingsTRY,
        monthlyNetSavingsTRY: summary.monthlyNetSavingsTRY,
        sourceApp: SOURCE_APP,
        updatedAt,
      },
    };

    await withTimeout(
      setDoc(doc(db, BRIDGE_COLLECTION, BRIDGE_DOC_ID), payload, {
        merge: true,
      }),
      SYNC_TIMEOUT_MS
    );

    await setSetting(RPG_BRIDGE_LAST_SYNC_KEY, updatedAt).catch(() => {});
    console.log('[RPG Bridge] Birikim özeti eşitlendi:', updatedAt);

    return { ok: true, updatedAt, summary };
  } catch (err) {
    console.log(
      '[RPG Bridge] Sessiz eşitleme başarısız:',
      err?.message || err
    );
    return {
      ok: false,
      error: err?.message || 'sync_failed',
      updatedAt: null,
    };
  }
}
