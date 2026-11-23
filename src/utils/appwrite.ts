import { Client, Account } from 'appwrite';

// Empty until a real Appwrite project is created (cloud.appwrite.io or self-hosted): create a
// Project, enable Google as an OAuth2 provider under Auth > Settings, create a Database and a
// `poems` Collection matching PoemDoc's fields, then copy the values below into .env. The Sync
// UI stays visible but disabled until these are set.
const APPWRITE_ENDPOINT = import.meta.env.VITE_APPWRITE_ENDPOINT || '';
const APPWRITE_PROJECT_ID = import.meta.env.VITE_APPWRITE_PROJECT_ID || '';
export const APPWRITE_DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || '';
export const APPWRITE_COLLECTION_ID = import.meta.env.VITE_APPWRITE_COLLECTION_ID || '';

export const isAppwriteConfigured = (): boolean =>
  Boolean(APPWRITE_ENDPOINT && APPWRITE_PROJECT_ID && APPWRITE_DATABASE_ID && APPWRITE_COLLECTION_ID);

let client: Client | null = null;

export function getClient(): Client {
  if (!client) {
    client = new Client().setEndpoint(APPWRITE_ENDPOINT).setProject(APPWRITE_PROJECT_ID);
  }
  return client;
}

export function getAccount(): Account {
  return new Account(getClient());
}
