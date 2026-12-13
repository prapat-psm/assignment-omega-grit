import { readFileSync } from 'node:fs';

/** One version for the whole monorepo: the root package.json is the source of truth. */
export const appVersion: string = JSON.parse(
  readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'),
).version;
