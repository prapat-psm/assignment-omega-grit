import { z } from 'zod';

const WebEnvSchema = z.object({
  // Where the Hono API listens. Server components call it directly; the browser goes
  // through the /api rewrite in next.config.ts, so this never ships to the client.
  API_URL: z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, '')),
});
export type WebEnv = z.infer<typeof WebEnvSchema>;

type RawEnv = Record<string, string | undefined>;

/** Validate web env vars. Throws one error that names every bad variable. */
export function parseWebEnv(raw: RawEnv): WebEnv {
  const result = WebEnvSchema.safeParse(raw);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((i) => i.path.join('.')))];
    throw new Error(`Invalid or missing env: ${names.join(', ')}`);
  }
  return result.data;
}

/** Parsed on each call (cheap), never at import, so tests and client bundles don't trip on it. */
export function webEnv(raw: RawEnv = process.env): WebEnv {
  return parseWebEnv(raw);
}
