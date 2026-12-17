import process from 'node:process';

import { apiEnvironment, testEnvironment } from '@lima-garbage/database/testing';

/**
 * Write the OpenAPI document to apps/api/openapi.json, where the native app builds read it. The
 * app reads its config at import, and the pool connects only on a query, so placeholder settings
 * are enough.
 */
Object.assign(process.env, testEnvironment('postgres://unused'), apiEnvironment(4000));
const { app } = await import('@/app');

const response = await app.request('/api/openapi.json');
const document = await response.json();
await Bun.write(new URL('../../openapi.json', import.meta.url), `${JSON.stringify(document, null, 2)}\n`);
