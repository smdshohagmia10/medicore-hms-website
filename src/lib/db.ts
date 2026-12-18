import mongoose from 'mongoose';

let connectionPromise: Promise<typeof mongoose | null> | null = null;
let isMongoConnected = false;

function hasExplicitDbName(uri: string): boolean {
  try {
    const withoutQuery = uri.split('?')[0];
    const schemeSplit = withoutQuery.split('://');
    if (schemeSplit.length < 2) return false;
    const afterHost = schemeSplit[1].split('/').slice(1).join('/');
    return afterHost.trim().length > 0;
  } catch {
    return false;
  }
}

export async function connectDatabase(): Promise<boolean> {
  const rawUri = process.env.MONGODB_URI?.trim();
  const uri = rawUri ? rawUri.replace(/^['"]|['"]$/g, '').trim() : undefined;
  if (!uri) {
    isMongoConnected = false;
    return false;
  }

  if (Number(mongoose.connection.readyState) === 1) {
    isMongoConnected = true;
    return true;
  }

  try {
    if (!connectionPromise) {
      connectionPromise = mongoose.connect(uri, {
        ...(hasExplicitDbName(uri) ? {} : { dbName: 'medicore_hms' }),
        serverSelectionTimeoutMS: 6000,
        maxPoolSize: 10,
      });
    }
    await connectionPromise;
    isMongoConnected = Number(mongoose.connection.readyState) === 1;
    return isMongoConnected;
  } catch (err) {
    console.warn('[MediCore DB] MongoDB connection unavailable, using local persistent store:', err instanceof Error ? err.message : 'Unknown error');
    connectionPromise = null;
    isMongoConnected = false;
    return false;
  }
}

export function getDatabaseMode(): 'mongodb' | 'local-store' {
  return isMongoConnected && Number(mongoose.connection.readyState) === 1 ? 'mongodb' : 'local-store';
}

export async function verifyMongoConnection(): Promise<{
  connected: boolean;
  databaseName: string | null;
  collections: string[];
}> {
  if (getDatabaseMode() !== 'mongodb' || !mongoose.connection.db) {
    return { connected: false, databaseName: null, collections: [] };
  }
  await mongoose.connection.db.admin().ping();
  const cols = await mongoose.connection.db.listCollections().toArray();
  return {
    connected: true,
    databaseName: mongoose.connection.db.databaseName,
    collections: cols.map((c) => c.name).sort(),
  };
}
