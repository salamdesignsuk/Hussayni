import { Client, Databases, Permission, Role } from 'node-appwrite';

// Triggered by databases.*.collections.<poems table id>.documents.*.create (configured in
// Appwrite Console / appwrite.config.json). RxDB's replicateAppwrite plugin never sets
// permissions when it creates a document, so this function assigns per-document owner
// permissions right after creation, based on a `userId` field the app writes onto every poem.
export default async ({ req, res, log }) => {
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    .setKey(req.headers['x-appwrite-key'] ?? '');

  const databases = new Databases(client);
  const doc = req.bodyJson;
  const userId = doc?.userId;

  if (!userId) {
    log(`No userId on document ${doc?.$id} - skipping permission assignment.`);
    return res.json({ skipped: true });
  }

  await databases.updateDocument(
    doc.$databaseId,
    doc.$collectionId,
    doc.$id,
    {},
    [
      Permission.read(Role.user(userId)),
      Permission.update(Role.user(userId)),
      Permission.delete(Role.user(userId)),
    ]
  );

  return res.json({ success: true });
};
