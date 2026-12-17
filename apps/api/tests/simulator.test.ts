import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { BaseTest } from './base-test';
import { TEST_CONFIG, TEST_USERS } from './config';
import type { SuccessResponse } from './types';
import { createTestRoute, createTestTruck } from './utils';

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

describe('Truck simulator', () => {
  const baseTest = new BaseTest();

  beforeEach(async () => {
    await baseTest.setup();
  });

  afterAll(async () => {
    await baseTest.teardown();
  });

  test('a replay drives the assignment through the driver API and completes it', async () => {
    const { client, auth, db } = baseTest.ctx;
    await auth.loginAs('admin');
    const driver = await auth.loginAs('driver');
    const admin = auth.getHeaders('admin');

    const truck = await client.post<SuccessResponse<{ id: string }>>('/admin/trucks', createTestTruck(), admin);
    const route = await client.post<SuccessResponse<{ id: string }>>('/admin/routes', createTestRoute(), admin);
    const assignment = await client.post<SuccessResponse<{ id: string }>>(
      '/admin/assignments',
      {
        route_id: route.data.data.id,
        truck_id: truck.data.data.id,
        driver_id: driver.user.id,
        scheduled_start_time: new Date().toISOString(),
        scheduled_end_time: new Date(Date.now() + TWO_HOURS_MS).toISOString(),
      },
      admin,
    );
    const assignmentId = assignment.data.data.id;

    const simulator = Bun.spawn(
      [
        'bun',
        'src/cmd/simulate.ts',
        '--base-url',
        TEST_CONFIG.apiBaseUrl,
        '--email',
        TEST_USERS.driver.email,
        '--password',
        TEST_USERS.driver.password,
        // One fix a second over the ~1.5 km test route gives about 280 fixes, three requests.
        '--interval',
        '1',
        '--replay',
        '--complete',
      ],
      { stdout: 'pipe', stderr: 'pipe' },
    );
    const code = await simulator.exited;
    expect(await new Response(simulator.stderr).text()).toBe('');
    expect(code).toBe(0);

    const [status] = await db.query<{ status: string }>('SELECT status FROM route_assignment WHERE id = $1', [
      assignmentId,
    ]);
    expect(status?.status).toBe('completed');

    const fixes = await db.query<{ recorded_at: Date }>(
      'SELECT recorded_at FROM truck_location_history WHERE truck_id = $1 ORDER BY recorded_at',
      [truck.data.data.id],
    );
    expect(fixes.length).toBeGreaterThan(200);
    const times = fixes.map(({ recorded_at }) => new Date(recorded_at).getTime());
    expect(times.slice(1).every((time, index) => time - (times[index] ?? 0) === 1000)).toBe(true);
  });
});
