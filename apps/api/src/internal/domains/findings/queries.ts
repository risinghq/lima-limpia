import { sql } from 'kysely';

import type { Tenant } from '@/internal/shared/tenancy/tenant';

/**
 * The completed run `assignmentId`, its track as timed segments, and both in metres. Distances are
 * measured in the run's UTM zone, picked from the route's centroid.
 *
 * Two consecutive fixes join into a segment when they are at most 60 s and 300 m apart; beyond
 * that the truck may have left the street between them, so each fix counts only where it was.
 */
const runTrack = (t: Tenant, assignmentId: string) => sql`
  WITH run AS (
    SELECT a.id, a.route_id, a.scheduled_start_time, r.path,
      32600 + (CASE WHEN ST_Y(ST_Centroid(r.path)) < 0 THEN 100 ELSE 0 END)
        + floor((ST_X(ST_Centroid(r.path)) + 180) / 6)::int + 1 AS srid
    FROM route_assignment a
    JOIN route r ON r.id = a.route_id AND r.organization_id = a.organization_id
    WHERE a.id = ${assignmentId} AND a.status = 'completed' AND ${t.filter('a')}
  ),
  fixes AS (
    SELECT h.recorded_at, ST_Transform(ST_SetSRID(ST_MakePoint(h.lng, h.lat), 4326), run.srid) AS point
    FROM truck_location_history h
    JOIN run ON h.route_assignment_id = run.id
    WHERE ${t.filter('h')}
  ),
  paired AS (
    SELECT recorded_at AS t1, point AS p1, LEAD(recorded_at) OVER w AS t2, LEAD(point) OVER w AS p2
    FROM fixes
    WINDOW w AS (ORDER BY recorded_at)
  ),
  joined AS (
    SELECT *, p2 IS NOT NULL AND t2 - t1 <= interval '60 seconds' AND ST_Distance(p1, p2) <= 300 AS joins
    FROM paired
  ),
  segments AS (
    SELECT t1,
      CASE WHEN joins THEN t2 ELSE t1 END AS t2,
      ST_MakeLine(p1, CASE WHEN joins THEN p2 ELSE p1 END) AS line
    FROM joined
  )
`;

export const FindingsQueries = {
  /**
   * The route is cut into 10 m pieces, and a piece is served when a segment passed within 30 m.
   * Consecutive unserved pieces form one missed stretch. A stretch shorter than 25 m is GPS noise
   * at a corner, not a skipped street, so it counts neither in the path nor against coverage.
   *
   * Sampling pieces avoids polygon overlay (buffer union and difference), which is costly on a
   * long track and never returns under the PGlite build the tests run on.
   */
  upsertServiceReport: (t: Tenant, assignmentId: string) => sql`${runTrack(t, assignmentId)},
  route_m AS (
    SELECT ST_Transform(path, srid) AS geom, ST_Length(ST_Transform(path, srid)) AS length FROM run
  ),
  pieces AS (
    SELECT k, k::float8 / c.count AS f1, (k + 1)::float8 / c.count AS f2,
      ST_LineSubstring(route_m.geom, k::float8 / c.count, (k + 1)::float8 / c.count) AS piece
    FROM route_m
    CROSS JOIN LATERAL (SELECT GREATEST(1, CEIL(route_m.length / 10))::int AS count) c
    CROSS JOIN LATERAL generate_series(0, c.count - 1) k
  ),
  marked AS (
    SELECT k, f1, f2, EXISTS (SELECT 1 FROM segments s WHERE ST_DWithin(s.line, piece, 30)) AS served
    FROM pieces
  ),
  stretches AS (
    SELECT MIN(f1) AS f1, MAX(f2) AS f2
    FROM (SELECT f1, f2, k - ROW_NUMBER() OVER (ORDER BY k) AS stretch FROM marked WHERE NOT served) unserved
    GROUP BY stretch
  ),
  missed AS (
    SELECT ST_Collect(ST_LineSubstring(route_m.geom, f1, f2)) AS geom,
      COALESCE(SUM((f2 - f1) * route_m.length), 0) AS length
    FROM stretches, route_m
    WHERE (f2 - f1) * route_m.length >= 25
  )
  INSERT INTO assignment_service_report (route_assignment_id, organization_id, coverage, missed_path, computed_at)
  SELECT run.id, ${t.organizationId()},
    CASE WHEN route_m.length = 0 THEN 0
      ELSE GREATEST(0, LEAST(1, 1 - missed.length / route_m.length)) END,
    ST_Multi(ST_Transform(missed.geom, 4326)),
    NOW()
  FROM run, route_m, missed
  ON CONFLICT (route_assignment_id) DO UPDATE SET
    coverage = EXCLUDED.coverage,
    missed_path = EXCLUDED.missed_path,
    computed_at = EXCLUDED.computed_at
  `,
  /** A stop is reached when a segment first passes within 30 m; the time is interpolated along it. */
  upsertStopVisits: (t: Tenant, assignmentId: string) => sql`${runTrack(t, assignmentId)}
  INSERT INTO assignment_stop_visit (route_assignment_id, organization_id, sequence_order, lat, lng, street_name, planned_at, arrived_at)
  SELECT run.id, ${t.organizationId()}, w.sequence_order, w.lat, w.lng, w.street_name,
    run.scheduled_start_time + make_interval(mins => w.estimated_arrival_offset_minutes),
    arrival.arrived_at
  FROM run
  JOIN route_waypoint w ON w.route_id = run.route_id AND ${t.filter('w')}
  CROSS JOIN LATERAL (SELECT ST_Transform(ST_SetSRID(ST_MakePoint(w.lng, w.lat), 4326), run.srid) AS point) stop
  LEFT JOIN LATERAL (
    SELECT s.t1 + (s.t2 - s.t1) * ST_LineLocatePoint(s.line, stop.point) AS arrived_at
    FROM segments s
    WHERE ST_DWithin(s.line, stop.point, 30)
    ORDER BY s.t1
    LIMIT 1
  ) arrival ON TRUE
  ON CONFLICT (route_assignment_id, sequence_order) DO UPDATE SET
    lat = EXCLUDED.lat,
    lng = EXCLUDED.lng,
    street_name = EXCLUDED.street_name,
    planned_at = EXCLUDED.planned_at,
    arrived_at = EXCLUDED.arrived_at
  `,
} as const;
