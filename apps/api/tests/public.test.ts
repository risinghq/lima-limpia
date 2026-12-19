import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { nextPassAt } from '@/internal/domains/public/arrivals';

import { HTTP_STATUS } from './config';
import { TestClient } from './helpers/client';
import { Database } from './helpers/database';
import { locationBatch } from './helpers/location';
import { type Fixture, Tenancy } from './helpers/tenancy';
import type { SuccessResponse } from './types';

/**
 * The public map reads routes, live trucks and arrivals with no session. Each fixture route runs
 * from its center to a point 0.005 degrees south-east, and each truck stands at its start.
 */
const client = new TestClient();
const db = new Database();
const tenancy = new Tenancy(client, db);

let fx: Fixture;
let scheduledRouteId: string;

const EVERY_DAY_AT_SIX = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day_of_week: day, start_time: '06:00' }));
const DAY_MS = 86_400_000;

const roundCoordinate = (degrees: number) => Number(degrees.toFixed(6));
const routeEnd = (center: { lat: number; lng: number }) => ({
  lat: roundCoordinate(center.lat - 0.005),
  lng: roundCoordinate(center.lng + 0.005),
});
// North of A's own route, far enough to pass none of the fixture's routes.
const scheduledStart = () => ({ lat: fx.a.center.lat + 0.02, lng: fx.a.center.lng });
const unscheduledStart = () => ({ lat: fx.a.center.lat + 0.01, lng: fx.a.center.lng - 0.01 });

async function createRoute(name: string, start: { lat: number; lng: number }, schedules?: unknown[]): Promise<string> {
  const response = await client.post<SuccessResponse<{ id: string }>>(
    '/admin/routes',
    {
      name,
      start_lat: start.lat,
      start_lng: start.lng,
      estimated_duration_minutes: 60,
      waypoints: [{ lat: start.lat + 0.004, lng: start.lng, sequence_order: 1 }],
      schedules,
    },
    fx.a.owner.headers,
  );
  expect(response.status).toBe(HTTP_STATUS.CREATED);
  return response.data.data.id;
}

async function arrivalsAt(point: { lat: number; lng: number }) {
  const response = await client.get<SuccessResponse<Array<Record<string, unknown>>>>(
    `/public/arrivals?lat=${point.lat}&lng=${point.lng}`,
  );
  expect(response.status).toBe(HTTP_STATUS.OK);
  return response.data.data;
}

interface CollectionPoint {
  sequence_order: number;
  lat: number;
  lng: number;
  name: string;
  arrival_offset_minutes: number;
  window_minutes: number;
}

beforeAll(async () => {
  await db.clean();
  fx = await tenancy.createFixture();
  scheduledRouteId = await createRoute('Scheduled route', scheduledStart(), EVERY_DAY_AT_SIX);
  await createRoute('Unscheduled route', unscheduledStart());
});

afterAll(async () => {
  await db.close();
});

