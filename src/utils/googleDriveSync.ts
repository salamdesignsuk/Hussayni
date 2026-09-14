import { replicateGoogleDrive, RxGoogleDriveReplicationState } from 'rxdb/plugins/replication-google-drive';
import { getDb, PoemDoc } from './db';

// Empty until a real OAuth Client ID is created in Google Cloud Console (new project, enable
// the Drive API, configure the OAuth consent screen, create a Web application client ID with
// this app's deployed origin(s) as authorized JavaScript origins). The Drive backup UI stays
// visible but disabled until this is set.
const GOOGLE_DRIVE_CLIENT_ID = import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID || '';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

export const isGoogleDriveConfigured = (): boolean => Boolean(GOOGLE_DRIVE_CLIENT_ID);

let gsiScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityServices(): Promise<void> {
  if (gsiScriptPromise) return gsiScriptPromise;
  gsiScriptPromise = new Promise((resolve, reject) => {
    if ((window as any).google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
    document.head.appendChild(script);
  });
  return gsiScriptPromise;
}

function requestAccessToken(): Promise<string> {
  return new Promise((resolve, reject) => {
    const google = (window as any).google;
    const tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_DRIVE_CLIENT_ID,
      scope: DRIVE_SCOPE,
      callback: (response: any) => {
        if (response.error) {
          reject(new Error(response.error));
          return;
        }
        resolve(response.access_token);
      },
    });
    tokenClient.requestAccessToken();
  });
}

let replicationState: RxGoogleDriveReplicationState<PoemDoc> | null = null;
let currentAccessToken: string | null = null;

export const isConnected = (): boolean => replicationState !== null;

export async function connect(): Promise<RxGoogleDriveReplicationState<PoemDoc>> {
  if (!isGoogleDriveConfigured()) {
    throw new Error('Google Drive backup is not configured yet.');
  }
  await loadGoogleIdentityServices();
  const accessToken = await requestAccessToken();
  currentAccessToken = accessToken;

  const db = await getDb();
  const state = await replicateGoogleDrive<PoemDoc>({
    replicationIdentifier: 'hussayni-google-drive-poems',
    collection: db.poems,
    live: true,
    googleDrive: {
      oauthClientId: GOOGLE_DRIVE_CLIENT_ID,
      authToken: accessToken,
      space: 'appDataFolder',
    },
  });

  replicationState = state;
  return state;
}

export async function disconnect(): Promise<void> {
  if (replicationState) {
    await replicationState.cancel();
    replicationState = null;
  }
  if (currentAccessToken) {
    (window as any).google?.accounts?.oauth2?.revoke(currentAccessToken, () => {});
    currentAccessToken = null;
  }
}

export function getReplicationState(): RxGoogleDriveReplicationState<PoemDoc> | null {
  return replicationState;
}
