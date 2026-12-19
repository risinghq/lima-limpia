import process from 'node:process';

import {
  apiEnvironment,
  freePort,
  startTestDatabase,
  type TestDatabase,
  testEnvironment,
} from '@lima-garbage/database/testing';

import { startFakeOsrm } from './tests/helpers/fake-osrm';
import { startFakePush } from './tests/helpers/fake-push';

const SERVER_READY_TIMEOUT_MS = 30_000;
const SERVER_POLL_MS = 100;
const TIMEOUT_MS = process.env.CI === 'true' ? 25_000 : 15_000;

async function waitForServer(healthUrl: string): Promise<void> {
  const deadline = Date.now() + SERVER_READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      // oxlint-disable-next-line eslint/no-await-in-loop -- each probe waits for the previous one to fail.
      const response = await fetch(healthUrl);
      if (response.ok) {
        return;
      }
    } catch {
      // The server is not listening yet.
    }
    // oxlint-disable-next-line eslint/no-await-in-loop -- the next probe waits for this delay.
    await Bun.sleep(SERVER_POLL_MS);
  }
  throw new Error(`The API server did not answer ${healthUrl} within ${SERVER_READY_TIMEOUT_MS} ms`);
}

let database: TestDatabase | undefined;
let server: Bun.Subprocess | undefined;
let code: number | undefined;

// Password-reset tests send through this fake Resend endpoint so they never need a live key.
const emailSender = Bun.serve({
  port: 0,
  fetch(request) {
    if (request.method === 'POST' && new URL(request.url).pathname === '/emails') {
      return Response.json({ id: 'test-email-id' });
    }
    return new Response('not found', { status: 404 });
  },
});

const osrm = startFakeOsrm();
const push = await startFakePush();

try {
  database = await startTestDatabase();
  const port = await freePort();
  const env: Record<string, string | undefined> = {
    ...process.env,
    ...testEnvironment(database.url),
    ...apiEnvironment(port),
    RESEND_BASE_URL: emailSender.url.origin,
    ...osrm.env,
    ...push.env,
  };

  server = Bun.spawn(['bun', 'src/cmd/server.ts'], {
    env,
    stderr: 'inherit',
    stdout: 'inherit',
  });
  await waitForServer(`${env.API_BASE_URL}/health`);

  const tests = Bun.spawn(
    ['bun', 'test', '--sequential', '--timeout', TIMEOUT_MS.toString(), ...process.argv.slice(2)],
    {
      env,
      stderr: 'inherit',
      stdout: 'inherit',
    },
  );
  code = await tests.exited;
} finally {
  server?.kill();
  emailSender.stop(true);
  osrm.server.stop(true);
  push.server.stop(true);
  await database?.stop();
}
process.exit(code ?? 1);
