/**
 * Safely reads an environment variable via static dot-notation getter so
 * babel-preset-expo can inline defined EXPO_PUBLIC_* values at build time,
 * while preventing Hermes ReferenceError if global `process` is absent.
 */
function readEnv(getter) {
  try {
    const val = getter();
    return val ? String(val).trim() : '';
  } catch {
    return '';
  }
}

export const firebaseConfig = {
  apiKey: readEnv(() => process.env.EXPO_PUBLIC_FIREBASE_API_KEY),
  authDomain: readEnv(() => process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN),
  projectId: readEnv(() => process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID),
  storageBucket: readEnv(() => process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: readEnv(
    () => process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
  ),
  appId: readEnv(() => process.env.EXPO_PUBLIC_FIREBASE_APP_ID),
};

/**
 * Returns true when the required Firebase configuration (apiKey & projectId) is present.
 */
export function isFirebaseConfigured() {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

/**
 * Builds the Cloud Firestore REST API v1 PATCH URL with updateMask.fieldPaths
 * for non-destructive merge updates without requiring the Firebase Web SDK.
 */
export function buildFirestorePatchUrl(
  collectionId,
  documentId,
  fieldPaths = []
) {
  if (!isFirebaseConfigured()) {
    return null;
  }

  const projectId = encodeURIComponent(firebaseConfig.projectId);
  const collection = encodeURIComponent(collectionId);
  const document = encodeURIComponent(documentId);

  const params = fieldPaths.map(
    (fp) => `updateMask.fieldPaths=${encodeURIComponent(fp)}`
  );
  params.push(`key=${encodeURIComponent(firebaseConfig.apiKey)}`);

  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collection}/${document}?${params.join('&')}`;
}
