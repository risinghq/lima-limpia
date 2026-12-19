import { sql } from 'kysely';

import { points } from '@/internal/shared/database/points';
import type { Tenant } from '@/internal/shared/tenancy/tenant';

import type { CreateRouteRequest, Route, RouteWaypoint, RouteWithDetails } from './models';

// Every route column except path, whose raw geometry no client reads.
const ROUTE_COLUMNS =
  sql.raw(`r.id, r.organization_id, r.name, r.description, r.start_lat, r.start_lng, r.depot_lat, r.depot_lng,
  r.estimated_duration_minutes, r.status, r.created_by, r.approved_by, r.approved_at, r.created_at, r.updated_at`);

// The truck's path for staff maps. Points closer than about 2 m to a straight line add nothing.
const STAFF_PATH = points('ST_Simplify(r.path, 0.00002)');

// One point about every 300 m along the path, at least two. A point takes the street name of the
// nearest waypoint that has one, and arrives in proportion to how far along the path it is.
export const COLLECTION_POINT_SPACING_METERS = 300;

export const RouteQueries = {
  deleteCollectionPoints: (t: Tenant, routeId: string) => sql`
    DELETE FROM route_collection_point cp WHERE cp.route_id = ${routeId} AND ${t.filter('cp')}
  `,
  insertCollectionPoints: (t: Tenant, routeId: string) => sql`
    WITH r AS (
      SELECT r.id, r.path, r.estimated_duration_minutes AS duration,
        GREATEST(2, ceil(ST_Length(r.path::geography) / ${COLLECTION_POINT_SPACING_METERS})::int + 1) AS n
      FROM route r WHERE r.id = ${routeId} AND ${t.filter('r')}
    ),
    spot AS (
      SELECT r.id AS route_id, i AS seq, r.duration, (i - 1)::double precision / (r.n - 1) AS frac,
        ST_LineInterpolatePoint(r.path, (i - 1)::double precision / (r.n - 1)) AS geom
      FROM r, generate_series(1, r.n) AS i
    )
    INSERT INTO route_collection_point
      (id, route_id, organization_id, sequence_order, name, lat, lng, arrival_offset_minutes, window_minutes)
    SELECT gen_random_uuid(), s.route_id, ${t.organizationId()}, s.seq,
      COALESCE(
        (SELECT w.street_name FROM route_waypoint w
          WHERE w.route_id = s.route_id AND w.street_name IS NOT NULL AND ${t.filter('w')}
          ORDER BY ST_SetSRID(ST_MakePoint(w.lng, w.lat), 4326) <-> s.geom LIMIT 1),
        'Punto ' || s.seq
      ),
      ST_Y(s.geom), ST_X(s.geom), round(s.duration * s.frac)::int, 15
    FROM spot s
  `,
  findAllActiveWithDetails: (t: Tenant) => sql<RouteWithDetails>`
    SELECT
      ${ROUTE_COLUMNS},
      u.name as created_by_name,
      COUNT(rw.id) as waypoint_count,
      ${STAFF_PATH} as path
    FROM route r
    LEFT JOIN "user" u ON r.created_by = u.id
    LEFT JOIN route_waypoint rw ON r.id = rw.route_id
    WHERE r.status = 'active' AND ${t.filter('r')}
    GROUP BY r.id, u.name
    ORDER BY r.created_at DESC
  `,
  exists: (t: Tenant, id: string) =>
    sql<{ id: string }>`SELECT r.id FROM route r WHERE r.id = ${id} AND ${t.filter('r')}`,
  // `path` is the street-following path as GeoJSON. Without it the path joins the start point
  // to the waypoints by sequence order, which starts at 1, in straight lines.
  create: (t: Tenant, data: CreateRouteRequest, createdBy: string, path: string | null) => sql<Route>`
    WITH point AS (
      SELECT 0 AS ord, ${data.start_lat}::double precision AS lat, ${data.start_lng}::double precision AS lng
      UNION ALL
      SELECT w.seq, w.lat, w.lng
      FROM UNNEST(
        ${data.waypoints.map((w) => w.sequence_order)}::int[],
        ${data.waypoints.map((w) => w.lat)}::double precision[],
        ${data.waypoints.map((w) => w.lng)}::double precision[]
      ) AS w(seq, lat, lng)
    )
    INSERT INTO route AS r (id, organization_id, name, description, start_lat, start_lng, depot_lat, depot_lng, estimated_duration_minutes, created_by, path)
    SELECT gen_random_uuid(), ${t.organizationId()}, ${data.name}, ${data.description}, ${data.start_lat}, ${data.start_lng}, ${data.depot_lat ?? null}, ${data.depot_lng ?? null}, ${data.estimated_duration_minutes}, ${createdBy},
      COALESCE(
        ST_SetSRID(ST_GeomFromGeoJSON(${path}::text), 4326),
        ST_MakeLine(array_agg(ST_SetSRID(ST_MakePoint(point.lng, point.lat), 4326) ORDER BY point.ord))
      )
    FROM point
    RETURNING ${ROUTE_COLUMNS}
  `,
  findStart: (t: Tenant, id: string) => sql<{ start_lat: number; start_lng: number }>`
    SELECT r.start_lat, r.start_lng FROM route r WHERE r.id = ${id} AND ${t.filter('r')}
  `,
  // Replaces the depot and the path together, so the stored path always ends where the depot is.
  // Without a street path the path joins start, waypoints and depot in straight lines.
  setDepot: (t: Tenant, id: string, depot: { lat: number; lng: number } | null, path: string | null) => sql<Route>`
    WITH point AS (
      SELECT 0 AS ord, r.start_lng AS lng, r.start_lat AS lat FROM route r WHERE r.id = ${id} AND ${t.filter('r')}
      UNION ALL
      SELECT w.sequence_order, w.lng, w.lat FROM route_waypoint w WHERE w.route_id = ${id} AND ${t.filter('w')}
      UNION ALL
      SELECT 1000000, ${depot?.lng ?? null}::double precision, ${depot?.lat ?? null}::double precision WHERE ${depot !== null}
    )
    UPDATE route AS r
    SET depot_lat = ${depot?.lat ?? null}, depot_lng = ${depot?.lng ?? null}, updated_at = now(),
      path = COALESCE(
        ST_SetSRID(ST_GeomFromGeoJSON(${path}::text), 4326),
        (SELECT ST_MakeLine(array_agg(ST_SetSRID(ST_MakePoint(lng, lat), 4326) ORDER BY ord)) FROM point)
      )
    WHERE r.id = ${id} AND ${t.filter('r')}
    RETURNING ${ROUTE_COLUMNS}
  `,
  findWaypointsByRouteId: (t: Tenant, routeId: string) => sql<RouteWaypoint>`
    SELECT rw.* FROM route_waypoint rw
    WHERE rw.route_id = ${routeId} AND ${t.filter('rw')}
    ORDER BY rw.sequence_order ASC
  `,
  createWaypoints: (
    t: Tenant,
    routeId: string,
    waypoints: CreateRouteRequest['waypoints'],
    etaMinutesPerStep: number,
  ) => sql`
    INSERT INTO route_waypoint (id, organization_id, route_id, sequence_order, lat, lng, estimated_arrival_offset_minutes)
    SELECT gen_random_uuid(), ${t.organizationId()}, ${routeId}, seq, lat, lng, offset_minutes
    FROM UNNEST(
      ${waypoints.map((w) => w.sequence_order)}::int[],
      ${waypoints.map((w) => w.lat)}::double precision[],
      ${waypoints.map((w) => w.lng)}::double precision[],
      ${waypoints.map((w) => w.sequence_order * etaMinutesPerStep)}::int[]
    ) AS w(seq, lat, lng, offset_minutes)
  `,
  createSchedules: (t: Tenant, routeId: string, schedules: NonNullable<CreateRouteRequest['schedules']>) => sql`
    INSERT INTO route_schedule (route_id, organization_id, day_of_week, start_time)
    SELECT ${routeId}, ${t.organizationId()}, day_of_week, start_time
    FROM UNNEST(
      ${schedules.map((s) => s.day_of_week)}::int[],
      ${schedules.map((s) => s.start_time)}::time[]
    ) AS s(day_of_week, start_time)
  `,
} as const;
