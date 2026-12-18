import { tenantQuery } from '@/internal/shared/tenancy/tenant-query';

// Every route column except path, whose raw geometry no client reads.
const ROUTE_COLUMNS = `r.id, r.organization_id, r.name, r.description, r.start_lat, r.start_lng,
  r.estimated_duration_minutes, r.status, r.created_by, r.approved_by, r.approved_at, r.created_at, r.updated_at`;

export const RouteQueries = {
  findAllActiveWithDetails: tenantQuery(`
    SELECT
      ${ROUTE_COLUMNS},
      u.name as created_by_name,
      COUNT(rw.id) as waypoint_count
    FROM route r
    LEFT JOIN "user" u ON r.created_by = u.id
    LEFT JOIN route_waypoint rw ON r.id = rw.route_id
    WHERE r.status = 'active' AND {{scope:r}}
    GROUP BY r.id, u.name
    ORDER BY r.created_at DESC
  `),
  exists: tenantQuery('SELECT r.id FROM route r WHERE r.id = $1 AND {{scope:r}}'),
  // $10 is the street-following path as GeoJSON. Without it the path joins the start point
  // to the waypoints by sequence order, which starts at 1, in straight lines.
  create: tenantQuery(`
    WITH point AS (
      SELECT 0 AS ord, $3::double precision AS lat, $4::double precision AS lng
      UNION ALL
      SELECT w.seq, w.lat, w.lng
      FROM UNNEST($7::int[], $8::double precision[], $9::double precision[]) AS w(seq, lat, lng)
    )
    INSERT INTO route AS r (id, organization_id, name, description, start_lat, start_lng, estimated_duration_minutes, created_by, path)
    SELECT gen_random_uuid(), {{organization_id}}, $1, $2, $3, $4, $5, $6,
      COALESCE(
        ST_SetSRID(ST_GeomFromGeoJSON($10::text), 4326),
        ST_MakeLine(array_agg(ST_SetSRID(ST_MakePoint(point.lng, point.lat), 4326) ORDER BY point.ord))
      )
    FROM point
    RETURNING ${ROUTE_COLUMNS}
  `),
  findWaypointsByRouteId: tenantQuery(`
    SELECT rw.* FROM route_waypoint rw
    WHERE rw.route_id = $1 AND {{scope:rw}}
    ORDER BY rw.sequence_order ASC
  `),
  createWaypoints: tenantQuery(`
    INSERT INTO route_waypoint (id, organization_id, route_id, sequence_order, lat, lng, estimated_arrival_offset_minutes)
    SELECT gen_random_uuid(), {{organization_id}}, $1, seq, lat, lng, offset_minutes
    FROM UNNEST($2::int[], $3::double precision[], $4::double precision[], $5::int[])
      AS w(seq, lat, lng, offset_minutes)
  `),
  createSchedules: tenantQuery(`
    INSERT INTO route_schedule (route_id, organization_id, day_of_week, start_time)
    SELECT $1, {{organization_id}}, day_of_week, start_time
    FROM UNNEST($2::int[], $3::time[]) AS s(day_of_week, start_time)
  `),
} as const;
