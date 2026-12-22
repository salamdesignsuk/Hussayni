import { Client, Account } from 'appwrite';
import { APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID } from './appwriteConfig';

export { isAppwriteConfigured, APPWRITE_DATABASE_ID, APPWRITE_COLLECTION_ID } from './appwriteConfig';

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
