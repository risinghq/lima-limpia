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
  open_reports: number;
  median_days_to_resolve: number | null;
  on_time_share: number | null;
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

  test('counts open reports and the median days to resolve them per district', async () => {
    const a = fx.a;
    const insert = (id: string, status: string, daysToResolve: number | null) =>
      db.query(
        `INSERT INTO driver_issue_report (id, driver_id, route_assignment_id, organization_id, type, status, lat, lng, created_at, resolved_at)
         VALUES ($1, $2, $3, $4, 'blocked', $5::issue_status, 0, 0,
           now() - INTERVAL '1 day' - make_interval(days => COALESCE($6::int, 0)),
           CASE WHEN $6::int IS NULL THEN NULL ELSE now() - INTERVAL '1 day' END)`,
        [id, a.driver.id, a.assignmentId, a.organizationId, status, daysToResolve],
      );
    await insert('metro-driver-open', 'open', null);
    await insert('metro-driver-fast', 'resolved', 2);
    await insert('metro-driver-slow', 'resolved', 6);
    const response = await get<MetropolitanScorecard>(
      `/admin/metropolitan/scorecard?from=${new Date(Date.now() - 2 * DAY_MS).toISOString().slice(0, 10)}&to=${new Date(Date.now() + DAY_MS).toISOString().slice(0, 10)}`,
      metro,
    );
    const district = response.data.data.districts.find(({ id }) => id === a.organizationId);
    expect(district?.open_reports).toBeGreaterThanOrEqual(1);
    expect(district?.median_days_to_resolve).toBeCloseTo(4, 1);
    expect(district?.on_time_share).toBeNull();
    const quiet = response.data.data.districts.find(({ id }) => id === anconId);
    expect(quiet).toMatchObject({ open_reports: 0, median_days_to_resolve: null, on_time_share: null });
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

interface CoverageDistrict {
  id: string;
  street_km: number | null;
  weekly_route_km: number;
  covered_share: number | null;
  trucks: number;
  trucks_needed: number | null;
  truck_gap: number | null;
}

interface CoveragePlan {
  assumptions: { visits_per_week: number; km_per_shift: number | null };
  totals: { trucks: number; trucks_needed: number | null; districts_without_streets: number };
  districts: CoverageDistrict[];
}

describe('GET /admin/metropolitan/coverage', () => {
  const STREET_KM = 100;

  beforeAll(async () => {
    await db.query("INSERT INTO district_street_length (organization_id, km, source) VALUES ($1, $2, 'test')", [
      fx.a.organizationId,
      STREET_KM,
    ]);
    await db.query(
      "INSERT INTO route_schedule (route_id, organization_id, day_of_week, start_time) SELECT $1, $2, d, '08:00' FROM generate_series(1, 3) AS d",
      [fx.a.routeId, fx.a.organizationId],
    );
  });

  test('sizes each district from its street length, its scheduled routes and its trucks', async () => {
    const response = await get<CoveragePlan>('/admin/metropolitan/coverage?km_per_shift=10', metro);
    expect(response.status).toBe(HTTP_STATUS.OK);
    const { totals, districts } = response.data.data;
    const byId = new Map(districts.map((district) => [district.id, district]));

    const a = byId.get(fx.a.organizationId);
    // 100 km of streets, 3 visits a week, a truck covers 10 km x 6 shifts: 300 / 60 = 5 trucks.
    expect(a).toMatchObject({ street_km: STREET_KM, trucks: 1, trucks_needed: 5, truck_gap: 4 });
    expect(a?.weekly_route_km).toBeGreaterThan(0);
    expect(a?.covered_share).toBeCloseTo((a?.weekly_route_km ?? 0) / (STREET_KM * 3), 6);

    expect(byId.get(fx.b.organizationId)).toMatchObject({ street_km: null, trucks_needed: null });
    expect(totals).toMatchObject({ trucks: 2, trucks_needed: 5, districts_without_streets: 2 });
    expect(districts[0]?.id).toBe(fx.a.organizationId);
  });

  test('takes the shift length from the scheduled routes when none is given', async () => {
    const response = await get<CoveragePlan>('/admin/metropolitan/coverage?visits_per_week=1', metro);
    expect(response.status).toBe(HTTP_STATUS.OK);
    expect(response.data.data.assumptions.visits_per_week).toBe(1);
    expect(response.data.data.assumptions.km_per_shift).toBeGreaterThan(0);
  });

  test.each([
    { case: 'a municipality that oversees none', person: () => fx.a.owner, status: HTTP_STATUS.NOT_FOUND },
    { case: 'a driver', person: () => fx.a.driver, status: HTTP_STATUS.FORBIDDEN },
  ])('refuses $case', async ({ person, status }) => {
    const response = await get<unknown>('/admin/metropolitan/coverage', person());
    expect(response.status).toBe(status);
  });
});
