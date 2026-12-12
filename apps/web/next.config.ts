import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Small self-contained server bundle for the Docker image (plan Task 10).
  output: 'standalone',
  // Trace files from the monorepo root so @omega/shared lands in the bundle.
  outputFileTracingRoot: path.join(import.meta.dirname, '../..'),
  // @omega/shared ships TypeScript source, so Next must compile it.
  transpilePackages: ['@omega/shared'],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
