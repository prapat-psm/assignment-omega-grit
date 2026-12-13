import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type DrizzleDb = PostgresJsDatabase<typeof schema>;

/** One pool per process. `sql` is exposed for LISTEN/NOTIFY and for closing the pool. */
export function createDb(url: string, options: { max?: number } = {}) {
  const sql = postgres(url, { max: 10, onnotice: () => undefined, ...options });
  const db: DrizzleDb = drizzle(sql, { schema });
  return { db, sql };
}