describe('public routes', () => {
  test('lists every active route of every municipality with its schedule', async () => {
    const response = await client.get<SuccessResponse<Array<{ id: string; schedules: unknown[] }>>>('/public/routes');

    expect(response.status).toBe(HTTP_STATUS.OK);
    const byId = new Map(response.data.data.map((route) => [route.id, route]));
    expect([...byId.keys()]).toEqual(expect.arrayContaining([fx.a.routeId, fx.b.routeId, scheduledRouteId]));
    expect(byId.get(scheduledRouteId)?.schedules).toEqual(EVERY_DAY_AT_SIX);
  });

  test('a route shows its collection points in order and not the line the truck drives', async () => {
    const response = await client.get<SuccessResponse<Record<string, unknown> & { stops: CollectionPoint[] }>>(
      `/public/routes/${fx.a.routeId}`,
    );

    expect(response.status).toBe(HTTP_STATUS.OK);
    expect(response.data.data).not.toHaveProperty('path');
    const { stops } = response.data.data;
    const { center } = fx.a;
    const end = routeEnd(center);
    expect(stops.length).toBeGreaterThanOrEqual(2);
    expect(stops.map((stop) => stop.sequence_order)).toEqual(stops.map((_, index) => index + 1));
    expect(stops[0]).toMatchObject({ ...center, name: 'Punto 1', arrival_offset_minutes: 0, window_minutes: 15 });
    expect(stops.at(-1)).toMatchObject({ name: `Punto ${stops.length}` });
    expect(stops.at(-1)?.lat).toBeCloseTo(end.lat, 6);
    expect(stops.at(-1)?.lng).toBeCloseTo(end.lng, 6);
    const offsets = stops.map((stop) => stop.arrival_offset_minutes);
    expect(offsets).toEqual(offsets.toSorted((x, y) => x - y));
  });

  test('the network carries every route with its collection points and no path, cached', async () => {
    const response =
      await client.get<SuccessResponse<Array<{ id: string; stops: CollectionPoint[] }>>>('/public/network');

    expect(response.status).toBe(HTTP_STATUS.OK);
    expect(response.headers.get('cache-control')).toContain('s-maxage=300');
    const own = response.data.data.find((route) => route.id === fx.a.routeId);
    expect(own).not.toHaveProperty('path');
    expect(own?.stops.length).toBeGreaterThanOrEqual(2);
    expect(response.data.data.map((route) => route.id)).toContain(fx.b.routeId);
  });

  test('every district carries its limit as a closed polygon, cached', async () => {
    const response =
      await client.get<
        SuccessResponse<Array<{ municipality_id: string; area: { type: string; coordinates: number[][][][] } }>>
      >('/public/districts');

    expect(response.status).toBe(HTTP_STATUS.OK);
    expect(response.headers.get('cache-control')).toContain('s-maxage=300');
    const own = response.data.data.find((district) => district.municipality_id === fx.a.organizationId);
    expect(own?.area.type).toBe('MultiPolygon');
    const ring = own?.area.coordinates[0]?.[0] ?? [];
    expect(ring[0]).toEqual(ring.at(-1));
    const lngs = ring.map(([lng]) => lng ?? 0);
    expect(Math.min(...lngs)).toBeCloseTo(fx.a.center.lng - 0.03, 4);
    expect(response.data.data.map((district) => district.municipality_id)).toContain(fx.b.organizationId);
  });

  test('an unknown route is not found', async () => {
    const response = await client.get(`/public/routes/${crypto.randomUUID()}`);

    expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
  });
});

describe('public positions', () => {
  test('shows each live truck where it is along its route, without driver details, cached briefly', async () => {
    const response = await client.get<SuccessResponse<Array<Record<string, unknown>>>>('/public/positions');

    expect(response.status).toBe(HTTP_STATUS.OK);
    expect(response.headers.get('cache-control')).toBe('public, max-age=5, s-maxage=5');
    const byTruck = new Map(response.data.data.map((position) => [position.truck_id, position]));
    expect(byTruck.get(fx.a.truckId)).toMatchObject({ route_id: fx.a.routeId, ...fx.a.center, progress: 0 });
    // The window is two hours and an hour in, so the plan has the truck half way along the route.
    const planned = byTruck.get(fx.a.truckId);
    expect(planned?.expected_lat as number).toBeCloseTo(fx.a.center.lat - 0.0025, 3);
    expect(planned?.expected_lng as number).toBeCloseTo(fx.a.center.lng + 0.0025, 3);
    expect(planned?.minutes_behind as number).toBeGreaterThan(50);
    expect(byTruck.get(fx.b.truckId)).toMatchObject({ route_id: fx.b.routeId, ...fx.b.center, progress: 0 });
    for (const position of response.data.data) {
      expect(Object.keys(position).filter((key) => key.includes('driver'))).toEqual([]);
    }
  });
});

