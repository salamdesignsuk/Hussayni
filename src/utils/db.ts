import { createRxDatabase, addRxPlugin, RxDatabase, RxCollection, RxJsonSchema, RxStorage, HashFunction, RxConflictHandler } from 'rxdb/plugins/core';
import { getRxStorageDexie } from 'rxdb/plugins/storage-dexie';
import { RxDBMigrationSchemaPlugin } from 'rxdb/plugins/migration-schema';
import { RecentDocument, DeletedDocument } from './documentModel';
import { getDateOptions, EVENT_KEYS } from './persons';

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
  date?: string;   // day digits only, e.g. "10" or "29/30"
  month?: number;  // Hijri month 1-12
  eventName?: string;
  userId?: string;
  status: PoemStatus;
  updatedAt: string;
  deletedAt?: string;
  sourceList?: 'saved' | 'unsaved';
}

const poemSchema: RxJsonSchema<PoemDoc> = {
  version: 4,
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
    month: { type: 'integer', minimum: 1, maximum: 12 },
    eventName: { type: 'string', enum: EVENT_KEYS, maxLength: 20 }, // a NAMED_EVENTS key
    userId: { type: 'string' },
    status: { type: 'string', enum: ['saved', 'unsaved', 'deleted'], maxLength: 10 },
    updatedAt: { type: 'string' },
    deletedAt: { type: 'string' },
    sourceList: { type: 'string', enum: ['saved', 'unsaved'], maxLength: 10 },
  },
  required: ['id', 'name', 'markup', 'lastSaved', 'status', 'updatedAt'],
  indexes: ['status'],
};

// ---- Upgrading old dates (used by the migration strategies below only) ----
// Before v2 a poem's `date` was one text field: "10th Muharram", "29th/30th Safar", "17 Rabi'
// al-Awwal", or typed in Arabic ("محرم 9").
const OLD_MONTH_PATTERNS: RegExp[] = [
  /muharram|محرم/i,
  /safar|صفر/i,
  /rabi['’`]?\s*(al[-\s]?)?(awwal|awal|ula|i\b)|ربيع\s*(الأول|الاول)/i,
  /rabi['’`]?\s*(al[-\s]?)?(thani|akhir|ii\b)|ربيع\s*(الثاني|الآخر|الاخر)/i,
  /jumad[aai]?\s*(al[-\s]?)?(awwal|awal|ula|i\b)|جمادى?\s*(الأولى|الاولى|الأول|الاول)/i,
  /jumad[aai]?\s*(al[-\s]?)?(thani|akhira|akhirah|ii\b)|جمادى?\s*(الثانية|الآخرة|الاخرة|الثاني)/i,
  /rajab|رجب/i,
  /sha['’`]?ban|شعبان/i,
  /rama[dz]h?an|رمضان/i,
  /shaww?al|شوال/i,
  /dhu\s*(al[-\s]?)?qa['’`]?d(a|ah)|ذو\s*القعدة/i,
  /dhu\s*(al[-\s]?)?hijj?(a|ah)|ذو\s*الحجة/i,
];

/** Splits an old text `date` into `date` (day digits) + `month` (1-12). Day-only dates are left alone. */
function splitOldDate(doc: any): any {
  const text = typeof doc.date === 'string' ? doc.date : '';
  if (!text || /^\d+(\/\d+)*$/.test(text)) return doc;
  const { date: _old, ...rest } = doc;
  const monthIndex = OLD_MONTH_PATTERNS.findIndex(p => p.test(text)) + 1;
  const dayMatch = text.match(/\d+(?:st|nd|rd|th)?(?:\s*\/\s*\d+(?:st|nd|rd|th)?)*/i);
  const day = dayMatch ? dayMatch[0].replace(/st|nd|rd|th|\s/gi, '') : '';
  return {
    ...rest,
    ...(day ? { date: day } : {}),
    ...(monthIndex && !doc.month ? { month: monthIndex } : {}),
  };
}

/** Fills a missing day/month from the Person + Occasion lookup, when it has exactly one date. */
function fillFromLookup(doc: any): any {
  if ((doc.date && doc.month) || !doc.person || !doc.occasion) return doc;
  const options = getDateOptions(doc.person, doc.occasion);
  if (options.length !== 1) return doc;
  const [{ day, month }] = options;
  const out = { ...doc, month: doc.month || month };
  // Only take the lookup's day when the poem's month (if it had one) is the lookup's month.
  if (!doc.date && (!doc.month || doc.month === month)) out.date = day;
  return out;
}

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
  try {
    await setUpCollections(db);
  } catch (err) {
    // Close it so a retry via getDb() doesn't hit RxDB's duplicate-database error (DB8).
    await db.close().catch(() => {});
    throw err;
  }
  return db;
}

async function setUpCollections(db: RxDatabase<PoemCollections>): Promise<void> {
  await db.addCollections({
    poems: {
      schema: poemSchema,
      conflictHandler: lastWriteWinsConflictHandler,
      // RxDB's auto-migration (migratePromise inside addCollections) decides success by reading a
      // status document persisted from earlier runs. One stored ERROR status makes every later load
      // throw DM4 immediately and close the collection storage while the real migration is still
      // writing to it ("RxStorageInstanceDexie is closed"), which stores ERROR again - a permanent
      // failure loop. Run the migration manually below instead and judge it by its actual outcome.
      autoMigrate: false,
      migrationStrategies: {
        // v0 -> v1: `date` (year-only) renamed to `year`, `night` (day+month) renamed to `date`.
        1: (oldDoc: any) => {
          const { date, night, ...rest } = oldDoc;
          return { ...rest, year: date, date: night };
        },
        // v1 -> v2: month moved into its own `month` field and `date` became the day digits only.
        // Old text dates are split: "10th Muharram" -> date "10", month 1.
        2: (oldDoc: any) => splitOldDate(oldDoc),
        // v2 -> v3: the first v2 upgrade dropped text dates instead of splitting them. Split any
        // that are left, and refill a missing day/month from the poem's Person + Occasion when
        // that lookup gives exactly one date (e.g. Imam Husayn's martyrdom -> 10 Muharram).
        3: (oldDoc: any) => fillFromLookup(splitOldDate(oldDoc)),
        // v3 -> v4: `eventName` became a fixed list (NAMED_EVENTS keys) instead of free text.
        // Anything that isn't a key is dropped.
        4: (oldDoc: any) => {
          if (oldDoc.eventName === undefined || EVENT_KEYS.includes(oldDoc.eventName)) return oldDoc;
          const { eventName: _dropped, ...rest } = oldDoc;
          return rest;
        },
      },
    },
  });
  // startMigration() resolves once the migration has finished (immediately if none is needed),
  // and does not throw when it fails - it records the error in the status document instead. The
  // old-version data is only removed after a successful run, so on failure nothing is lost: the
  // poems stay in the old storage and the migration is retried on the next load. Don't block the
  // app meanwhile - new saves still work.
  const migration = db.poems.getMigrationState();
  await migration.startMigration();
  if (await db.poems.migrationNeeded()) {
    const status = await migration.getStatus().catch(() => null);
    console.error('Library migration did not complete; older poems will be retried on next load:', status?.error ?? status);
  }
}

export function getDb(): Promise<RxDatabase<PoemCollections>> {
  if (!dbPromise) {
    dbPromise = createDb();
    // Don't cache a failure forever - let the next caller try again instead of every save and
    // subscription failing until the page is reloaded.
    dbPromise.catch(() => { dbPromise = null; });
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
    month: doc.month,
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
