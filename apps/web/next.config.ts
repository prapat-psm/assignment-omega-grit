import { existsSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';
import { webEnv } from './src/env';

const repoRoot = path.join(import.meta.dirname, '../..');

// Local dev keeps one .env at the repo root (.env.example). Real env vars win over it.
const rootEnvFile = path.join(repoRoot, '.env');
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

// Crash at dev/build start with the variable name instead of a broken /api proxy later.
const { API_URL } = webEnv();

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Small self-contained server bundle for the Docker image (plan Task 10).
  output: 'standalone',
  // Trace files from the monorepo root so @omega/shared lands in the bundle.
  outputFileTracingRoot: repoRoot,
  // @omega/shared ships TypeScript source, so Next must compile it.
  transpilePackages: ['@omega/shared'],
  // The browser calls same-origin /api/*; Next forwards it to the API, so no CORS is needed.
  // Rewrites are fixed at build time, which is why API_URL is a build arg too (plan Task 10).
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/:path*` }];
  },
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
