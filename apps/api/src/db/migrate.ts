import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { fileURLToPath } from 'node:url';
import type { DrizzleDb } from './client';

export const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));

/**
 * Apply pending migrations (default apps/api/drizzle). Safe to run on every start.
 * The bundled server (dist/index.js) passes its own folder: the default is relative to this file.
 */
export async function runMigrations(db: DrizzleDb, folder = migrationsFolder): Promise<void> {
  await migrate(db, { migrationsFolder: folder });
}
