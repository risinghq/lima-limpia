import { sql } from 'kysely';

import { points } from '@/internal/shared/database/points';
import type { Tenant } from '@/internal/shared/tenancy/tenant';

import { expectedProgress, minutesBehind } from '../delays/plan';
import type {
  PublicDistrict,
  PublicPosition,
  PublicRoute,
  PublicRouteDetail,
  RoutePassingPoint,
  SilentTruck,
} from './models';

/** A fix older than this does not count as a truck on the street. */
const LIVE_FIX = sql.raw(`INTERVAL '10 minutes'`);

const SCHEDULES = sql`COALESCE(
  (SELECT json_agg(json_build_object('day_of_week', rs.day_of_week, 'start_time', to_char(rs.start_time, 'HH24:MI'))
     ORDER BY rs.day_of_week)
   FROM route_schedule rs WHERE rs.route_id = r.id),
  '[]'::json)`;

const PATH = points('r.path');

/** The whole network is drawn at city scale, so points closer than about 2 m to a straight line add nothing. */
const OVERVIEW_PATH = points('ST_Simplify(r.path, 0.00002)');

const STOPS = sql`COALESCE(
        (SELECT json_agg(json_build_object('sequence_order', rw.sequence_order, 'lat', rw.lat, 'lng', rw.lng,
            'street_name', rw.street_name) ORDER BY rw.sequence_order)
         FROM route_waypoint rw WHERE rw.route_id = r.id),
        '[]'::json)`;

/** About 20 m at Lima's latitude: district limits are drawn at city scale. */
const DISTRICT_TOLERANCE = 0.0002;

export const PublicQueries = {
  findDistricts: (t: Tenant) => sql<PublicDistrict>`
    SELECT o.id AS municipality_id, o.name AS municipality_name,
      ST_AsGeoJSON(ST_Multi(ST_SimplifyPreserveTopology(mb.area, ${DISTRICT_TOLERANCE})), 5)::json AS area
    FROM municipality_boundary mb
    JOIN organization o ON o.id = mb.organization_id
    WHERE ${t.filter('mb')}
    ORDER BY o.name
  `,
  findNetwork: (t: Tenant) => sql<PublicRouteDetail>`
    SELECT r.id, r.name, r.estimated_duration_minutes, o.id AS municipality_id, o.name AS municipality_name,
      ${SCHEDULES} AS schedules, ${OVERVIEW_PATH} AS path, ${STOPS} AS stops
    FROM route r
    JOIN organization o ON o.id = r.organization_id
    WHERE r.status = 'active' AND ${t.filter('r')}
    ORDER BY o.name, r.name
  `,
  findActiveRoutes: (t: Tenant) => sql<PublicRoute>`
    SELECT r.id, r.name, r.estimated_duration_minutes, o.id AS municipality_id, o.name AS municipality_name,
      ${SCHEDULES} AS schedules
    FROM route r
    JOIN organization o ON o.id = r.organization_id
    WHERE r.status = 'active' AND ${t.filter('r')}
    ORDER BY o.name, r.name
  `,
  findActiveRoute: (t: Tenant, id: string) => sql<PublicRouteDetail>`
    SELECT r.id, r.name, r.estimated_duration_minutes, o.id AS municipality_id, o.name AS municipality_name,
      ${SCHEDULES} AS schedules, ${PATH} AS path, ${STOPS} AS stops
    FROM route r
    JOIN organization o ON o.id = r.organization_id
    WHERE r.id = ${id} AND r.status = 'active' AND ${t.filter('r')}
  `,
  findLivePositions: (t: Tenant) => sql<PublicPosition>`
    SELECT ra.route_id, t.id AS truck_id, t.name AS truck_name, tcl.lat, tcl.lng, tcl.heading, tcl.speed,
      tcl.recorded_at, progress.fraction AS progress,
      ST_Y(plan.geom) AS expected_lat, ST_X(plan.geom) AS expected_lng, ${minutesBehind} AS minutes_behind
    FROM truck_current_location tcl
    JOIN truck t ON t.id = tcl.truck_id
    JOIN route_assignment ra ON ra.id = tcl.route_assignment_id
    JOIN route r ON r.id = ra.route_id
    CROSS JOIN LATERAL (
      SELECT ST_LineLocatePoint(r.path, ST_SetSRID(ST_MakePoint(tcl.lng, tcl.lat), 4326)) AS fraction
    ) progress
    CROSS JOIN LATERAL (
      SELECT ST_LineInterpolatePoint(r.path, ${expectedProgress}) AS geom
    ) plan
    WHERE ra.status = 'active' AND tcl.recorded_at > NOW() - ${LIVE_FIX} AND ${t.filter('tcl')}
    ORDER BY ra.route_id, t.name
  `,
  // Active runs that began over ten minutes ago and have no live fix. A truck that stopped sending never
  // opens a delay, so the map would otherwise show nothing for it.
  findSilentTrucks: (t: Tenant) => sql<SilentTruck>`
    SELECT ra.route_id, tr.id AS truck_id, tr.name AS truck_name, tcl.recorded_at AS last_seen_at
    FROM route_assignment ra
    JOIN truck tr ON tr.id = ra.truck_id
    LEFT JOIN truck_current_location tcl ON tcl.truck_id = ra.truck_id AND tcl.route_assignment_id = ra.id
    WHERE ra.status = 'active' AND ${t.filter('ra')}
      AND ra.scheduled_start_time < LOCALTIMESTAMP - ${LIVE_FIX}
      AND (tcl.recorded_at IS NULL OR tcl.recorded_at <= NOW() - ${LIVE_FIX})
    ORDER BY ra.route_id, tr.name
  `,
  // One row per active route whose path passes within `radiusM` meters of the point, and one more per live
  // truck on it. Fractions are positions along the path from 0 at the start to 1 at the end.
  findRoutesPassingPoint: (t: Tenant, point: { lat: number; lng: number }, radiusM: number) => sql<RoutePassingPoint>`
    WITH here AS (SELECT ST_SetSRID(ST_MakePoint(${point.lng}::float8, ${point.lat}::float8), 4326) AS geom)
    SELECT r.id AS route_id, r.name AS route_name, o.name AS municipality_name, r.estimated_duration_minutes,
      ST_Distance(r.path::geography, here.geom::geography) AS distance_m,
      ST_LineLocatePoint(r.path, here.geom) AS point_fraction,
      ${SCHEDULES} AS schedules,
      live.truck_id, live.truck_name, live.truck_fraction
    FROM route r
    CROSS JOIN here
    JOIN organization o ON o.id = r.organization_id
    LEFT JOIN LATERAL (
      SELECT t.id AS truck_id, t.name AS truck_name,
        ST_LineLocatePoint(r.path, ST_SetSRID(ST_MakePoint(tcl.lng, tcl.lat), 4326)) AS truck_fraction
      FROM route_assignment ra
      JOIN truck_current_location tcl ON tcl.route_assignment_id = ra.id
      JOIN truck t ON t.id = tcl.truck_id
      WHERE ra.route_id = r.id AND ra.status = 'active' AND tcl.recorded_at > NOW() - ${LIVE_FIX}
    ) live ON TRUE
    WHERE r.status = 'active' AND ST_DWithin(r.path::geography, here.geom::geography, ${radiusM}::float8) AND ${t.filter('r')}
    ORDER BY distance_m, r.id
  `,
} as const;
