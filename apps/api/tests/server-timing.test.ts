import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { BaseTest } from './base-test';
import { HTTP_STATUS, TEST_CONFIG } from './config';

/** `{ metric: { dur, desc } }` from a Server-Timing header. */
function parseServerTiming(header: string | null): Record<string, { dur: number; desc?: string }> {
  const metrics: Record<string, { dur: number; desc?: string }> = {};
  for (const entry of (header ?? '').split(',')) {
    const [name, ...params] = entry.trim().split(';');
    if (!name) {
      continue;
    }
    const values = Object.fromEntries(params.map((param) => param.split('=') as [string, string]));
    metrics[name] = { dur: Number(values.dur), desc: values.desc?.replaceAll('"', '') };
  }
  return metrics;
}

describe('Server-Timing', () => {
  const baseTest = new BaseTest();

  beforeEach(async () => {
    await baseTest.setup();
  });

  afterAll(async () => {
    await baseTest.teardown();
  });

  test('a staff request reports its auth and database time', async () => {
    await baseTest.ctx.auth.loginAs('admin');
    const response = await fetch(`${TEST_CONFIG.apiBaseUrl}/admin/trucks`, {
      headers: baseTest.ctx.auth.getHeaders('admin'),
    });
    expect(response.status).toBe(HTTP_STATUS.OK);

    const metrics = parseServerTiming(response.headers.get('server-timing'));
    // getSession and getActiveMemberRole.
    expect(metrics.auth?.desc).toBe('2');
    // The session, the member role and the trucks: at least three checkouts.
    expect(Number(metrics.db?.desc)).toBeGreaterThanOrEqual(3);
    expect(metrics.db?.dur).toBeLessThanOrEqual(metrics.total?.dur ?? 0);
  });

  test('a request that touches no table reports no database time', async () => {
    const response = await fetch(`${TEST_CONFIG.apiBaseUrl}/health`);

    const metrics = parseServerTiming(response.headers.get('server-timing'));
    expect(metrics.total?.dur).toBeGreaterThanOrEqual(0);
    expect(metrics.db).toBeUndefined();
  });
});
