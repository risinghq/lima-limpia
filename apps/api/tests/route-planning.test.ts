import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { BaseTest } from './base-test';
import { HTTP_STATUS } from './config';
import type { SuccessResponse } from './types';

const START = { lat: -12.04, lng: -77.04 };
const SOUTH = { lat: -12.05, lng: -77.04 };
// The boundary covers lat -12.044 to -12.036, so the route leaves it halfway.
const HALF_SIDE = 0.004;

interface Preview {
  path: { lat: number; lng: number }[];
  distance_m: number;
  duration_s: number;
  residents: number;
  uncovered_residents: number;
  residents_per_km: number;
  collection_points: number;
}

interface Area {
  lat: number;
  lng: number;
  residents: number;
}

const RESIDENTS = {
  // About 55 m east of the route, inside the boundary.
  nearRoute: { lat: -12.042, lng: -77.0395 },
  // About 330 m east of the route, inside the boundary.
  farFromRoute: { lat: -12.04, lng: -77.037 },
  // About 55 m east of the route, past the southern edge of the boundary.
  outsideBoundary: { lat: -12.048, lng: -77.0395 },
};

describe('Route planning', () => {
  const baseTest = new BaseTest();

  beforeEach(async () => {
    const { db } = await baseTest.setup();
    const [org] = await db.query<{ id: string }>(`SELECT id FROM organization LIMIT 1`);
    await db.query(
      `INSERT INTO municipality_boundary (organization_id, area, source)
       VALUES ($1, ST_Multi(ST_MakeEnvelope($2, $3, $4, $5, 4326)), 'test')`,
      [org?.id, START.lng - HALF_SIDE, START.lat - HALF_SIDE, START.lng + HALF_SIDE, START.lat + HALF_SIDE],
    );
    await Promise.all(
      Object.entries(RESIDENTS).map(async ([name, home]) => {
        const [created] = await db.query<{ id: string }>(
          `INSERT INTO "user" (id, name, email, "emailVerified") VALUES (gen_random_uuid()::text, $1, $2, true) RETURNING id`,
          [name, `${name}@planning.test`],
        );
        await db.query(`INSERT INTO citizen_profile (user_id, lat, lng) VALUES ($1, $2, $3)`, [
          created?.id,
          home.lat,
          home.lng,
        ]);
      }),
    );
  });

  afterAll(async () => {
    await baseTest.teardown();
  });

  test('previews a route with the residents it reaches', async () => {
    const { client, auth } = baseTest.ctx;
    await auth.loginAs('admin');
    const response = await client.post<SuccessResponse<Preview>>(
      '/admin/route-plans/preview',
      { start: START, waypoints: [SOUTH] },
      auth.getHeaders('admin'),
    );

    expect(response.status).toBe(HTTP_STATUS.OK);
    const preview = response.data.data;
    expect(preview.path.length).toBeGreaterThanOrEqual(2);
    // 0.01 degrees of latitude is about 1.1 km.
    expect(preview.distance_m).toBeGreaterThan(1000);
    expect(preview.distance_m).toBeLessThan(1200);
    // Only the resident inside the boundary and within 150 m counts.
    expect(preview.residents).toBe(1);
    expect(preview.uncovered_residents).toBe(1);
    expect(preview.residents_per_km).toBeGreaterThan(0.5);
    expect(preview.collection_points).toBeGreaterThanOrEqual(2);
  });

  test('lists areas with residents and no route', async () => {
    const { client, auth } = baseTest.ctx;
    await auth.loginAs('admin');
    const response = await client.get<SuccessResponse<Area[]>>(
      '/admin/route-plans/uncovered?limit=10',
      auth.getHeaders('admin'),
    );

    expect(response.status).toBe(HTTP_STATUS.OK);
    const areas = response.data.data;
    expect(areas.reduce((sum, area) => sum + area.residents, 0)).toBe(2);
  });

  const rejected = [
    { name: 'no waypoints', body: { start: START, waypoints: [] }, status: HTTP_STATUS.BAD_REQUEST },
    {
      name: 'a missing start',
      body: { waypoints: [SOUTH] },
      status: HTTP_STATUS.BAD_REQUEST,
    },
  ];

  for (const { name, body, status } of rejected) {
    test(`rejects ${name}`, async () => {
      const { client, auth } = baseTest.ctx;
      await auth.loginAs('admin');
      const response = await client.post('/admin/route-plans/preview', body, auth.getHeaders('admin'));
      expect(response.status).toBe(status);
    });
  }

  test('refuses a resident', async () => {
    const { client, auth } = baseTest.ctx;
    await auth.loginAs('citizen');
    const headers = auth.getHeaders('citizen');
    const response = await client.post('/admin/route-plans/preview', { start: START, waypoints: [SOUTH] }, headers);
    expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
  });
});