describe('silent trucks', () => {
  const silentTrucks = async () => {
    const response =
      await client.get<SuccessResponse<Array<{ truck_id: string; last_seen_at: string | null }>>>(
        '/public/silent-trucks',
      );
    expect(response.status).toBe(HTTP_STATUS.OK);
    return new Map(response.data.data.map((truck) => [truck.truck_id, truck]));
  };
  const setFixAge = (truckId: string, minutes: number) =>
    db.query(`UPDATE truck_current_location SET recorded_at = NOW() - make_interval(mins => $2) WHERE truck_id = $1`, [
      truckId,
      minutes,
    ]);

  test('lists a run whose last fix is stale, and drops it once the truck reports again', async () => {
    expect((await silentTrucks()).size).toBe(0);

    await setFixAge(fx.a.truckId, 20);
    const stale = await silentTrucks();
    expect([...stale.keys()]).toEqual([fx.a.truckId]);
    expect(stale.get(fx.a.truckId)?.last_seen_at).not.toBeNull();

    await setFixAge(fx.a.truckId, 0);
    expect((await silentTrucks()).size).toBe(0);
  });
});

describe('public arrivals', () => {
  test('a live truck before the point arrives in the planned time for the path between them', async () => {
    const arrivals = await arrivalsAt(routeEnd(fx.a.center));

    expect(arrivals).toEqual([
      expect.objectContaining({
        route_id: fx.a.routeId,
        status: 'approaching',
        truck_id: fx.a.truckId,
        eta_minutes: 90,
      }),
    ]);
  });

  test('a route with no truck out gives its next planned pass', async () => {
    const before = Date.now();
    const [arrival] = await arrivalsAt(scheduledStart());

    expect(arrival).toMatchObject({ route_id: scheduledRouteId, status: 'scheduled' });
    const nextPass = Date.parse(String(arrival?.next_pass_at));
    expect(nextPass).toBeGreaterThanOrEqual(before);
    expect(nextPass).toBeLessThanOrEqual(before + DAY_MS);
  });

  test('a route with no truck out and no schedule is unscheduled', async () => {
    const arrivals = await arrivalsAt(unscheduledStart());

    expect(arrivals).toEqual([expect.objectContaining({ status: 'unscheduled' })]);
  });

  test('a point no route passes has no arrivals', async () => {
    expect(await arrivalsAt({ lat: -12.3, lng: -76.9 })).toEqual([]);
  });

  test('a live truck past the point has passed', async () => {
    await client.post('/driver/location', locationBatch(routeEnd(fx.b.center)), fx.b.driver.headers);

    const arrivals = await arrivalsAt(fx.b.center);

    expect(arrivals).toEqual([expect.objectContaining({ route_id: fx.b.routeId, status: 'passed' })]);
  });

  test('a point without coordinates is rejected', async () => {
    const response = await client.get('/public/arrivals?lat=-12.04');

    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
  });
});

describe('next planned pass', () => {
  // 2026-12-17 is a Thursday (day 4). Lima is UTC-5.
  const cases = [
    {
      name: 'later today, offset by the path fraction',
      now: '2026-12-17T08:00:00Z',
      schedules: [{ day_of_week: 4, start_time: '06:00' }],
      fraction: 0.5,
      expected: '2026-12-17T11:30:00.000Z',
    },
    {
      name: 'next week when today’s pass is over',
      now: '2026-12-17T08:00:00Z',
      schedules: [{ day_of_week: 4, start_time: '02:00' }],
      fraction: 0,
      expected: '2026-12-24T07:00:00.000Z',
    },
    {
      name: 'on the Lima day, when UTC has already moved to the next one',
      now: '2026-12-18T03:00:00Z',
      schedules: [{ day_of_week: 5, start_time: '05:00' }],
      fraction: 0,
      expected: '2026-12-18T10:00:00.000Z',
    },
    { name: 'none without a schedule', now: '2026-12-17T08:00:00Z', schedules: [], fraction: 0, expected: null },
  ];

  for (const { name, now, schedules, fraction, expected } of cases) {
    test(name, () => {
      expect(nextPassAt(schedules, fraction, 60, new Date(now))?.toISOString() ?? null).toBe(expected);
    });
  }
});
