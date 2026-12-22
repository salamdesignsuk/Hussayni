import { Client, TablesDB, Permission, Role } from 'node-appwrite';

// Runs when a poem row is created in the poems table (events in appwrite.config.json: both the
// TablesDB name `tablesdb.<db>.tables.<table>.rows.*.create` and the legacy
// `databases.<db>.collections.<table>.documents.*.create`, so it fires whichever one Appwrite
// emits). RxDB's replicateAppwrite plugin never sets permissions when it creates a row, so this
// assigns per-row owner permissions from the `userId` field the app writes onto every poem.
// Safe to run twice for the same row - it just sets the same permissions again.
export default async ({ req, res, log, error }) => {
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    .setKey(req.headers['x-appwrite-key'] ?? '');

  const tablesDB = new TablesDB(client);
  const row = req.bodyJson;
  const userId = row?.userId;
  // Table events carry $tableId; legacy document events carry $collectionId.
  const tableId = row?.$tableId ?? row?.$collectionId;

  if (!row?.$id || !row?.$databaseId || !tableId) {
    log('Event payload is not a row - skipping.');
    return res.json({ skipped: true });
  }
  if (!userId) {
    log(`No userId on row ${row.$id} - skipping permission assignment.`);
    return res.json({ skipped: true });
  }

  const permissions = [
    Permission.read(Role.user(userId)),
    Permission.update(Role.user(userId)),
    Permission.delete(Role.user(userId)),
  ];

  try {
    await tablesDB.updateRow({
      databaseId: row.$databaseId,
      tableId,
      rowId: row.$id,
      data: {},
      permissions,
    });
  } catch (err) {
    error(`Failed to set permissions on row ${row.$id}: ${err?.message ?? err}`);
    return res.json({ success: false }, 500);
  }

  return res.json({ success: true });
};
