import { z } from 'zod';

const EnvSchema = z.object({
  DATABASE_URL: z.string().min(1),
  // Guards the admin demo reset (wipes all data): no short, guessable tokens.
  ADMIN_TOKEN: z.string().min(16, 'ADMIN_TOKEN must be at least 16 chars'),
  PORT: z.coerce.number().int().positive().default(4000),
});
export type Env = z.infer<typeof EnvSchema>;

/** Scripts that only touch the database (db:migrate, db:seed). */
const DbEnvSchema = EnvSchema.pick({ DATABASE_URL: true });

type RawEnv = Record<string, string | undefined>;

function parseWith<S extends z.ZodType>(schema: S, raw: RawEnv): z.infer<S> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((i) => i.path.join('.')))];
    throw new Error(`Invalid or missing env: ${names.join(', ')}`);
  }
  return result.data;
}

function orExit<T>(parse: () => T): T {
  try {
    return parse();
  } catch (err) {
    console.error((err as Error).message);
    return process.exit(1);
  }
}

/** Validate env vars. Throws one error that names every bad variable. */
export function parseEnv(raw: RawEnv): Env {
  return parseWith(EnvSchema, raw);
}

/** Process entry: crash early with the variable name instead of failing later. */
export function loadEnv(raw: RawEnv = process.env): Env {
  return orExit(() => parseEnv(raw));
}

export function loadDbEnv(raw: RawEnv = process.env): z.infer<typeof DbEnvSchema> {
  return orExit(() => parseWith(DbEnvSchema, raw));
}
