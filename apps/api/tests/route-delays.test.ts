import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { delayStep } from '@/internal/domains/delays/plan';

import { HTTP_STATUS } from './config';
import { TestClient } from './helpers/client';
import { Database } from './helpers/database';
import { locationBatch } from './helpers/location';
import { type Fixture, Tenancy } from './helpers/tenancy';

const client = new TestClient();
const db = new Database();
const tenancy = new Tenancy(client, db);

let fx: Fixture;

const delaysOf = (assignmentId: string) =>
  db.query<{ resolved_at: Date | null; peak_minutes_behind: number }>(
    'SELECT resolved_at, peak_minutes_behind FROM route_delay WHERE route_assignment_id = $1',
    [assignmentId],
  );

async function post(...fixes: Array<{ lat: number; lng: number }>) {
  const response = await client.post('/driver/location', locationBatch(...fixes), fx.a.driver.headers);
  expect(response.status).toBe(HTTP_STATUS.OK);
}

beforeAll(async () => {
  await db.clean();
  fx = await tenancy.createFixture();
});

afterAll(async () => {
  await db.close();
});

describe('delay hysteresis', () => {
  test.each([
    { name: 'on time', behind: 0, open: false, step: 'none' },
    { name: 'just under the opening threshold', behind: 14.9, open: false, step: 'none' },
    { name: 'at the opening threshold', behind: 15, open: false, step: 'open' },
    { name: 'between thresholds stays open', behind: 10, open: true, step: 'none' },
    { name: 'between thresholds stays closed', behind: 10, open: false, step: 'none' },
    { name: 'at the closing threshold', behind: 5, open: true, step: 'close' },
    { name: 'ahead of the plan closes', behind: -20, open: true, step: 'close' },
  ])('$name', ({ behind, open, step }) => {
    expect(delayStep(behind, open)).toBe(step);
  });
});

describe('route delays', () => {
  test('a truck behind its plan opens one delay, and catching up closes it', async () => {
    // The assignment window runs from an hour ago to an hour from now, so the first fix at the
    // route start is about an hour behind a plan that expects the middle of the route.
    const [opened, ...others] = await delaysOf(fx.a.assignmentId);
    expect(others).toHaveLength(0);
    expect(opened?.resolved_at).toBeNull();
    expect(opened?.peak_minutes_behind).toBeGreaterThan(50);

    await post(fx.a.center);
    expect(await delaysOf(fx.a.assignmentId)).toHaveLength(1);

    await post({ lat: fx.a.center.lat - 0.005, lng: fx.a.center.lng + 0.005 });
    const [closed] = await delaysOf(fx.a.assignmentId);
    expect(closed?.resolved_at).not.toBeNull();
  });
});
