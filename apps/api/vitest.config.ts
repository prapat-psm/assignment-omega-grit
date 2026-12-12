import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // Integration tests share one Postgres database: run files one at a time.
    pool: 'forks',
    fileParallelism: false,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Declarative table definitions: Drizzle only calls their FK lambdas inside drizzle-kit.
      // src/index.ts: process entry (env, migrate, listen); smoke-tested by running `pnpm start`.
      exclude: ['src/db/schema.ts', 'src/index.ts'],
      reporter: ['text', 'json-summary', ['lcov', { projectRoot: '../..' }]],
      thresholds: { functions: 80 },
    },
  },
});
