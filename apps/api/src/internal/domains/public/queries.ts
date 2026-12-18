import { tenantQuery } from '@/internal/shared/tenancy/tenant-query';

/** A fix older than this does not count as a truck on the street. */
const LIVE_FIX = `INTERVAL '10 minutes'`;

const SCHEDULES = `COALESCE(
  (SELECT json_agg(json_build_object('day_of_week', rs.day_of_week, 'start_time', to_char(rs.start_time, 'HH24:MI'))
     ORDER BY rs.day_of_week)
   FROM route_schedule rs WHERE rs.route_id = r.id),
  '[]'::json)`;

const PATH = `(SELECT json_agg(json_build_object('lat', ST_Y(dp.geom), 'lng', ST_X(dp.geom)) ORDER BY dp.path)
       FROM ST_DumpPoints(r.path) dp)`;

const STOPS = `COALESCE(
        (SELECT json_agg(json_build_object('sequence_order', rw.sequence_order, 'lat', rw.lat, 'lng', rw.lng,
            'street_name', rw.street_name) ORDER BY rw.sequence_order)
         FROM route_waypoint rw WHERE rw.route_id = r.id),
        '[]'::json)`;

export const PublicQueries = {
  findNetwork: tenantQuery(`
    SELECT r.id, r.name, r.estimated_duration_minutes, o.id AS municipality_id, o.name AS municipality_name,
      ${SCHEDULES} AS schedules, ${PATH} AS path, ${STOPS} AS stops
    FROM route r
    JOIN organization o ON o.id = r.organization_id
    WHERE r.status = 'active' AND {{scope:r}}
    ORDER BY o.name, r.name
  `),
  findActiveRoutes: tenantQuery(`
    SELECT r.id, r.name, r.estimated_duration_minutes, o.id AS municipality_id, o.name AS municipality_name,
      ${SCHEDULES} AS schedules
    FROM route r
    JOIN organization o ON o.id = r.organization_id
    WHERE r.status = 'active' AND {{scope:r}}
    ORDER BY o.name, r.name
  `),
  findActiveRoute: tenantQuery(`
    SELECT r.id, r.name, r.estimated_duration_minutes, o.id AS municipality_id, o.name AS municipality_name,
      ${SCHEDULES} AS schedules, ${PATH} AS path, ${STOPS} AS stops
    FROM route r
    JOIN organization o ON o.id = r.organization_id
    WHERE r.id = $1 AND r.status = 'active' AND {{scope:r}}
  `),
  findLivePositions: tenantQuery(`
    SELECT ra.route_id, t.id AS truck_id, t.name AS truck_name, tcl.lat, tcl.lng, tcl.heading, tcl.speed,
      tcl.recorded_at,
      ST_LineLocatePoint(r.path, ST_SetSRID(ST_MakePoint(tcl.lng, tcl.lat), 4326)) AS progress
    FROM truck_current_location tcl
    JOIN truck t ON t.id = tcl.truck_id
    JOIN route_assignment ra ON ra.id = tcl.route_assignment_id
    JOIN route r ON r.id = ra.route_id
    WHERE ra.status = 'active' AND tcl.recorded_at > NOW() - ${LIVE_FIX} AND {{scope:tcl}}
    ORDER BY ra.route_id, t.name
  `),
  // One row per active route whose path passes within $3 meters of the point, and one more per live
  // truck on it. Fractions are positions along the path from 0 at the start to 1 at the end.
  findRoutesPassingPoint: tenantQuery(`
    WITH here AS (SELECT ST_SetSRID(ST_MakePoint($2, $1), 4326) AS geom)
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
    WHERE r.status = 'active' AND ST_DWithin(r.path::geography, here.geom::geography, $3) AND {{scope:r}}
    ORDER BY distance_m, r.id
  `),
} as const;
