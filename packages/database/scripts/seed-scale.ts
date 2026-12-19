import { readFile } from 'node:fs/promises';
import process from 'node:process';

import { createId } from '@paralleldrive/cuid2';
import type { PoolClient } from 'pg';

import { mustEnv } from './env.ts';
import { readStreets } from './read-streets.ts';
import { ensureRunHistory, type HistoryTeam } from './seed-history.ts';
import { db, ensureRoute } from './seed.ts';
import { snapToStreets } from './street-path.ts';
import { type Street, sweepStreets } from './street-sweep.ts';

const RADIUS_M = 1500;
const TARGET_M = 10_000;
const SPACING_M = 200;
const MIN_ROUTE_M = 1500;
const MINUTES_PER_KM = 7.5;
const NEARBY_DEGREES = 0.035;
const MON_WED_FRI = [1, 3, 5];
const TUE_THU_SAT = [2, 4, 6];
const RESIDENTS = 150_000;
const REPORTS = 25_000;
const CHUNK = 5000;
const REPORT_TYPES = ['missed_pickup', 'illegal_dump', 'overflowing_bin', 'other'];
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

/** The scale seed writes about 100 MB of invented rows, so it only runs against a local database. */
export function assertDisposableDatabase(databaseUrl: string, allow: string | undefined): void {
  const { hostname } = new URL(databaseUrl);
  if (!LOOPBACK_HOSTS.has(hostname)) {
    throw new Error(`seed-scale only runs against a loopback database, not ${hostname}.`);
  }
  if (allow !== '1') {
    throw new Error('Set ALLOW_SCALE_SEED=1 to confirm the database is disposable.');
  }
}

interface District {
  id: string;
  name: string;
  streets: Street[];
}

const mid = (street: Street) => street.coordinates[Math.floor(street.coordinates.length / 2)] ?? [0, 0];

const edgeKeyOf = (a: readonly [number, number], b: readonly [number, number]) => {
  const ka = `${a[0].toFixed(6)},${a[1].toFixed(6)}`;
  const kb = `${b[0].toFixed(6)},${b[1].toFixed(6)}`;
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
};

async function groupByDistrict(client: PoolClient, streets: readonly Street[]): Promise<District[]> {
  const { rows: orgs } = await client.query<{ id: string; name: string }>(
    `SELECT o.id, o.name FROM organization o JOIN municipality_boundary b ON b.organization_id = o.id ORDER BY o.name`,
  );
  const districts = new Map(
    orgs.map((o) => [o.id, { id: o.id, name: o.name.replace('Municipalidad de ', ''), streets: [] as Street[] }]),
  );
  for (let from = 0; from < streets.length; from += 20_000) {
    const slice = streets.slice(from, from + 20_000);
    // oxlint-disable-next-line eslint/no-await-in-loop -- one query at a time keeps the memory of the database low.
    const { rows } = await client.query<{ i: number; organization_id: string }>(
      `SELECT t.i, b.organization_id
       FROM unnest($1::float8[], $2::float8[]) WITH ORDINALITY AS t(lng, lat, i)
       JOIN municipality_boundary b ON ST_Contains(b.area, ST_SetSRID(ST_MakePoint(t.lng, t.lat), 4326))`,
      [slice.map((s) => mid(s)[0]), slice.map((s) => mid(s)[1])],
    );
    for (const row of rows) {
      const street = slice[Number(row.i) - 1];
      if (street) districts.get(row.organization_id)?.streets.push(street);
    }
  }
  return [...districts.values()].filter((d) => d.streets.length > 0);
}

interface PlannedRoute {
  name: string;
  stops: [number, number, string][];
  collectedMeters: number;
}

/** Sweeps one district into routes that share no street segment. */
export function planDistrictRoutes(district: Pick<District, 'name' | 'streets'>): PlannedRoute[] {
  const taken = new Set<string>();
  const routes: PlannedRoute[] = [];
  for (const street of district.streets) {
    const [first, second] = street.coordinates;
    if (!first || !second || taken.has(edgeKeyOf(first, second))) continue;
    const near = district.streets.filter((other) => {
      const [lng, lat] = mid(other);
      return Math.abs(lng - first[0]) < NEARBY_DEGREES && Math.abs(lat - first[1]) < NEARBY_DEGREES;
    });
    const sweep = sweepStreets(
      near,
      { lat: first[1], lng: first[0] },
      {
        radiusM: RADIUS_M,
        targetMeters: TARGET_M,
        spacingM: SPACING_M,
        taken,
      },
    );
    if (sweep.collectedMeters < MIN_ROUTE_M || sweep.stops.length < 2) continue;
    routes.push({
      name: `Ruta ${district.name} ${routes.length + 1}`,
      stops: sweep.stops.map(([lat, lng, name]) => [lat, lng, name]),
      collectedMeters: sweep.collectedMeters,
    });
  }
  return routes;
}

