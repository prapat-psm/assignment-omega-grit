/* CLI: pnpm --filter @omega/api db:migrate */
import { createDb } from '../db/client';
import { runMigrations } from '../db/migrate';
import { loadDbEnv } from '../env';

const { DATABASE_URL } = loadDbEnv();
const { db, sql } = createDb(DATABASE_URL, { max: 1 });
await runMigrations(db);
console.log('migrations applied');
await sql.end();
