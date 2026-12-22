// Appwrite settings, kept free of any `appwrite` SDK import so the app shell can check whether
// sync is configured without pulling the SDK into the initial bundle (it is loaded on demand,
// see appwriteSync.ts).
//
// Empty until a real Appwrite project is created (cloud.appwrite.io or self-hosted): create a
// Project, enable Google as an OAuth2 provider under Auth > Settings, create a Database and a
// `poems` Collection matching PoemDoc's fields, then copy the values below into .env. The Sync
// UI stays visible but disabled until these are set.
export const APPWRITE_ENDPOINT = import.meta.env.VITE_APPWRITE_ENDPOINT || '';
export const APPWRITE_PROJECT_ID = import.meta.env.VITE_APPWRITE_PROJECT_ID || '';
export const APPWRITE_DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || '';
export const APPWRITE_COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_ID || '';

export const isAppwriteConfigured = (): boolean =>
  Boolean(APPWRITE_ENDPOINT && APPWRITE_PROJECT_ID && APPWRITE_DATABASE_ID && APPWRITE_COLLECTION_ID);
