import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { limitsSource } from './lima-district-limits.ts';
import { ensureRunHistory } from './seed-history.ts';
import { routeDistricts } from './seed-routes.ts';
import {
  auth,
  db,
  ensureBoundary,
  ensureDistrictRoutes,
  ensureLimaDistricts,
  ensureRoute,
  ensureUser,
  getOrganizationId,
  seedRoutes,
} from './seed.ts';

let organizationId: string;

beforeEach(async () => {
  await db.query('TRUNCATE TABLE organization, "user" CASCADE');
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO organization (id, name, slug) VALUES (gen_random_uuid(), 'Seed Org', 'seed-org') RETURNING id`,
  );
  // oxlint-disable-next-line typescript/no-non-null-assertion -- the insert above always returns one row.
  organizationId = rows[0]!.id;
});

afterAll(async () => {
  await db.end();
});

test('fails with a clear message when no organization exists yet', async () => {
  await db.query('TRUNCATE TABLE organization, "user" CASCADE');
  await expect(getOrganizationId()).rejects.toThrow('setup:municipality');
});

describe('seeding the district', () => {
  const covers = async (longitude: number, latitude: number) => {
    const { rows } = await db.query<{ covers: boolean }>(
      'SELECT ST_Covers(area, ST_SetSRID(ST_MakePoint($2, $3), 4326)) AS covers FROM municipality_boundary WHERE organization_id = $1',
      [organizationId, longitude, latitude],
    );
    return rows[0]?.covers;
  };

  test('loads Cercado de Lima from the district limits', async () => {
    const client = await db.connect();
    try {
      await ensureBoundary(client, organizationId);
    } finally {
      client.release();
    }

    expect(await covers(-77.0428, -12.0464)).toBe(true);
    expect(await covers(-77.0302, -12.1219)).toBe(false);
    const { rows } = await db.query('SELECT source FROM municipality_boundary WHERE organization_id = $1', [
      organizationId,
    ]);
    expect(rows).toEqual([{ source: limitsSource('150101') }]);
  });

  test('keeps a district the municipality already loaded', async () => {
    await db.query(
      `INSERT INTO municipality_boundary (organization_id, area, source)
       VALUES ($1, ST_Multi(ST_Buffer(ST_SetSRID(ST_MakePoint(-77.0302, -12.1219), 4326)::geography, 500)::geometry), 'own.geojson')`,
      [organizationId],
    );
    const client = await db.connect();
    try {
      await ensureBoundary(client, organizationId);
    } finally {
      client.release();
    }

    expect(await covers(-77.0302, -12.1219)).toBe(true);
    expect(await covers(-77.0428, -12.0464)).toBe(false);
  });
});

describe('seeding the Lima districts', () => {
  const seedDistricts = async () => {
    const client = await db.connect();
    try {
      await ensureLimaDistricts(client, organizationId);
    } finally {
      client.release();
    }
  };

  test('puts each district under the seeded municipality with its own limits', async () => {
    await seedDistricts();
    await seedDistricts();

    const { rows: links } = await db.query(
      'SELECT 1 FROM metropolitan_district WHERE metropolitan_organization_id = $1',
      [organizationId],
    );
    expect(links).toHaveLength(42);

    const { rows } = await db.query<{ name: string; source: string }>(
      `SELECT o.name, b.source FROM municipality_boundary b JOIN organization o ON o.id = b.organization_id
       WHERE ST_Covers(b.area, ST_SetSRID(ST_MakePoint(-77.0302, -12.1219), 4326))`,
    );
    expect(rows).toEqual([{ name: 'Municipalidad de Miraflores', source: limitsSource('150122') }]);
  });

  test('gives Santa Anita its own limits and leaves no district overlapping another', async () => {
    await seedDistricts();
    await seedDistricts();

    const { rows } = await db.query<{ name: string; source: string }>(
      `SELECT o.name, b.source FROM municipality_boundary b JOIN organization o ON o.id = b.organization_id
       WHERE ST_Covers(b.area, ST_SetSRID(ST_MakePoint(-76.9715, -12.0435), 4326))`,
    );
    expect(rows).toEqual([{ name: 'Municipalidad de Santa Anita', source: limitsSource('150137') }]);

    const { rows: overlaps } = await db.query<{ square_metres: number }>(
      `SELECT ST_Area(ST_Intersection(a.area, b.area)::geography) AS square_metres
       FROM municipality_boundary a JOIN municipality_boundary b ON a.organization_id < b.organization_id
       WHERE ST_Overlaps(a.area, b.area) AND ST_Area(ST_Intersection(a.area, b.area)::geography) > 1000`,
    );
    expect(overlaps).toEqual([]);
  });
});

describe('creating a user', () => {
  test('creates a supervisor who lands in the organization and can sign in', async () => {
    const email = `supervisor-${Date.now()}@test.com`;
    const row = await ensureUser(organizationId, { role: 'supervisor', name: 'Test Supervisor', email });

    expect(row.role).toBe('supervisor');

    const { rows: memberRows } = await db.query<{ role: string }>(
      'SELECT role FROM member WHERE "userId" = $1 AND "organizationId" = $2',
      [row.id, organizationId],
    );
    expect(memberRows[0]?.role).toBe('supervisor');

    const result = await auth.api.signInEmail({ body: { email, password: 'password123' } });
    expect(result.user.email).toBe(email);
  });

  test('creates a citizen without organization membership', async () => {
    const email = `citizen-${Date.now()}@test.com`;
    const row = await ensureUser(organizationId, { role: 'citizen', name: 'Test Citizen', email });

    expect(row.role).toBe('citizen');
    const { rows: memberRows } = await db.query('SELECT 1 FROM member WHERE "userId" = $1', [row.id]);
    expect(memberRows).toHaveLength(0);
  });

  test.each(['driver', 'citizen'] as const)('is idempotent: running twice reuses the same %s', async (role) => {
    const email = `idempotent-${role}-${Date.now()}@test.com`;
    const first = await ensureUser(organizationId, { role, name: 'Test User', email });
    const second = await ensureUser(organizationId, { role, name: 'Test User', email });

    expect(second.id).toBe(first.id);
    expect(second.role).toBe(role);
    const { rows } = await db.query('SELECT id FROM "user" WHERE email = $1', [email]);
    expect(rows).toHaveLength(1);
  });
});

describe('seeding the routes', () => {
  const route = seedRoutes[1] as (typeof seedRoutes)[number];

  const store = async (snap: Parameters<typeof ensureRoute>[4]) => {
    const supervisor = await ensureUser(organizationId, {
      role: 'supervisor',
      name: 'Route Supervisor',
      email: `routes-${Date.now()}@test.com`,
    });
    const client = await db.connect();
    try {
      return await ensureRoute(client, organizationId, supervisor.id, route, snap);
    } finally {
      client.release();
    }
  };

  const storedPath = async (routeId: string) => {
    const { rows } = await db.query<{ path: { coordinates: number[][] } }>(
      'SELECT ST_AsGeoJSON(path)::json AS path FROM route WHERE id = $1',
      [routeId],
    );
    return rows[0]?.path.coordinates;
  };

  test('has at least 20 routes with distinct names', () => {
    expect(seedRoutes.length).toBeGreaterThanOrEqual(20);
    expect(new Set(seedRoutes.map((r) => r.name)).size).toBe(seedRoutes.length);
  });

  test('stores the geometry that follows the streets', async () => {
    const corner: [number, number] = [-77.0001, -12.0001];
    const id = await store(async (points) => ({
      type: 'LineString',
      coordinates: [[points[0]?.lng ?? 0, points[0]?.lat ?? 0], corner],
    }));

    expect(await storedPath(id)).toContainEqual(corner);
    const { rows } = await db.query('SELECT count(*)::int AS n FROM route_waypoint WHERE route_id = $1', [id]);
    expect(rows[0].n).toBe(route.stops.length);
  });

  test('replaces the straight line of an existing route once a street path exists', async () => {
    const supervisor = await ensureUser(organizationId, {
      role: 'supervisor',
      name: 'Route Supervisor',
      email: `resnap-${Date.now()}@test.com`,
    });
    const corner: [number, number] = [-77.0002, -12.0002];
    const client = await db.connect();
    try {
      const other = seedRoutes[2] as (typeof seedRoutes)[number];
      const id = await ensureRoute(client, organizationId, supervisor.id, other, async () => null);
      const again = await ensureRoute(client, organizationId, supervisor.id, other, async () => ({
        type: 'LineString',
        coordinates: [[-77, -12], corner],
      }));

      expect(again).toBe(id);
      expect(await storedPath(id)).toContainEqual(corner);
    } finally {
      client.release();
    }
  });

  test('falls back to the straight line through the stops when no street path exists', async () => {
    const id = await store(async () => null);

    expect(await storedPath(id)).toEqual(route.stops.map(([lat, lng]) => [lng, lat]));
  });
});

describe('seeding the run history', () => {
  const setup = async () => {
    const supervisor = await ensureUser(organizationId, {
      role: 'supervisor',
      name: 'History Supervisor',
      email: `history-${Date.now()}@test.com`,
    });
    const driver = await ensureUser(organizationId, {
      role: 'driver',
      name: 'History Driver',
      email: `history-driver-${Date.now()}@test.com`,
    });
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO truck (id, name, license_plate, organization_id) VALUES (gen_random_uuid()::text, 'T', 'HIS-001', $1) RETURNING id`,
      [organizationId],
    );
    const client = await db.connect();
    for (const route of seedRoutes.slice(0, 8)) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- the routes share one client.
      await ensureRoute(client, organizationId, supervisor.id, route, async () => null);
    }
    return {
      client,
      supervisorId: supervisor.id,
      // oxlint-disable-next-line typescript/no-non-null-assertion -- the insert above returns one row.
      teams: [{ organizationId, driverIds: [driver.id], truckIds: [rows[0]!.id] }],
    };
  };

  const count = async (table: string) => {
    const { rows } = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM ${table} WHERE organization_id = $1`,
      [organizationId],
    );
    return rows[0]?.n;
  };

  test('gives each completed run a service report and stop visits', async () => {
    const input = await setup();
    try {
      const runs = await ensureRunHistory(input);

      expect(runs).toBeGreaterThan(0);
      expect(await count('assignment_service_report')).toBe(runs);
      expect(await count('assignment_stop_visit')).toBeGreaterThan(runs);
      const { rows } = await db.query('SELECT DISTINCT status FROM route_assignment WHERE organization_id = $1', [
        organizationId,
      ]);
      expect(rows).toEqual([{ status: 'completed' }]);
    } finally {
      input.client.release();
    }
  });

  test('replaces its runs on a second pass instead of adding more', async () => {
    const input = await setup();
    try {
      const first = await ensureRunHistory(input);
      const second = await ensureRunHistory(input);

      expect(second).toBe(first);
      expect(await count('route_assignment')).toBe(first);
      expect(await count('assignment_service_report')).toBe(first);
    } finally {
      input.client.release();
    }
  });
});

describe('seeding the district routes', () => {
  const seedDistricts = async () => {
    const supervisor = await ensureUser(organizationId, {
      role: 'supervisor',
      name: 'District Supervisor',
      email: `district-${Date.now()}@test.com`,
    });
    const driver = await ensureUser(organizationId, {
      role: 'driver',
      name: 'District Driver',
      email: `district-driver-${Date.now()}@test.com`,
    });
    const client = await db.connect();
    await ensureLimaDistricts(client, organizationId);
    const teams = await ensureDistrictRoutes(client, organizationId, supervisor.id, driver.id, async () => null);
    return { client, supervisor, driver, teams };
  };

  test('puts each route under its district with a truck and a driver who belong there', async () => {
    const { client, supervisor, driver, teams } = await seedDistricts();
    try {
      const runs = await ensureRunHistory({ client, supervisorId: supervisor.id, teams });

      expect(runs).toBeGreaterThan(0);
      const { rows } = await db.query<{ slug: string; routes: number; runs: number }>(
        `SELECT o.slug, count(DISTINCT r.id)::int AS routes, count(DISTINCT a.id)::int AS runs
           FROM organization o
           JOIN route r ON r.organization_id = o.id
           LEFT JOIN route_assignment a ON a.route_id = r.id
          WHERE o.id <> $1
          GROUP BY o.slug`,
        [organizationId],
      );
      expect(rows.length).toBe(new Set(Object.values(routeDistricts)).size);
      expect(rows.every((row) => row.routes > 0 && row.runs > 0)).toBe(true);
      const { rows: members } = await db.query(
        `SELECT 1 FROM member WHERE "userId" = $1 AND "organizationId" = ANY($2::text[])`,
        [driver.id, teams.map((team) => team.organizationId)],
      );
      expect(members.length).toBe(teams.length);
    } finally {
      client.release();
    }
  });

  test('keeps no copy of a district route in the seeded municipality after a rerun', async () => {
    const first = await seedDistricts();
    // An earlier seed kept every route in the seeded municipality.
    const oldCopy = seedRoutes.find((route) => route.name in routeDistricts);
    expect(oldCopy).toBeDefined();
    // oxlint-disable-next-line typescript/no-non-null-assertion -- asserted above.
    await ensureRoute(first.client, organizationId, first.supervisor.id, oldCopy!, async () => null);
    first.client.release();
    const second = await seedDistricts();
    try {
      const { rows } = await db.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM route WHERE organization_id = $1 AND name = ANY($2::text[])',
        [organizationId, Object.keys(routeDistricts)],
      );
      expect(rows[0]?.n).toBe(0);
      const { rows: all } = await db.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM route WHERE name = ANY($1::text[])',
        [Object.keys(routeDistricts)],
      );
      expect(all[0]?.n).toBe(Object.keys(routeDistricts).length);
    } finally {
      second.client.release();
    }
  });
});
