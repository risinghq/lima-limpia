import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

import { intro, log, outro, spinner } from '@clack/prompts';
import { createId } from '@paralleldrive/cuid2';
import { Pool, type PoolClient } from 'pg';
import color from 'picocolors';

import { type AppRole, createAppAuth, ensureStaffUser } from '../src/auth/index.ts';
import { mustEnv, optionalEnv } from './env.js';
import { districtOf, ineiDistrictsFile, readDistrict } from './inei-districts.ts';
import { limaDistricts, slugOf } from './lima-districts.ts';
import { extraRoutes, type SeedRoute } from './seed-routes.ts';
import { snapToStreets, straightPath } from './street-path.ts';

const MILLISECONDS_PER_MINUTE = 60_000;
const DEFAULT_START_HOUR = 8;

interface AssignmentSeed {
  dbClient: PoolClient;
  organizationId: string;
  truckId: string;
  routeId: string;
  driverId: string;
  supervisorId: string;
  startHour: number;
  durationMinutes: number;
}

const DATABASE_URL = mustEnv('DATABASE_URL');
const AUTH_SECRET = mustEnv('BETTER_AUTH_SECRET');

export const db = new Pool({ connectionString: DATABASE_URL });

export const auth = createAppAuth({
  pool: db,
  secret: AUTH_SECRET,
  baseURL: optionalEnv('BETTER_AUTH_URL', 'http://localhost:4000'),
});

const seedUsers: Array<{ role: AppRole; name: string; email: string }> = [
  { role: 'supervisor', name: 'Juan Díaz', email: 'supervisor@example.com' },
  { role: 'driver', name: 'Luis Martínez', email: 'driver@example.com' },
  { role: 'citizen', name: 'María Pérez', email: 'citizen@example.com' },
];

const seedData = {
  trucks: [
    { name: 'Recolector Miraflores', licensePlate: 'MIR-001' },
    { name: 'Recolector San Isidro', licensePlate: 'SID-002' },
  ],
  route: {
    name: 'Ruta Centro Lima',
    description: 'Ruta de recolección para el Centro Histórico de Lima.',
    startLat: -12.046_374,
    startLng: -77.042_793,
    estimatedDurationMinutes: 180,
  },
  waypoints: [
    { lat: -12.046_374, lng: -77.042_793, streetName: 'Plaza de Armas', order: 1, offset: 0 },
    { lat: -12.047_196, lng: -77.030_983, streetName: 'Jr. de la Unión', order: 2, offset: 30 },
    { lat: -12.043_333, lng: -77.028_056, streetName: 'Mercado Central', order: 3, offset: 60 },
    { lat: -12.056_944, lng: -77.035_278, streetName: 'Av. Abancay', order: 4, offset: 90 },
    { lat: -12.068_611, lng: -77.036_111, streetName: 'Cercado de Lima', order: 5, offset: 120 },
  ],
  // Monday to Saturday, 0 being Sunday.
  scheduleDays: [1, 2, 3, 4, 5, 6],
  // Cercado de Lima, which holds every waypoint above.
  districtUbigeo: '150101',
};

/**
 * The seed fills the oldest municipality: every non-citizen seed user joins it and every seeded
 * truck, route and assignment belongs to it. A citizen never has one, same as a self-registered citizen.
 */
export async function getOrganizationId(): Promise<string> {
  const { rows } = await db.query('SELECT id FROM organization ORDER BY "createdAt", id LIMIT 1');
  const organizationId = rows[0]?.id;
  if (!organizationId) {
    throw new Error('No existe ninguna municipalidad. Ejecuta "setup:municipality" antes de sembrar datos.');
  }
  return organizationId;
}

export function ensureUser(organizationId: string, u: (typeof seedUsers)[number]) {
  return ensureStaffUser(
    auth,
    db,
    u.role === 'citizen'
      ? { name: u.name, email: u.email, password: 'password123', role: 'citizen' }
      : { name: u.name, email: u.email, password: 'password123', role: u.role, organizationId },
  );
}

async function ensureTruck(dbClient: PoolClient, organizationId: string, t: (typeof seedData.trucks)[number]) {
  const { rows } = await dbClient.query('SELECT id FROM truck WHERE organization_id=$1 AND license_plate=$2', [
    organizationId,
    t.licensePlate,
  ]);
  if (rows.length > 0) {
    return rows[0].id;
  }
  const id = createId();
  await dbClient.query('INSERT INTO truck (id,organization_id,name,license_plate) VALUES ($1,$2,$3,$4)', [
    id,
    organizationId,
    t.name,
    t.licensePlate,
  ]);
  return id;
}

const centroRoute: SeedRoute = {
  name: seedData.route.name,
  description: seedData.route.description,
  stops: seedData.waypoints.toSorted((a, b) => a.order - b.order).map((wp) => [wp.lat, wp.lng, wp.streetName]),
  days: seedData.scheduleDays,
  startHour: DEFAULT_START_HOUR,
  durationMinutes: seedData.route.estimatedDurationMinutes,
};

