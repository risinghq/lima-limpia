import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { DriverClient, MAX_FIXES_PER_REQUEST } from '@/simulator/driver-client';
import { planTrip } from '@/simulator/trip';

import { BaseTest } from './base-test';
import { HTTP_STATUS, TEST_CONFIG, TEST_USERS } from './config';
import type { SuccessResponse } from './types';
import { createTestIssue, createTestRoute, createTestTruck } from './utils';

const DAY_MS = 24 * 60 * 60 * 1000;
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

interface RouteScore {
  id: string;
  name: string;
  planned_runs: number;
  completed_runs: number;
  served_runs: number;
  missed_stops: number;
}

interface Scorecard {
  totals: { planned_runs: number; completed_runs: number; served_runs: number; missed_stops: number };
  routes: RouteScore[];
  hotspots: { reports: number; top_type: string }[];
}

interface RouteRuns {
  name: string;
  runs: { coverage: number; missed_path: unknown[][] }[];
}

/** A window from yesterday to tomorrow, so the test does not depend on the hour in Lima. */
function window(): string {
  const day = (offset: number) => new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10);
  return `from=${day(-1)}&to=${day(1)}`;
}

describe('District scorecard', () => {
  const baseTest = new BaseTest();

  beforeEach(async () => {
    await baseTest.setup();
  });

  afterAll(async () => {
    await baseTest.teardown();
  });

  /** Drives one new route through the driver API, sending the first `share` of the trip's fixes. */
  async function driveRun(name: string, share: number): Promise<string> {
    const { client, auth } = baseTest.ctx;
    const admin = auth.getHeaders('admin');
    const driverId = (await auth.loginAs('driver')).user.id;

    const truck = await client.post<SuccessResponse<{ id: string }>>('/admin/trucks', createTestTruck(name), admin);
    const route = await client.post<SuccessResponse<{ id: string }>>('/admin/routes', createTestRoute(name), admin);
    await client.post(
      '/admin/assignments',
      {
        route_id: route.data.data.id,
        truck_id: truck.data.data.id,
        driver_id: driverId,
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
      speedMetresPerSecond: 5,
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
    return route.data.data.id;
  }

  test('ranks the route that was left half done first and shows what it missed', async () => {
    const { client, auth } = baseTest.ctx;
    await auth.loginAs('admin');
    await driveRun('Ruta completa', 1);
    const halfRoute = await driveRun('Ruta a medias', 0.5);
    const admin = auth.getHeaders('admin');

    const scorecard = await client.get<{ data: Scorecard }>(`/admin/scorecard?${window()}`, admin);
    expect(scorecard.status).toBe(HTTP_STATUS.OK);
    const { totals, routes } = scorecard.data.data;
    expect(routes.map(({ name }) => name)).toEqual(['Ruta a medias', 'Ruta completa']);
    expect(routes.map(({ served_runs }) => served_runs)).toEqual([0, 1]);
    expect(totals).toMatchObject({ planned_runs: 2, completed_runs: 2, served_runs: 1, missed_stops: 1 });

    const detail = await client.get<{ data: RouteRuns }>(`/admin/scorecard/routes/${halfRoute}?${window()}`, admin);
    expect(detail.status).toBe(HTTP_STATUS.OK);
    expect(detail.data.data.runs).toHaveLength(1);
    expect(detail.data.data.runs[0]?.missed_path.length).toBeGreaterThan(0);
  });

  test('groups nearby citizen reports into one hotspot', async () => {
    const { client, auth } = baseTest.ctx;
    await auth.loginAs('admin');
    const admin = auth.getHeaders('admin');
    const offsets = [0, 0.0003, 0.0006];
    await Promise.all(
      offsets.map((offset) =>
        client.post('/admin/issues', { ...createTestIssue('illegal_dumping'), lat: -12.1 + offset, lng: -77.1 }, admin),
      ),
    );
    await client.post('/admin/issues', { ...createTestIssue(), lat: -12.2, lng: -77.2 }, admin);

    const scorecard = await client.get<{ data: Scorecard }>(`/admin/scorecard?${window()}`, admin);
    expect(scorecard.data.data.hotspots).toEqual([
      expect.objectContaining({ reports: 3, top_type: 'illegal_dumping' }),
    ]);
  });

  test('refuses drivers and a window that ends before it starts', async () => {
    const { client, auth } = baseTest.ctx;
    await auth.loginAs('admin');
    await auth.loginAs('driver');

    const asDriver = await client.get(`/admin/scorecard?${window()}`, auth.getHeaders('driver'));
    expect(asDriver.status).toBe(HTTP_STATUS.FORBIDDEN);

    const reversed = await client.get('/admin/scorecard?from=2026-12-10&to=2026-12-01', auth.getHeaders('admin'));
    expect(reversed.status).toBe(HTTP_STATUS.BAD_REQUEST);
  });
});
