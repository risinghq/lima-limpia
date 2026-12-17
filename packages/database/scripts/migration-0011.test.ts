import { afterAll, beforeAll, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PGlite } from '@electric-sql/pglite';
import { postgis } from '@electric-sql/pglite-postgis';

const MIGRATIONS_DIR = join(import.meta.dir, '..', 'migrations');
const MIGRATION_UNDER_TEST = '0011_postgis_boundaries_paths.sql';

const migrationsBefore = readdirSync(MIGRATIONS_DIR)
  .filter((name) => name.endsWith('.sql') && name < MIGRATION_UNDER_TEST)
  .toSorted();

let db: PGlite;

function apply(fileName: string): Promise<unknown> {
  return db.exec(readFileSync(join(MIGRATIONS_DIR, fileName), 'utf8'));
}

beforeAll(async () => {
  db = await PGlite.create({ extensions: { postgis } });
  for (const fileName of migrationsBefore) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- each migration builds on the schema the previous one left.
    await apply(fileName);
  }
  await db.exec(`
    INSERT INTO organization (id, name, slug) VALUES ('org', 'Org', 'org');
    INSERT INTO "user" (id, name, email) VALUES ('user', 'User', 'user@migration.test');
    INSERT INTO route (id, name, start_lat, start_lng, estimated_duration_minutes, created_by, organization_id) VALUES
      ('with-waypoints', 'W', -12.00, -77.00, 60, 'user', 'org'),
      ('without-waypoints', 'N', -12.10, -77.10, 60, 'user', 'org');
    -- Inserted out of order: the line must follow sequence_order, not insertion order.
    INSERT INTO route_waypoint (id, route_id, organization_id, sequence_order, lat, lng, estimated_arrival_offset_minutes) VALUES
      ('w2', 'with-waypoints', 'org', 2, -12.02, -77.02, 10),
      ('w1', 'with-waypoints', 'org', 1, -12.01, -77.01, 5);
  `);
  await apply(MIGRATION_UNDER_TEST);
});

afterAll(() => db.close());

async function pathOf(routeId: string): Promise<string | undefined> {
  const { rows } = await db.query<{ wkt: string }>('SELECT ST_AsText(path) AS wkt FROM route WHERE id = $1', [routeId]);
  return rows[0]?.wkt;
}

test('an existing route gets a line from its start through its waypoints in order', async () => {
  expect(await pathOf('with-waypoints')).toBe('LINESTRING(-77 -12,-77.01 -12.01,-77.02 -12.02)');
});

test('an existing route without waypoints gets a line that stays at its start', async () => {
  expect(await pathOf('without-waypoints')).toBe('LINESTRING(-77.1 -12.1,-77.1 -12.1)');
});

test('a route cannot be stored without a line', async () => {
  const insert = db.query(
    `INSERT INTO route (id, name, start_lat, start_lng, estimated_duration_minutes, created_by, organization_id)
     VALUES ('no-path', 'X', 0, 0, 60, 'user', 'org')`,
  );
  await expect(insert).rejects.toThrow('path');
});