export const seedRoutes: readonly SeedRoute[] = [centroRoute, ...extraRoutes];

/** Stores the route with a path that follows the streets, or a straight line when OSRM is not reachable. */
export async function ensureRoute(
  dbClient: PoolClient,
  organizationId: string,
  supervisorId: string,
  route: SeedRoute,
  snap: typeof snapToStreets = snapToStreets,
) {
  const { rows } = await dbClient.query('SELECT id FROM route WHERE organization_id=$1 AND name=$2', [
    organizationId,
    route.name,
  ]);
  const [start] = route.stops;
  if (!start) {
    throw new Error(`La ruta ${route.name} no tiene paradas.`);
  }
  const points = route.stops.map(([lat, lng]) => ({ lat, lng }));
  const snapped = await snap(points);

  if (rows.length > 0) {
    // A route stored while OSRM was down keeps its straight line until a run reaches OSRM.
    if (snapped) {
      await dbClient.query('UPDATE route SET path = ST_SetSRID(ST_GeomFromGeoJSON($2::text),4326) WHERE id = $1', [
        rows[0].id,
        JSON.stringify(snapped),
      ]);
    }
    return rows[0].id;
  }

  const path = snapped ?? straightPath(points);

  const routeId = createId();
  await dbClient.query(
    'INSERT INTO route (id,organization_id,name,description,start_lat,start_lng,estimated_duration_minutes,created_by,path) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,ST_SetSRID(ST_GeomFromGeoJSON($9::text),4326))',
    [
      routeId,
      organizationId,
      route.name,
      route.description,
      start[0],
      start[1],
      route.durationMinutes,
      supervisorId,
      JSON.stringify(path),
    ],
  );

  await dbClient.query(
    `INSERT INTO route_schedule (route_id,organization_id,day_of_week,start_time)
     SELECT $1,$2,day,$3::time FROM UNNEST($4::int[]) AS day`,
    [routeId, organizationId, `${route.startHour}:00`, route.days],
  );

  const offsetStep = Math.round(route.durationMinutes / route.stops.length);
  await dbClient.query(
    `INSERT INTO route_waypoint (id,organization_id,route_id,sequence_order,lat,lng,estimated_arrival_offset_minutes,street_name)
     SELECT * FROM UNNEST($1::text[],$2::text[],$3::text[],$4::int[],$5::float8[],$6::float8[],$7::int[],$8::text[])`,
    [
      route.stops.map(() => createId()),
      route.stops.map(() => organizationId),
      route.stops.map(() => routeId),
      route.stops.map((_, index) => index + 1),
      route.stops.map(([lat]) => lat),
      route.stops.map(([, lng]) => lng),
      route.stops.map((_, index) => index * offsetStep),
      route.stops.map(([, , street]) => street),
    ],
  );

  return routeId;
}

/** A loaded district wins: the seed only fills one in when the municipality has none. */
export async function ensureBoundary(dbClient: PoolClient, organizationId: string) {
  const { features } = await readDistrict(seedData.districtUbigeo);
  await dbClient.query(
    `INSERT INTO municipality_boundary (organization_id, area, source)
     SELECT $1, ST_Multi(ST_Union(ST_SetSRID(ST_GeomFromGeoJSON(geometry), 4326))), $3
     FROM UNNEST($2::text[]) AS geometry
     ON CONFLICT (organization_id) DO NOTHING`,
    [
      organizationId,
      features.map((feature) => JSON.stringify(feature.geometry)),
      `${basename(ineiDistrictsFile)}#${seedData.districtUbigeo}`,
    ],
  );
}

/**
 * Creates the other district municipalities of Lima province, each with its INEI boundary, and
 * links them under the seeded municipality. A district that already exists by slug keeps its
 * boundary and its link.
 */
export async function ensureLimaDistricts(dbClient: PoolClient, metropolitanOrganizationId: string) {
  const document: unknown = JSON.parse(await readFile(ineiDistrictsFile, 'utf8'));
  const slugs = limaDistricts.map((district) => slugOf(district.name));

  await dbClient.query(
    `INSERT INTO organization (id, name, slug)
     SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[])
     ON CONFLICT (slug) DO NOTHING`,
    [limaDistricts.map(() => createId()), limaDistricts.map((district) => `Municipalidad de ${district.name}`), slugs],
  );

  // INEI's file carries Santa Anita (150137) with a null geometry, so that district gets no boundary.
  const features = limaDistricts.flatMap((district, index) =>
    districtOf(document, district.ubigeo).features.flatMap((feature) =>
      feature.geometry === null
        ? []
        : [
            {
              slug: slugs[index],
              source: `${basename(ineiDistrictsFile)}#${district.ubigeo}`,
              geometry: JSON.stringify(feature.geometry),
            },
          ],
    ),
  );
  await dbClient.query(
    `INSERT INTO municipality_boundary (organization_id, area, source)
     SELECT o.id, ST_Multi(ST_Union(ST_SetSRID(ST_GeomFromGeoJSON(f.geometry), 4326))), f.source
     FROM UNNEST($1::text[], $2::text[], $3::text[]) AS f(slug, source, geometry)
     JOIN organization o ON o.slug = f.slug
     WHERE o.id <> $4
     GROUP BY o.id, f.source
     ON CONFLICT (organization_id) DO NOTHING`,
    [
      features.map((feature) => feature.slug),
      features.map((feature) => feature.source),
      features.map((feature) => feature.geometry),
      metropolitanOrganizationId,
    ],
  );

  await dbClient.query(
    `INSERT INTO metropolitan_district (district_organization_id, metropolitan_organization_id)
     SELECT id, $2 FROM organization WHERE slug = ANY($1::text[]) AND id <> $2
     ON CONFLICT (district_organization_id) DO NOTHING`,
    [slugs, metropolitanOrganizationId],
  );
}

