import { getDatabase, type DatabaseConnection } from "@netlify/database";

type QueryResult = { rows: Record<string, unknown>[] };
type TxClient = {
  query: (text: string, params?: unknown[]) => Promise<QueryResult>;
  release: () => void;
};

let cached: { url: string; db: DatabaseConnection } | null = null;

function readEnv(name: string): string | undefined {
  const fromProcess = process.env[name];
  if (fromProcess) return fromProcess;
  try {
    const netlify = (globalThis as { Netlify?: { env?: { get: (key: string) => string | undefined } } }).Netlify;
    const value = netlify?.env?.get(name);
    return value || undefined;
  } catch {
    return undefined;
  }
}

export function envVar(name: string): string | undefined {
  const value = readEnv(name);
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

export function getDb(): DatabaseConnection {
  const url = envVar("NETLIFY_DB_URL") ?? "";
  if (cached && cached.url === url) return cached.db;
  if (cached) {
    void cached.db.pool.end().catch(() => undefined);
  }
  const db = url ? getDatabase({ connectionString: url }) : getDatabase();
  const pool = db.pool as { on?: (event: "error", listener: (error: unknown) => void) => void };
  pool.on?.("error", () => undefined);
  cached = { url, db };
  return db;
}

export async function closeDb(): Promise<void> {
  if (!cached) return;
  const pool = cached.db.pool;
  cached = null;
  await pool.end().catch(() => undefined);
}

export async function poolQuery(text: string, params: unknown[] = []): Promise<QueryResult> {
  const pool = getDb().pool as { query: (sql: string, values?: unknown[]) => Promise<QueryResult> };
  return pool.query(text, params);
}

export async function withTx<T>(fn: (client: TxClient) => Promise<T>): Promise<T> {
  const pool = getDb().pool as { connect: () => Promise<TxClient> };
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* the transaction may already be closed */
    }
    throw error;
  } finally {
    client.release();
  }
}
