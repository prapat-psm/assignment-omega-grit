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
      // src/index.ts, src/cli: process entries (env, migrate, listen); smoke-tested by running them
      // (docker compose up api, pnpm db:migrate / db:seed). seed-guard.test.ts spawns the seed CLI.
      exclude: ['src/db/schema.ts', 'src/index.ts', 'src/cli/**'],
      reporter: ['text', 'json-summary', ['lcov', { projectRoot: '../..' }]],
      thresholds: { functions: 95, branches: 90 },
    },
  },
});
