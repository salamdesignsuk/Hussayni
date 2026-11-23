import { createRxDatabase, addRxPlugin, RxDatabase, RxCollection, RxJsonSchema, RxStorage, HashFunction, RxConflictHandler } from 'rxdb/plugins/core';
import { getRxStorageDexie } from 'rxdb/plugins/storage-dexie';
import { RxDBMigrationSchemaPlugin } from 'rxdb/plugins/migration-schema';
import { RecentDocument, DeletedDocument } from './documentModel';

addRxPlugin(RxDBMigrationSchemaPlugin);

let storage: RxStorage<any, any> = getRxStorageDexie();

// RxDB hashes internal revision/attachment data for deduplication (not for security), normally
// via crypto.subtle.digest. Some environments (older browsers, certain embedded webviews, or
// browsers with Web Crypto disabled by policy) don't expose crypto.subtle even on a secure
// origin, which otherwise breaks every write with RxError UT8. A plain non-cryptographic string
// hash is a safe fallback since nothing here needs collision resistance against an attacker.
const fnvHash = (input: string): string => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

const hashFunction: HashFunction = async (input) => {
  if (typeof crypto !== 'undefined' && typeof crypto.subtle?.digest === 'function') {
    const data = typeof input === 'string'
      ? new TextEncoder().encode(input)
      : input instanceof Blob
        ? await input.arrayBuffer()
        : input;
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  const text = typeof input === 'string'
    ? input
    : input instanceof Blob
      ? await input.text()
      : new TextDecoder().decode(input);
  return fnvHash(text);
};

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
  year?: string;
  poetName?: string;
  occasion?: 'birth' | 'martyrdom';
  person?: string;
  date?: string;
  eventName?: string;
  userId?: string;
  status: PoemStatus;
  updatedAt: string;
  deletedAt?: string;
  sourceList?: 'saved' | 'unsaved';
}

const poemSchema: RxJsonSchema<PoemDoc> = {
  version: 1,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    name: { type: 'string' },
    markup: { type: 'string' },
    lastSaved: { type: 'string' },
    year: { type: 'string' },
    poetName: { type: 'string' },
    occasion: { type: 'string', enum: ['birth', 'martyrdom'], maxLength: 10 },
    person: { type: 'string' },
    date: { type: 'string' },
    eventName: { type: 'string' },
    userId: { type: 'string' },
    status: { type: 'string', enum: ['saved', 'unsaved', 'deleted'], maxLength: 10 },
    updatedAt: { type: 'string' },
    deletedAt: { type: 'string' },
    sourceList: { type: 'string', enum: ['saved', 'unsaved'], maxLength: 10 },
  },
  required: ['id', 'name', 'markup', 'lastSaved', 'status', 'updatedAt'],
  indexes: ['status'],
};

// RxDB's default conflict handler always keeps the server's version and silently discards the
// local edit - a real data-loss risk for a poem edited while offline/signed out, then synced
// again after the same poem changed elsewhere (another device, or a later session). Last-write-
// wins by `updatedAt` instead, since every write path already stamps that field on every change.
const lastWriteWinsConflictHandler: RxConflictHandler<PoemDoc> = {
  isEqual(a, b) {
    return a.updatedAt === b.updatedAt;
  },
  async resolve({ realMasterState, newDocumentState }) {
    return newDocumentState.updatedAt >= realMasterState.updatedAt ? newDocumentState : realMasterState;
  },
};

type PoemCollections = {
  poems: RxCollection<PoemDoc>;
};

let dbPromise: Promise<RxDatabase<PoemCollections>> | null = null;

async function createDb(): Promise<RxDatabase<PoemCollections>> {
  const db = await createRxDatabase<PoemCollections>({
    name: 'hussayni',
    storage,
    hashFunction,
  });
  await db.addCollections({
    poems: {
      schema: poemSchema,
      conflictHandler: lastWriteWinsConflictHandler,
      migrationStrategies: {
        // v0 -> v1: `date` (year-only) renamed to `year`, `night` (day+month) renamed to `date`.
        1: (oldDoc: any) => {
          const { date, night, ...rest } = oldDoc;
          return { ...rest, year: date, date: night };
        },
      },
    },
  });
  // RxDB does not auto-run a pending migration just because migrationStrategies exists -
  // startMigration() must be called explicitly, and resolves once the migration finishes (or
  // immediately if none is needed). Using startMigration() directly rather than the
  // migratePromise() convenience wrapper, since that wrapper swallows migration errors.
  await db.poems.getMigrationState().startMigration();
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
    year: doc.year,
    poetName: doc.poetName,
    occasion: doc.occasion,
    person: doc.person,
    date: doc.date,
    eventName: doc.eventName,
  };
}

export function poemToDeletedDocument(doc: PoemDoc): DeletedDocument {
  return {
    ...poemToRecentDocument(doc),
    deletedAt: doc.deletedAt || doc.updatedAt,
    sourceList: doc.sourceList || 'saved',
  };
}
