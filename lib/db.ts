import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema";

type Db = PostgresJsDatabase<typeof schema>;

// One client per process. Dev hot reload re-evaluates this module, so the
// client lives on globalThis to avoid opening a new pool on every reload.
const globalForDb = globalThis as typeof globalThis & { githoloDb?: Db };

export function getDb(): Db {
  if (globalForDb.githoloDb) return globalForDb.githoloDb;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and set it.",
    );
  }
  // Tuned for serverless functions on Neon's pooled endpoint (PgBouncer in
  // transaction mode): few connections per instance, close idle ones quickly,
  // fail fast on connect, and no named prepared statements.
  const client = postgres(url, {
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });
  globalForDb.githoloDb = drizzle(client, { schema });
  return globalForDb.githoloDb;
}
