import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { DrizzleDb } from './client';

export const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));

/** Apply pending migrations from apps/api/drizzle. Safe to run on every start. */
export async function runMigrations(db: DrizzleDb): Promise<void> {
  await migrate(db, { migrationsFolder });
}

/* CLI: pnpm --filter @omega/api db:migrate */
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { loadDbEnv } = await import('../env');
  const { createDb } = await import('./client');
  const { DATABASE_URL } = loadDbEnv();
  const { db, sql } = createDb(DATABASE_URL, { max: 1 });
  await runMigrations(db);
  console.log('migrations applied');
  await sql.end();
}
