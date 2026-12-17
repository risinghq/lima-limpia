import { afterAll } from 'bun:test';
import process from 'node:process';

import { startTestDatabase, testEnvironment } from './database.ts';

const database = await startTestDatabase();
Object.assign(process.env, testEnvironment(database.url));

afterAll(() => database.stop());
