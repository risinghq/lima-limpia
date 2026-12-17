import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { HTTP_STATUS } from './config';
import { TestClient } from './helpers/client';
import { Database } from './helpers/database';
import { type Fixture, ids, type Person, Tenancy } from './helpers/tenancy';
import type { SuccessResponse } from './types';

interface DistrictScore {
  id: string;
  name: string;
  routes: number;
  planned_runs: number;
}

interface MetropolitanScorecard {
  totals: { planned_runs: number };
  districts: DistrictScore[];
}

const DAY_MS = 86_400_000;

/** A window from yesterday to tomorrow, so the test does not depend on the hour in Lima. */
function window(): string {
  const day = (offset: number) => new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10);
  return `from=${day(-1)}&to=${day(1)}`;
}

/**
 * A metropolitan municipality oversees A, B and Ancón, a district with no routes. A and B each have
 * one truck and one assignment from the tenancy fixture.
 */
const client = new TestClient();
const db = new Database();
const tenancy = new Tenancy(client, db);

let fx: Fixture;
let metro: Person;
let anconId: string;

async function link(metropolitanId: string, districtId: string): Promise<void> {
  await db.query(
    'INSERT INTO metropolitan_district (district_organization_id, metropolitan_organization_id) VALUES ($1, $2)',
    [districtId, metropolitanId],
  );
}

async function get<T>(path: string, as: Person) {
  return client.get<SuccessResponse<T>>(path, as.headers);
}

beforeAll(async () => {
  await db.clean();
  fx = await tenancy.createFixture();
  const metroId = await tenancy.createOrganization('Lima Metropolitana', 'lima-metropolitana');
  anconId = await tenancy.createOrganization('Ancón', 'ancon');
  metro = await tenancy.createStaff(metroId, 'owner', 'owner-metro@tenancy.test');
  await Promise.all([fx.a.organizationId, fx.b.organizationId, anconId].map((id) => link(metroId, id)));
});

afterAll(async () => {
  await db.close();
});

describe('GET /admin/metropolitan', () => {
  test('lists the overseen districts by name', async () => {
    const response = await get<{ name: string }[]>('/admin/metropolitan', metro);
    expect(response.status).toBe(HTTP_STATUS.OK);
    expect(response.data.data.map(({ name }) => name)).toEqual(['Ancón', 'Municipality a', 'Municipality b']);
  });

  test('is empty for a municipality that oversees none', async () => {
    const response = await get<unknown[]>('/admin/metropolitan', fx.a.owner);
    expect(response.status).toBe(HTTP_STATUS.OK);
    expect(response.data.data).toEqual([]);
  });

  test('refuses a driver', async () => {
    const response = await get<unknown[]>('/admin/metropolitan', fx.a.driver);
    expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
  });
});

describe('GET /admin/metropolitan/scorecard', () => {
  test('scores every district and puts the one with no runs last', async () => {
    const response = await get<MetropolitanScorecard>(`/admin/metropolitan/scorecard?${window()}`, metro);
    expect(response.status).toBe(HTTP_STATUS.OK);
    const { totals, districts } = response.data.data;
    expect(totals.planned_runs).toBe(2);
    expect(districts.map(({ id, routes, planned_runs }) => ({ id, routes, planned_runs }))).toEqual([
      { id: fx.a.organizationId, routes: 1, planned_runs: 1 },
      { id: fx.b.organizationId, routes: 1, planned_runs: 1 },
      { id: anconId, routes: 0, planned_runs: 0 },
    ]);
  });

  test('is not found for a municipality that oversees none', async () => {
    const response = await get<unknown>(`/admin/metropolitan/scorecard?${window()}`, fx.a.owner);
    expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
  });
});

describe('GET /admin/metropolitan/trucks', () => {
  test('lists the active trucks of every district', async () => {
    const response = await get<{ id: string }[]>('/admin/metropolitan/trucks', metro);
    expect(response.status).toBe(HTTP_STATUS.OK);
    expect(ids(response.data.data).toSorted()).toEqual([fx.a.truckId, fx.b.truckId].toSorted());
  });
});