async function insertDistrict(
  client: PoolClient,
  district: District,
  planned: readonly PlannedRoute[],
  supervisorId: string,
  index: number,
): Promise<HistoryTeam> {
  const snap = process.env.OSRM_URL ? snapToStreets : async () => null;
  const trucks = Math.max(1, Math.ceil(planned.length / 2));
  const truckIds = Array.from({ length: trucks }, () => createId());
  const driverIds = Array.from({ length: trucks }, () => createId());
  const now = new Date();
  await client.query(
    `INSERT INTO "user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
     SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::bool[], $5::text[], $6::timestamptz[], $7::timestamptz[])`,
    [
      driverIds,
      driverIds.map((_, n) => `Conductor ${district.name} ${n + 1}`),
      driverIds.map((id) => `${id}@scale.example.com`),
      driverIds.map(() => true),
      driverIds.map(() => 'user'),
      driverIds.map(() => now),
      driverIds.map(() => now),
    ],
  );
  await client.query(
    `INSERT INTO member (id, "userId", "organizationId", role, "createdAt")
     SELECT unnest($1::text[]), unnest($2::text[]), $3, 'driver', now()`,
    [driverIds.map(() => createId()), driverIds, district.id],
  );
  await client.query(
    `INSERT INTO truck (id, organization_id, name, license_plate)
     SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[])`,
    [
      truckIds,
      truckIds.map(() => district.id),
      truckIds.map((_, n) => `Recolector ${district.name} ${n + 1}`),
      truckIds.map((_, n) => `S${String(index + 1).padStart(2, '0')}-${String(n + 1).padStart(4, '0')}`),
    ],
  );
  for (const [n, route] of planned.entries()) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- the routes share one transaction client.
    await ensureRoute(
      client,
      district.id,
      supervisorId,
      {
        name: route.name,
        description: `Ruta de ${district.name} generada para la prueba de escala.`,
        stops: route.stops,
        days: n % 2 === 0 ? MON_WED_FRI : TUE_THU_SAT,
        startHour: 5 + (n % 4) * 2,
        durationMinutes: Math.max(30, Math.round((route.collectedMeters / 1000) * MINUTES_PER_KM)),
      },
      snap,
    );
  }
  return { organizationId: district.id, driverIds, truckIds };
}

const pointOn = (street: Street) => {
  const at = Math.floor(Math.random() * (street.coordinates.length - 1));
  const a = street.coordinates[at] ?? [0, 0];
  const b = street.coordinates[at + 1] ?? a;
  const t = Math.random();
  return { lng: a[0] + (b[0] - a[0]) * t, lat: a[1] + (b[1] - a[1]) * t };
};

