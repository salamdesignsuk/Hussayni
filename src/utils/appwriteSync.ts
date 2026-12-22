import { OAuthProvider, Models, Databases } from 'appwrite';
import { replicateAppwrite, RxAppwriteReplicationState } from 'rxdb/plugins/replication-appwrite';
import { getClient, getAccount, isAppwriteConfigured, APPWRITE_DATABASE_ID, APPWRITE_COLLECTION_ID } from './appwrite';
import { getDb, PoemDoc } from './db';
import type { UserPreferences } from './documentModel';

export { isAppwriteConfigured };

let replicationState: RxAppwriteReplicationState<PoemDoc> | null = null;

export const isConnected = (): boolean => replicationState !== null;

export async function getCurrentUser(): Promise<Models.User<Models.Preferences> | null> {
  try {
    return await getAccount().get();
  } catch {
    return null;
  }
}

// The Appwrite user ID, needed on every poem document so the server-side Function (see
// appwrite-functions/set-poem-permissions) can assign per-document read/update/delete
// permissions to the owning user - the RxDB replicateAppwrite plugin itself never sets
// permissions on create, so this is the only way the Function knows who should own a document.
export async function getCurrentUserId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.$id || null;
}

// Appwrite's OAuth2 session is a full-page redirect, not a popup - the browser navigates away
// and back, so there is no promise to await for "sign-in complete". Call this, then check
// getCurrentUser() (e.g. via onAuthChange below) once the app reloads on the success URL.
export function signInWithGoogle(): void {
  const account = getAccount();
  const redirectUrl = window.location.href;
  account.createOAuth2Session({
    provider: OAuthProvider.Google,
    success: redirectUrl,
    failure: redirectUrl,
  });
}

export interface ConnectSyncCallbacks {
  // Fires every time a local change is successfully pushed or a remote change successfully
  // pulled - drives a "Last synced <time>" indicator instead of a plain static "Connected" badge.
  onSynced?: () => void;
  // Fires whenever a push/pull replication cycle starts or finishes - drives a transient
  // "Syncing…" state distinct from "idle, up to date".
  onActiveChange?: (active: boolean) => void;
}

export async function connectSync(callbacks: ConnectSyncCallbacks = {}): Promise<RxAppwriteReplicationState<PoemDoc>> {
  if (!isAppwriteConfigured()) {
    throw new Error('Sync is not configured yet.');
  }
  const db = await getDb();
  const state = replicateAppwrite<PoemDoc>({
    replicationIdentifier: 'hussayni-appwrite-poems',
    client: getClient(),
    databaseId: APPWRITE_DATABASE_ID,
    collectionId: APPWRITE_COLLECTION_ID,
    // Appwrite column keys can't start with an underscore, so '_deleted' (RxDB's internal name)
    // isn't a valid column name - 'deleted' is used instead and mapped automatically by the
    // plugin itself (see rxdb/plugins/replication-appwrite/appwrite-helpers.js).
    deletedField: 'deleted',
    collection: db.poems,
    live: true,
    pull: {},
    push: {},
  });

  state.error$.subscribe(err => {
    console.error('Appwrite replication error:', err);
  });
  state.sent$.subscribe(() => callbacks.onSynced?.());
  state.received$.subscribe(() => callbacks.onSynced?.());
  if (callbacks.onActiveChange) {
    state.active$.subscribe(callbacks.onActiveChange);
  }

  replicationState = state;
  return state;
}

// RxDB's replicateAppwrite plugin only ever soft-deletes (pushes a write with the `deleted`
// column set to true) - it never calls Appwrite's own deleteDocument, so a "permanently deleted"
// poem would otherwise live on forever as a tombstoned row. This issues the real delete. Safe to
// call for a poem that was never synced (e.g. sync was never configured, or it was deleted before
// ever reaching Appwrite) - a missing-document error from Appwrite is expected and ignored.
export async function hardDeleteRemotePoem(id: string): Promise<void> {
  if (!isAppwriteConfigured()) return;
  try {
    const databases = new Databases(getClient());
    await databases.deleteDocument(APPWRITE_DATABASE_ID, APPWRITE_COLLECTION_ID, id);
  } catch (err) {
    console.error('Failed to delete remote poem:', err);
  }
}

// App settings live in the signed-in user's Appwrite account preferences (a small JSON store per
// user - no table needed), under these two keys. Other keys in the account prefs are kept.
const SETTINGS_PREFS_KEY = 'hussayniSettings';
const SETTINGS_TIME_PREFS_KEY = 'hussayniSettingsUpdatedAt';

export interface RemoteSettings {
  settings: Partial<UserPreferences>;
  updatedAt: string;
}

export async function fetchRemoteSettings(): Promise<RemoteSettings | null> {
  const prefs = await getAccount().getPrefs<Record<string, unknown>>();
  const settings = prefs[SETTINGS_PREFS_KEY];
  const updatedAt = prefs[SETTINGS_TIME_PREFS_KEY];
  if (!settings || typeof settings !== 'object' || typeof updatedAt !== 'string') return null;
  return { settings: settings as Partial<UserPreferences>, updatedAt };
}

export async function pushRemoteSettings(settings: Partial<UserPreferences>, updatedAt: string): Promise<void> {
  const account = getAccount();
  // updatePrefs replaces the whole prefs object, so merge with what is already there.
  const current = await account.getPrefs<Record<string, unknown>>();
  await account.updatePrefs({ prefs: { ...current, [SETTINGS_PREFS_KEY]: settings, [SETTINGS_TIME_PREFS_KEY]: updatedAt } });
}

export async function disconnectSync(): Promise<void> {
  if (replicationState) {
    await replicationState.cancel();
    replicationState = null;
  }
}

export async function signOut(): Promise<void> {
  await disconnectSync();
  try {
    await getAccount().deleteSession('current');
  } catch {
    // No active session to delete - already signed out.
  }
}
