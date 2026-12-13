import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.join(import.meta.dirname, 'src') },
  },
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
    passWithNoTests: true,
    setupFiles: ['./test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: [
        'src/components/**/*.tsx',
        'src/lib/**/*.ts',
        'src/hooks/**/*.ts',
        // Client parts of routes (ZoneStep, SeatStep, error pages): SonarQube counts them, so
        // measure them here too. page/layout are e2e territory, same as sonar.coverage.exclusions.
        'src/app/**/*.tsx',
      ],
      exclude: ['src/app/**/{page,layout}.tsx'],
      reporter: ['text', 'json-summary', ['lcov', { projectRoot: '../..' }]],
      thresholds: { functions: 95, branches: 90 },
    },
  },
});