async function ensureAssignment({
  dbClient,
  organizationId,
  truckId,
  routeId,
  driverId,
  supervisorId,
  startHour,
  durationMinutes,
}: AssignmentSeed) {
  const [today] = new Date().toISOString().split('T');
  const { rows } = await dbClient.query(
    'SELECT id FROM route_assignment WHERE organization_id=$1 AND truck_id=$2 AND assigned_date=$3',
    [organizationId, truckId, today],
  );
  if (rows.length > 0) {
    return;
  }

  const start = new Date();
  start.setHours(startHour, 0, 0, 0);
  const end = new Date(start.getTime() + durationMinutes * MILLISECONDS_PER_MINUTE);

  await dbClient.query(
    'INSERT INTO route_assignment (id,organization_id,route_id,truck_id,driver_id,assigned_date,scheduled_start_time,scheduled_end_time,assigned_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
    [createId(), organizationId, routeId, truckId, driverId, today, start, end, supervisorId],
  );
}

async function createSeedUsers(organizationId: string) {
  const s = spinner();
  s.start('Creando usuarios...');
  const userList = await Promise.all(seedUsers.map((u) => ensureUser(organizationId, u)));
  const users = new Map(userList.map((u) => [u.email, u]));
  s.stop('Usuarios listos.');
  return users;
}

async function seedDatabase(
  client: PoolClient,
  organizationId: string,
  supervisor: { id: string },
  driver: { id: string },
) {
  const s = spinner();

  s.start('Creando camiones...');
  const truckIds: string[] = [];
  for (const t of seedData.trucks) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- ensureTruck runs on the shared transaction client, so these must not run concurrently.
    truckIds.push(await ensureTruck(client, organizationId, t));
  }
  s.stop('Camiones listos.');

  s.start('Creando rutas y waypoints...');
  const routeIds: string[] = [];
  for (const route of seedRoutes) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- ensureRoute runs on the shared transaction client, so these must not run concurrently.
    routeIds.push(await ensureRoute(client, organizationId, supervisor.id, route));
  }
  // oxlint-disable-next-line typescript/no-non-null-assertion -- seedRoutes starts with the fixed Centro route.
  const routeId = routeIds[0]!;
  s.stop(`${routeIds.length} rutas listas.`);

  s.start('Creando el distrito...');
  await ensureBoundary(client, organizationId);
  s.stop('Distrito listo.');

  s.start('Creando los distritos de Lima...');
  await ensureLimaDistricts(client, organizationId);
  s.stop('Distritos de Lima listos.');

  s.start('Creando asignaciones...');
  await ensureAssignment({
    dbClient: client,
    organizationId,
    // oxlint-disable-next-line typescript/no-non-null-assertion -- seedData.trucks is a fixed, non-empty literal.
    truckId: truckIds[0]!,
    routeId,
    driverId: driver.id,
    supervisorId: supervisor.id,
    startHour: DEFAULT_START_HOUR,
    durationMinutes: seedData.route.estimatedDurationMinutes,
  });
  s.stop('Asignaciones listas.');
}

async function main() {
  intro(color.inverse('Seeding sample data...'));

  const client = await db.connect();

  try {
    const organizationId = await getOrganizationId();
    const users = await createSeedUsers(organizationId);

    const supervisor = users.get('supervisor@example.com');
    const driver = users.get('driver@example.com');

    if (!(supervisor && driver)) {
      throw new Error('El usuario con rol de "supervisor" o "conductor" no pudo ser creado/encontrado.');
    }

    await client.query('BEGIN');
    await seedDatabase(client, organizationId, supervisor, driver);
    await client.query('COMMIT');

    outro(color.green('Datos de ejemplo añadidos correctamente.'));
  } catch (error: unknown) {
    await client.query('ROLLBACK');

    if (error instanceof Error) {
      log.error(error.message);
    } else {
      log.error(String(error));
    }

    process.exit(1);
  } finally {
    client.release();
    await db.end();
  }
}

if (import.meta.main) {
  main();
}
