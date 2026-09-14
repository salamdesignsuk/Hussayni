import { createRxDatabase, addRxPlugin, RxDatabase, RxCollection, RxJsonSchema, RxStorage } from 'rxdb/plugins/core';
import { getRxStorageDexie } from 'rxdb/plugins/storage-dexie';
import { RecentDocument, DeletedDocument } from './documentModel';

let storage: RxStorage<any, any> = getRxStorageDexie();

if (import.meta.env.DEV) {
  const [{ RxDBDevModePlugin }, { wrappedValidateAjvStorage }] = await Promise.all([
    import('rxdb/plugins/dev-mode'),
    import('rxdb/plugins/validate-ajv'),
  ]);
  addRxPlugin(RxDBDevModePlugin);
  // Dev-mode requires the storage to validate documents against the schema (RxDB error DVM1
  // otherwise) - only needed in development, so production keeps the unwrapped, faster storage.
  storage = wrappedValidateAjvStorage({ storage });
}

export type PoemStatus = 'saved' | 'unsaved' | 'deleted';

export interface PoemDoc {
  id: string;
  name: string;
  markup: string;
  lastSaved: string;
  leftFooter?: string;
  rightFooter?: string;
  status: PoemStatus;
  updatedAt: string;
  deletedAt?: string;
  sourceList?: 'saved' | 'unsaved';
}

const poemSchema: RxJsonSchema<PoemDoc> = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    name: { type: 'string' },
    markup: { type: 'string' },
    lastSaved: { type: 'string' },
    leftFooter: { type: 'string' },
    rightFooter: { type: 'string' },
    status: { type: 'string', enum: ['saved', 'unsaved', 'deleted'], maxLength: 10 },
    updatedAt: { type: 'string' },
    deletedAt: { type: 'string' },
    sourceList: { type: 'string', enum: ['saved', 'unsaved'], maxLength: 10 },
  },
  required: ['id', 'name', 'markup', 'lastSaved', 'status', 'updatedAt'],
  indexes: ['status'],
};

type PoemCollections = {
  poems: RxCollection<PoemDoc>;
};

let dbPromise: Promise<RxDatabase<PoemCollections>> | null = null;

async function createDb(): Promise<RxDatabase<PoemCollections>> {
  const db = await createRxDatabase<PoemCollections>({
    name: 'hussayni',
    storage,
  });
  await db.addCollections({
    poems: { schema: poemSchema },
  });
  return db;
}

export function getDb(): Promise<RxDatabase<PoemCollections>> {
  if (!dbPromise) {
    dbPromise = createDb();
  }
  return dbPromise;
}

export function poemToRecentDocument(doc: PoemDoc): RecentDocument {
  return {
    id: doc.id,
    name: doc.name,
    markup: doc.markup,
    lastSaved: doc.lastSaved,
    leftFooter: doc.leftFooter,
    rightFooter: doc.rightFooter,
  };
}

export function poemToDeletedDocument(doc: PoemDoc): DeletedDocument {
  return {
    ...poemToRecentDocument(doc),
    deletedAt: doc.deletedAt || doc.updatedAt,
    sourceList: doc.sourceList || 'saved',
  };
}
