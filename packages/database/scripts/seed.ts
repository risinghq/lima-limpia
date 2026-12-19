import { intro, log, outro, spinner } from '@clack/prompts';
import { createId } from '@paralleldrive/cuid2';
import { Pool, type PoolClient } from 'pg';
import color from 'picocolors';

import { type AppRole, createAppAuth, ensureStaffUser } from '../src/auth/index.ts';
import { collectionPointsAlong } from './collection-points.ts';
import { mustEnv, optionalEnv } from './env.js';
import { districtOf, limitsSource, readDistrict, readLimits } from './lima-district-limits.ts';
import { limaDistricts, slugOf } from './lima-districts.ts';
import { clearRunHistory, ensureRunHistory, type HistoryTeam } from './seed-history.ts';
import { extraRoutes, routeDistricts, type SeedRoute } from './seed-routes.ts';
import type { StreetPath } from './street-path.ts';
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
  { role: 'driver', name: 'Carlos Quispe', email: 'driver2@example.com' },
  { role: 'driver', name: 'Rosa Huamán', email: 'driver3@example.com' },
  { role: 'driver', name: 'Jorge Salazar', email: 'driver4@example.com' },
  { role: 'driver', name: 'Elena Rojas', email: 'driver5@example.com' },
  { role: 'citizen', name: 'María Pérez', email: 'citizen@example.com' },
];

const seedData = {
  trucks: [
    { name: 'Recolector Miraflores', licensePlate: 'MIR-001' },
    { name: 'Recolector San Isidro', licensePlate: 'SID-002' },
    { name: 'Recolector Barranco', licensePlate: 'BAR-003' },
    { name: 'Recolector Surco', licensePlate: 'SUR-004' },
    { name: 'Recolector Jesús María', licensePlate: 'JMA-005' },
    { name: 'Recolector Lince', licensePlate: 'LIN-006' },
    { name: 'Recolector Magdalena', licensePlate: 'MAG-007' },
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
  // A point south of the last stop, where the truck ends the route.
  depot: [-12.0795, -77.0362],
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
  const points = [
    ...route.stops.map(([lat, lng]) => ({ lat, lng })),
    ...(route.depot ? [{ lat: route.depot[0], lng: route.depot[1] }] : []),
  ];
  const snapped = await snap(points);

  if (rows.length > 0) {
    // A route stored while OSRM was down keeps its straight line until a run reaches OSRM.
    if (snapped) {
      await dbClient.query('UPDATE route SET path = ST_SetSRID(ST_GeomFromGeoJSON($2::text),4326) WHERE id = $1', [
        rows[0].id,
        JSON.stringify(snapped),
      ]);
      await replaceCollectionPoints(dbClient, organizationId, rows[0].id, route, snapped);
    }
    return rows[0].id;
  }

  const path = snapped ?? straightPath(points);

  const routeId = createId();
  await dbClient.query(
    'INSERT INTO route (id,organization_id,name,description,start_lat,start_lng,estimated_duration_minutes,created_by,path,depot_lat,depot_lng) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,ST_SetSRID(ST_GeomFromGeoJSON($9::text),4326),$10,$11)',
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
      route.depot?.[0] ?? null,
      route.depot?.[1] ?? null,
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

  await replaceCollectionPoints(dbClient, organizationId, routeId, route, path);

  return routeId;
}

/** Residents put trash out at these points. The path between them is only the truck's way. */
async function replaceCollectionPoints(
  dbClient: PoolClient,
  organizationId: string,
  routeId: string,
  route: SeedRoute,
  path: StreetPath,
) {
  const points = collectionPointsAlong(path, route.stops, route.durationMinutes);
  await dbClient.query('DELETE FROM route_collection_point WHERE route_id=$1', [routeId]);
  await dbClient.query(
    `INSERT INTO route_collection_point (id,organization_id,route_id,sequence_order,name,lat,lng,arrival_offset_minutes)
     SELECT * FROM UNNEST($1::text[],$2::text[],$3::text[],$4::int[],$5::text[],$6::float8[],$7::float8[],$8::int[])`,
    [
      points.map(() => createId()),
      points.map(() => organizationId),
      points.map(() => routeId),
      points.map((_, index) => index + 1),
      points.map((p) => p.name),
      points.map((p) => p.lat),
      points.map((p) => p.lng),
      points.map((p) => p.arrivalOffsetMinutes),
    ],
  );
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
      limitsSource(seedData.districtUbigeo),
    ],
  );
}

/**
 * Creates the other district municipalities of Lima province, each with its boundary, and
 * links them under the seeded municipality. A district that already exists by slug keeps its
 * boundary and its link.
 */
