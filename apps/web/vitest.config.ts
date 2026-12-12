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
        'src/app/**/{error,global-error,not-found,loading}.tsx',
      ],
      reporter: ['text', 'json-summary'],
      thresholds: { functions: 80 },
    },
  },
});
