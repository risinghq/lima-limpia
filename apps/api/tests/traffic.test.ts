import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { HTTP_STATUS } from './config';
import { TestClient } from './helpers/client';
import { Database } from './helpers/database';
import { type Fixture, type Person, Tenancy } from './helpers/tenancy';
import type { SuccessResponse } from './types';

interface HourFactor {
  day_of_week: number;
  hour: number;
  factor: number;
  runs: number;
  source: 'default' | 'blended';
}

interface DayPlan {
  day_of_week: number;
  scheduled_start: string;
  expected_minutes: number;
  best_start: string;
  best_minutes: number;
  saving_minutes: number;
}

interface RouteTraffic {
  free_flow_minutes: number;
  days: DayPlan[];
}

const MONDAY = 1;
const EVENING_PEAK_HOUR = 18;
const LIMA_UTC_OFFSET_HOURS = 5;
const DAY_MS = 86_400_000;

/** The latest Monday at the evening peak in Lima, as the naive UTC instant the schema stores. */
function lastMondayEveningPeak(): Date {
  const now = new Date();
  const daysBack = (now.getUTCDay() - MONDAY + 7) % 7 || 7;
  const monday = new Date(now.getTime() - daysBack * DAY_MS);
  monday.setUTCHours(EVENING_PEAK_HOUR + LIMA_UTC_OFFSET_HOURS, 0, 0, 0);
  return monday;
}

const client = new TestClient();
const db = new Database();
const tenancy = new Tenancy(client, db);

let fx: Fixture;

async function get<T>(path: string, as: Person) {
  return client.get<SuccessResponse<T>>(path, as.headers);
}

beforeAll(async () => {
  await db.clean();
  fx = await tenancy.createFixture();
  const start = lastMondayEveningPeak();
  // The route estimates 90 minutes. This run took 180, so the peak hour runs at twice free-flow.
  await db.query(
    `UPDATE route_assignment
     SET status = 'completed', actual_start_time = $2, actual_end_time = $2::timestamp + interval '180 minutes'
     WHERE id = $1`,
    [fx.a.assignmentId, start.toISOString()],
  );
  await db.query(
    `INSERT INTO route_schedule (route_id, organization_id, day_of_week, start_time)
     VALUES ($1, $2, $3, '18:00')`,
    [fx.a.routeId, fx.a.organizationId, MONDAY],
  );
});

afterAll(async () => {
  await db.close();
});

describe('GET /admin/traffic', () => {
  test('gives a factor for every hour of the week and marks the hour that completed runs corrected', async () => {
    const response = await get<HourFactor[]>('/admin/traffic', fx.a.owner);
    expect(response.status).toBe(HTTP_STATUS.OK);
    const hours = response.data.data;
    expect(hours).toHaveLength(7 * 24);

    const blended = hours.filter(({ source }) => source === 'blended');
    expect(blended).toHaveLength(1);
    expect(blended[0]).toMatchObject({ day_of_week: MONDAY, hour: EVENING_PEAK_HOUR, runs: 1 });
    const night = hours.find(({ day_of_week, hour }) => day_of_week === MONDAY && hour === 3);
    expect(night).toMatchObject({ factor: 1, source: 'default' });
  });

  test('reads only the caller district', async () => {
    const response = await get<HourFactor[]>('/admin/traffic', fx.b.owner);
    expect(response.data.data.filter(({ source }) => source === 'blended')).toEqual([]);
  });
});

describe('GET /admin/traffic/routes/{id}', () => {
  test('moves a peak-hour start earlier when that saves time', async () => {
    const response = await get<RouteTraffic>(`/admin/traffic/routes/${fx.a.routeId}`, fx.a.owner);
    expect(response.status).toBe(HTTP_STATUS.OK);
    const { free_flow_minutes, days } = response.data.data;
    expect(free_flow_minutes).toBe(90);
    expect(days).toHaveLength(1);
    const [monday] = days;
    expect(monday).toMatchObject({ day_of_week: MONDAY, scheduled_start: '18:00' });
    expect(monday?.expected_minutes).toBeGreaterThan(free_flow_minutes);
    expect(monday?.saving_minutes).toBeGreaterThan(0);
    expect((monday?.best_start ?? '99:99') < '18:00').toBe(true);
    expect(monday?.best_minutes).toBe((monday?.expected_minutes ?? 0) - (monday?.saving_minutes ?? 0));
  });

  test('is not found for a route without a schedule and for another district', async () => {
    const own = await get<unknown>(`/admin/traffic/routes/${fx.b.routeId}`, fx.b.owner);
    expect(own.status).toBe(HTTP_STATUS.NOT_FOUND);
    const foreign = await get<unknown>(`/admin/traffic/routes/${fx.a.routeId}`, fx.b.owner);
    expect(foreign.status).toBe(HTTP_STATUS.NOT_FOUND);
  });
});
