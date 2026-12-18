import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

import { auth, db, ensureBoundary, ensureLimaDistricts, ensureUser, getOrganizationId } from './seed.ts';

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

  test('loads Cercado de Lima from the INEI limits', async () => {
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
    expect(rows).toEqual([{ source: 'distrital.geojson#150101' }]);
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
    expect(rows).toEqual([{ name: 'Municipalidad de Miraflores', source: 'distrital.geojson#150122' }]);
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
