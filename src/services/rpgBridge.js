import { getTotalSavingsSummary, setSetting } from '../db/financeRepository';
import { buildFirestorePatchUrl, isFirebaseConfigured } from './firebase';

const BRIDGE_COLLECTION = 'rpg_daily_bridge';
const BRIDGE_DOC_ID = 'main_bridge';
const SOURCE_APP = 'muhasebe_defteri';
const SYNC_TIMEOUT_MS = 10000;

export const RPG_BRIDGE_LAST_SYNC_KEY = 'rpg_bridge_last_sync_at';

function toFirestoreNumberValue(value) {
  const num = Number.isFinite(value) ? value : 0;
  if (Number.isInteger(num)) {
    return { integerValue: String(num) };
  }
  return { doubleValue: num };
}

function fetchWithTimeout(url, options, ms) {
  let timer = null;
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const fetchOptions = controller
    ? { ...options, signal: controller.signal }
    : options;

  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      if (controller) {
        try {
          controller.abort();
        } catch {
          // ignore abort errors
        }
      }
      reject(new Error(`Sync timed out after ${ms}ms`));
    }, ms);
  });

  return Promise.race([fetch(url, fetchOptions), timeoutPromise]).finally(
    () => {
      if (timer !== null) {
        clearTimeout(timer);
      }
    }
  );
}

/**
 * Silently merges the current savings summary into Firestore (`rpg_daily_bridge/main_bridge`)
 * via Cloud Firestore REST API v1 PATCH. Never throws; intended for non-blocking background sync.
 */
export async function syncSavingsToRpgBridge() {
  try {
    if (!isFirebaseConfigured()) {
      console.log('[RPG Bridge] Firebase yapılandırılmadı, eşitleme atlandı.');
      return {
        ok: false,
        skipped: true,
        reason: 'not_configured',
        updatedAt: null,
      };
    }

    const url = buildFirestorePatchUrl(BRIDGE_COLLECTION, BRIDGE_DOC_ID, [
      'wealth.totalSavingsTRY',
      'wealth.monthlyNetSavingsTRY',
      'wealth.sourceApp',
      'wealth.updatedAt',
    ]);

    if (!url) {
      return {
        ok: false,
        skipped: true,
        reason: 'invalid_url',
        updatedAt: null,
      };
    }

    const summary = await getTotalSavingsSummary();
    const updatedAt = new Date().toISOString();

    const body = {
      fields: {
        wealth: {
          mapValue: {
            fields: {
              totalSavingsTRY: toFirestoreNumberValue(summary.totalSavingsTRY),
              monthlyNetSavingsTRY: toFirestoreNumberValue(
                summary.monthlyNetSavingsTRY
              ),
              sourceApp: { stringValue: SOURCE_APP },
              updatedAt: { stringValue: updatedAt },
            },
          },
        },
      },
    };

    const response = await fetchWithTimeout(
      url,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      },
      SYNC_TIMEOUT_MS
    );

    if (!response.ok) {
      console.log('[RPG Bridge] Firestore HTTP hatası:', response.status);
      return {
        ok: false,
        error: `http_${response.status}`,
        updatedAt: null,
      };
    }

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
