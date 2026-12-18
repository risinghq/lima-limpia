import { AsyncLocalStorage } from 'node:async_hooks';
import process from 'node:process';

import { createMiddleware } from 'hono/factory';
import type { Pool, PoolClient } from 'pg';

/** `conn` is the wait for a pool client, `db` the time a client is held, `auth` the session and role lookup. */
type Metric = 'auth' | 'conn' | 'db';

interface Span {
  ms: number;
  count: number;
}

type Timings = Map<Metric, Span>;

const storage = new AsyncLocalStorage<Timings>();
let coldStart = true;

function add(timings: Timings | undefined, metric: Metric, ms: number): void {
  if (!timings) {
    return;
  }
  const span = timings.get(metric) ?? { ms: 0, count: 0 };
  span.ms += ms;
  span.count += 1;
  timings.set(metric, span);
}

/** Time `work` under `metric` for the current request. */
export async function measure<T>(metric: Metric, work: () => Promise<T>): Promise<T> {
  const timings = storage.getStore();
  const start = performance.now();
  try {
    return await work();
  } finally {
    add(timings, metric, performance.now() - start);
  }
}

/**
 * Charge each pool checkout to the request that asked for it.
 *
 * pg runs its callbacks in the async context of the socket, which belongs to whichever request
 * opened the connection. The request's timings are therefore captured when `connect` is called,
 * not read when the client comes back. `pool.query` and Better Auth's Kysely dialect both go
 * through `connect`, so every query is counted.
 */
export function instrumentPool(pool: Pool): void {
  const connect = pool.connect.bind(pool);
  const held = new WeakMap<PoolClient, { timings: Timings | undefined; start: number }>();

  pool.on('release', (_error: Error | undefined, client: PoolClient) => {
    const checkout = held.get(client);
    if (checkout) {
      held.delete(client);
      add(checkout.timings, 'db', performance.now() - checkout.start);
    }
  });

  function checkedOut(timings: Timings | undefined, asked: number, client: PoolClient): void {
    const now = performance.now();
    add(timings, 'conn', now - asked);
    held.set(client, { timings, start: now });
  }

  pool.connect = ((callback?: (error: Error | undefined, client: PoolClient, done: () => void) => void) => {
    const timings = storage.getStore();
    const asked = performance.now();
    if (!callback) {
      return connect().then((client) => {
        checkedOut(timings, asked, client);
        return client;
      });
    }
    connect((error, client, done) => {
      if (!error && client) {
        checkedOut(timings, asked, client);
      }
      callback(error, client as PoolClient, done);
    });
  }) as Pool['connect'];
}

function format(metric: string, ms: number, description?: string): string {
  const desc = description ? `;desc="${description}"` : '';
  return `${metric};dur=${ms.toFixed(1)}${desc}`;
}

/**
 * Report where each request spent its time in a `Server-Timing` header. `boot` appears on the
 * first request an instance serves and holds the process uptime, which covers the cold start.
 */
export function serverTiming() {
  return createMiddleware(async (c, next) => {
    const timings: Timings = new Map();
    const start = performance.now();
    await storage.run(timings, next);

    const entries = [format('total', performance.now() - start)];
    for (const [metric, span] of timings) {
      entries.push(format(metric, span.ms, String(span.count)));
    }
    if (coldStart) {
      coldStart = false;
      entries.push(format('boot', process.uptime() * 1000));
    }
    c.res.headers.append('Server-Timing', entries.join(', '));
  });
}