/** Residents and reports sit on real streets, more of them where there are more street metres. */
async function insertCitizens(client: PoolClient, districts: readonly District[]): Promise<void> {
  const weighted = districts.flatMap((district) =>
    district.streets.map((street) => ({ district, street, weight: Math.max(1, street.coordinates.length - 1) })),
  );
  const cumulative: number[] = [];
  let total = 0;
  for (const item of weighted) {
    total += item.weight;
    cumulative.push(total);
  }
  const pick = () => {
    const target = Math.random() * total;
    let low = 0;
    let high = cumulative.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((cumulative[middle] ?? 0) < target) low = middle + 1;
      else high = middle;
    }
    return weighted[low];
  };

  const residents: { id: string; lat: number; lng: number; street: string }[] = [];
  const reports: { id: string; userId: string; org: string; lat: number; lng: number }[] = [];
  for (let n = 0; n < RESIDENTS; n += 1) {
    const item = pick();
    if (!item) continue;
    const point = pointOn(item.street);
    const id = createId();
    residents.push({ id, ...point, street: item.street.name });
    if (n < REPORTS) reports.push({ id: createId(), userId: id, org: item.district.id, ...point });
  }

  for (let from = 0; from < residents.length; from += CHUNK) {
    const chunk = residents.slice(from, from + CHUNK);
    // oxlint-disable-next-line eslint/no-await-in-loop -- bounded chunks keep each statement small.
    await client.query(
      `INSERT INTO "user" (id, name, email, "emailVerified") SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::bool[])`,
      [
        chunk.map((r) => r.id),
        chunk.map((_, i) => `Vecino ${from + i + 1}`),
        chunk.map((r) => `${r.id}@scale.example.com`),
        chunk.map(() => true),
      ],
    );
    // oxlint-disable-next-line eslint/no-await-in-loop -- bounded chunks keep each statement small.
    await client.query(
      `INSERT INTO citizen_profile (user_id, lat, lng, street_name) SELECT * FROM unnest($1::text[], $2::float8[], $3::float8[], $4::text[])`,
      [chunk.map((r) => r.id), chunk.map((r) => r.lat), chunk.map((r) => r.lng), chunk.map((r) => r.street)],
    );
  }

  for (let from = 0; from < reports.length; from += CHUNK) {
    const chunk = reports.slice(from, from + CHUNK);
    // oxlint-disable-next-line eslint/no-await-in-loop -- bounded chunks keep each statement small.
    await client.query(
      `INSERT INTO citizen_issue_report (id, user_id, organization_id, type, status, lat, lng, created_at, updated_at)
       SELECT t.id, t.user_id, t.org, t.type, t.status::issue_status, t.lat, t.lng, t.created,
         CASE WHEN t.status = 'resolved' THEN t.created + make_interval(secs => t.age * 86400 * 0.4) ELSE t.created END
       FROM (
         SELECT i AS id, u AS user_id, o AS org, ty AS type,
           (ARRAY['open','open','in_progress','resolved','resolved','resolved'])[1 + floor(random() * 6)::int] AS status,
           la AS lat, ln AS lng, a AS age,
           now() AT TIME ZONE 'utc' - make_interval(secs => a * 86400) AS created
         FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::float8[], $6::float8[], $7::float8[])
           AS x(i, u, o, ty, la, ln, a)
       ) t`,
      [
        chunk.map((r) => r.id),
        chunk.map((r) => r.userId),
        chunk.map((r) => r.org),
        chunk.map((_, i) => REPORT_TYPES[(from + i) % REPORT_TYPES.length]),
        chunk.map((r) => r.lat),
        chunk.map((r) => r.lng),
        chunk.map(() => Math.random() * 90),
      ],
    );
  }
}

async function main() {
  assertDisposableDatabase(mustEnv('DATABASE_URL'), process.env.ALLOW_SCALE_SEED);
  const [streetsFile] = process.argv.slice(2);
  if (!streetsFile) {
    console.error('Uso: ALLOW_SCALE_SEED=1 bun scripts/seed-scale.ts <calles.geojsonl>');
    process.exit(1);
  }
  const streets = readStreets(await readFile(streetsFile, 'utf8'));
  const client = await db.connect();
  try {
    const { rows } = await client.query<{ id: string }>(`SELECT id FROM "user" WHERE email = 'supervisor@example.com'`);
    const supervisorId = rows[0]?.id;
    if (!supervisorId) throw new Error('Run seed.ts first: the supervisor user is missing.');
    const districts = await groupByDistrict(client, streets);
    console.log(`${districts.length} districts hold ${streets.length} streets.`);

    const teams: HistoryTeam[] = [];
    let routeCount = 0;
    for (const [index, district] of districts.entries()) {
      const planned = planDistrictRoutes(district);
      routeCount += planned.length;
      // oxlint-disable-next-line eslint/no-await-in-loop -- each district is one transaction.
      await client.query('BEGIN');
      // oxlint-disable-next-line eslint/no-await-in-loop -- each district is one transaction.
      teams.push(await insertDistrict(client, district, planned, supervisorId, index));
      // oxlint-disable-next-line eslint/no-await-in-loop -- each district is one transaction.
      await client.query('COMMIT');
      console.log(`${district.name}: ${planned.length} routes`);
    }
    console.log(`${routeCount} routes, ${teams.reduce((n, t) => n + t.truckIds.length, 0)} trucks.`);

    await client.query('BEGIN');
    const runs = await ensureRunHistory({ client, supervisorId, teams });
    await client.query('COMMIT');
    console.log(`${runs} runs of history.`);

    await client.query('BEGIN');
    await insertCitizens(client, districts);
    await client.query('COMMIT');
    console.log(`${RESIDENTS} residents, ${REPORTS} reports.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await db.end();
  }
}

if (import.meta.main) {
  main();
}
