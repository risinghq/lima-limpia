import { defineConfig } from 'drizzle-kit';

import { mustEnv } from './scripts/env.js';

const databaseUrl = process.env.DATABASE_URL_UNPOOLED || mustEnv('DATABASE_URL');

export default defineConfig({
  schema: './src/schema/index.ts',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: databaseUrl,
  },
  // PostGIS owns spatial_ref_sys and its views; they are not part of this schema.
  extensionsFilters: ['postgis'],
  verbose: true,
  strict: true,
});
