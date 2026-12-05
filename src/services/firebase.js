import { getApp, getApps, initializeApp } from 'firebase/app';
import { getFirestore, initializeFirestore } from 'firebase/firestore';

/**
 * Expo Metro inline env plugin requires static dot-notation access.
 */
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
};

let cachedFirestore = null;

/**
 * Returns true when the required Firebase Web SDK configuration is present.
 */
export function isFirebaseConfigured() {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

/**
 * Lazily initializes and returns the Firebase app instance, or null on failure/missing config.
 */
export function getFirebaseApp() {
  if (!isFirebaseConfigured()) {
    return null;
  }

  try {
    return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  } catch (err) {
    console.log('[RPG Bridge] Firebase app başlatılamadı:', err?.message || err);
    return null;
  }
}

/**
 * Returns a cached Firestore instance configured for Expo/React Native networking,
 * or null if Firebase is not configured or fails to initialize.
 */
export function getFirestoreDb() {
  if (cachedFirestore) {
    return cachedFirestore;
  }

  const app = getFirebaseApp();
  if (!app) {
    return null;
  }

  try {
    cachedFirestore = initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    });
    return cachedFirestore;
  } catch (initErr) {
    try {
      cachedFirestore = getFirestore(app);
      return cachedFirestore;
    } catch (fallbackErr) {
      console.log(
        '[RPG Bridge] Firestore başlatılamadı:',
        fallbackErr?.message || initErr?.message || fallbackErr
      );
      return null;
    }
  }
}
