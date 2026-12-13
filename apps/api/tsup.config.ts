import { defineConfig } from 'tsup';

/**
 * Production build for the Docker image: one ESM file, dist/index.js.
 * @omega/shared ships TypeScript source, so it is bundled in; npm deps stay external.
 */
export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  platform: 'node',
  target: 'node24',
  noExternal: ['@omega/shared'],
  clean: true,
});
