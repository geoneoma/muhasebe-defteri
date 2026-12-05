/**
 * Expo Metro inline env plugin requires static dot-notation access.
 * Uses zero external SDK dependencies so Hermes / RN New Architecture boots cleanly.
 */
export const firebaseConfig = {
  apiKey: String(process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '').trim(),
  authDomain: String(process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '').trim(),
  projectId: String(process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '').trim(),
  storageBucket: String(
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || ''
  ).trim(),
  messagingSenderId: String(
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || ''
  ).trim(),
  appId: String(process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '').trim(),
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
