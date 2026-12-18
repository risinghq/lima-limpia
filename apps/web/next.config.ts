import path from 'node:path';

import type { NextConfig } from 'next';

// Next.js and Turbopack trace from the monorepo root in development. A build elsewhere sets
// USE_MONOREPO_PATHS=true to do the same.
const useMonorepoPaths = process.env.NODE_ENV === 'development' || process.env.USE_MONOREPO_PATHS === 'true';
const monorepoRoot = path.join(__dirname, '..', '..');

const nextConfig: NextConfig = {
  ...(useMonorepoPaths && {
    outputFileTracingRoot: monorepoRoot,
    turbopack: {
      root: monorepoRoot,
    },
  }),
  pageExtensions: ['ts', 'tsx'],
  experimental: {
    cssChunking: true,
  },
  transpilePackages: ['next-mdx-remote'],
  // The dev badge sits on the map attribution in every corner the sidebar leaves free. Errors still raise the overlay.
  devIndicators: false,
  poweredByHeader: false,
  // The repository keeps its agent rules in the root AGENTS.md; next dev would write a second copy here.
  agentRules: false,
};

export default nextConfig;