export async function ensureLimaDistricts(dbClient: PoolClient, metropolitanOrganizationId: string) {
  const document = await readLimits();
  const slugs = limaDistricts.map((district) => slugOf(district.name));

  await dbClient.query(
    `INSERT INTO organization (id, name, slug)
     SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[])
     ON CONFLICT (slug) DO NOTHING`,
    [limaDistricts.map(() => createId()), limaDistricts.map((district) => `Municipalidad de ${district.name}`), slugs],
  );

  const features = limaDistricts.flatMap((district, index) => {
    return districtOf(document, district.ubigeo).features.map((feature) => ({
      slug: slugs[index],
      source: limitsSource(district.ubigeo),
      geometry: JSON.stringify(feature.geometry),
    }));
  });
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

/**
 * Puts each route of `routeDistricts` under its own district municipality, which needs a truck
 * and a driver who is a member there: an assignment's keys reach both through the organization.
 * The copy a earlier seed left in the seeded municipality is removed, with the runs that use it.
 * Returns the team of each district that now has routes.
 */
export async function ensureDistrictRoutes(
  dbClient: PoolClient,
  metropolitanOrganizationId: string,
  supervisorId: string,
  driverId: string,
  snap: typeof snapToStreets = snapToStreets,
): Promise<HistoryTeam[]> {
  await clearRunHistory(dbClient);
  await dbClient.query('DELETE FROM route WHERE organization_id = $1 AND name = ANY($2::text[])', [
    metropolitanOrganizationId,
    Object.keys(routeDistricts),
  ]);

  const { rows: organizations } = await dbClient.query<{ id: string; slug: string; name: string }>(
    'SELECT id, slug, name FROM organization WHERE slug = ANY($1::text[])',
    [Object.values(routeDistricts)],
  );
  const bySlug = new Map(organizations.map((organization) => [organization.slug, organization]));

  const teams = new Map<string, HistoryTeam>();
  for (const [index, route] of seedRoutes.filter((r) => r.name in routeDistricts).entries()) {
    const organization = bySlug.get(routeDistricts[route.name] ?? '');
    if (!organization) {
      throw new Error(`No existe la municipalidad de la ruta ${route.name}.`);
    }
    /* oxlint-disable eslint/no-await-in-loop -- the queries share one transaction client. */
    await dbClient.query(
      `INSERT INTO member (id, "userId", "organizationId", role) VALUES ($1, $2, $3, 'driver')
       ON CONFLICT ("userId", "organizationId") DO NOTHING`,
      [createId(), driverId, organization.id],
    );
    const truckId = await ensureTruck(dbClient, organization.id, {
      name: `Recolector ${organization.name.replace('Municipalidad de ', '')}`,
      licensePlate: `DIS-${String(index + 1).padStart(3, '0')}`,
    });
    await ensureRoute(dbClient, organization.id, supervisorId, route, snap);
    /* oxlint-enable eslint/no-await-in-loop */
    teams.set(organization.id, { organizationId: organization.id, driverIds: [driverId], truckIds: [truckId] });
  }
  return [...teams.values()];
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
  extraDrivers: Array<{ id: string }>,
  districtDriver: { id: string },
) {
  const s = spinner();

  s.start('Creando camiones...');
  const truckIds: string[] = [];
  for (const t of seedData.trucks) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- ensureTruck runs on the shared transaction client, so these must not run concurrently.
    truckIds.push(await ensureTruck(client, organizationId, t));
  }
  s.stop('Camiones listos.');

  s.start('Creando los distritos de Lima...');
  await ensureLimaDistricts(client, organizationId);
  s.stop('Distritos de Lima listos.');

  s.start('Creando rutas y waypoints...');
  const districtTeams = await ensureDistrictRoutes(client, organizationId, supervisor.id, districtDriver.id);
  const routeIds: string[] = [];
  for (const route of seedRoutes.filter((r) => !(r.name in routeDistricts))) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- ensureRoute runs on the shared transaction client, so these must not run concurrently.
    routeIds.push(await ensureRoute(client, organizationId, supervisor.id, route));
  }
  // oxlint-disable-next-line typescript/no-non-null-assertion -- seedRoutes starts with the fixed Centro route, which has no district.
  const routeId = routeIds[0]!;
  s.stop(`${seedRoutes.length} rutas listas.`);

  s.start('Creando el distrito...');
  await ensureBoundary(client, organizationId);
  s.stop('Distrito listo.');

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

  s.start('Creando el historial de recorridos...');
  const runs = await ensureRunHistory({
    client,
    supervisorId: supervisor.id,
    teams: [{ organizationId, driverIds: [driver.id, ...extraDrivers.map((d) => d.id)], truckIds }, ...districtTeams],
  });
  s.stop(`${runs} recorridos completados.`);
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

    const extraDrivers = ['driver2', 'driver3', 'driver4'].flatMap((name) => {
      const user = users.get(`${name}@example.com`);
      return user ? [user] : [];
    });

    const districtDriver = users.get('driver5@example.com');
    if (!districtDriver) {
      throw new Error('El conductor de los distritos no pudo ser creado/encontrado.');
    }

    await client.query('BEGIN');
    await seedDatabase(client, organizationId, supervisor, driver, extraDrivers, districtDriver);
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
