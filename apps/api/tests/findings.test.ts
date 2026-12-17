import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { DriverClient, MAX_FIXES_PER_REQUEST } from '@/simulator/driver-client';
import { planTrip } from '@/simulator/trip';

import { BaseTest } from './base-test';
import { TEST_CONFIG, TEST_USERS } from './config';
import type { SuccessResponse } from './types';
import { createTestRoute, createTestTruck } from './utils';

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const SPEED_METRES_PER_SECOND = 5;

interface Report {
  coverage: number;
  has_missed_path: boolean;
}

interface Visit {
  sequence_order: number;
  arrived_at: Date | null;
}

describe('Run measurement', () => {
  const baseTest = new BaseTest();

  beforeEach(async () => {
    await baseTest.setup();
  });

  afterAll(async () => {
    await baseTest.teardown();
  });

  /** Drives one assignment through the driver API, sending the first `share` of the trip's fixes. */
  async function driveRun(share: number) {
    const { client, auth, db } = baseTest.ctx;
    await auth.loginAs('admin');
    const driverSession = await auth.loginAs('driver');
    const admin = auth.getHeaders('admin');

    const truck = await client.post<SuccessResponse<{ id: string }>>('/admin/trucks', createTestTruck(), admin);
    const route = await client.post<SuccessResponse<{ id: string }>>('/admin/routes', createTestRoute(), admin);
    await client.post<SuccessResponse<{ id: string }>>(
      '/admin/assignments',
      {
        route_id: route.data.data.id,
        truck_id: truck.data.data.id,
        driver_id: driverSession.user.id,
        scheduled_start_time: new Date().toISOString(),
        scheduled_end_time: new Date(Date.now() + TWO_HOURS_MS).toISOString(),
      },
      admin,
    );

    const driver = await DriverClient.signIn(
      TEST_CONFIG.apiBaseUrl,
      TEST_USERS.driver.email,
      TEST_USERS.driver.password,
    );
    const current = await driver.currentRoute();
    const plan = planTrip(current.stops, {
      speedMetresPerSecond: SPEED_METRES_PER_SECOND,
      intervalSeconds: 1,
      startAt: new Date(Date.now() - TWO_HOURS_MS),
    });
    const fixes = plan.slice(0, Math.ceil(plan.length * share));

    await driver.start(current.id);
    for (let index = 0; index < fixes.length; index += MAX_FIXES_PER_REQUEST) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- a phone uploads its buffered fixes one batch after another.
      await driver.sendLocations(fixes.slice(index, index + MAX_FIXES_PER_REQUEST));
    }
    await driver.complete(current.id);

    const reports = await db.query<Report>(
      `SELECT coverage, missed_path IS NOT NULL AS has_missed_path
       FROM assignment_service_report WHERE route_assignment_id = $1`,
      [current.id],
    );
    const visits = await db.query<Visit>(
      `SELECT sequence_order, arrived_at FROM assignment_stop_visit
       WHERE route_assignment_id = $1 ORDER BY sequence_order`,
      [current.id],
    );
    return { report: reports[0], visits };
  }

  test('a run that drives the whole route covers it and reaches every stop', async () => {
    const { report, visits } = await driveRun(1);

    expect(report?.coverage).toBeGreaterThanOrEqual(0.99);
    expect(report?.has_missed_path).toBe(false);
    expect(visits.map(({ sequence_order }) => sequence_order)).toEqual([1, 2]);
    expect(visits.every(({ arrived_at }) => arrived_at !== null)).toBe(true);
  });

  test('a run that stops halfway leaves the rest of the route missed and the last stop unvisited', async () => {
    const { report, visits } = await driveRun(0.5);

    expect(report?.coverage).toBeGreaterThan(0.4);
    expect(report?.coverage).toBeLessThan(0.6);
    expect(report?.has_missed_path).toBe(true);
    expect(visits[0]?.arrived_at).not.toBeNull();
    expect(visits[1]?.arrived_at).toBeNull();
  });
});
