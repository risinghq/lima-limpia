import { sql } from 'kysely';

import type { Tenant } from '@/internal/shared/tenancy/tenant';

export const AlertQueries = {
  // The truck's remaining time to a home is the stretch of the route between them, scaled by the
  // route's estimated duration, as the public arrivals endpoint computes it. The insert claims each
  // citizen once per run, so two location batches racing for the same citizen send one alert.
  claimDueAlerts: (t: Tenant, assignmentId: string, maxDistanceMeters: number, minutes: number) => sql<{
    token: string;
  }>`
    WITH run AS (
      SELECT ra.id, r.path, r.estimated_duration_minutes AS minutes,
        ST_LineLocatePoint(r.path, ST_SetSRID(ST_MakePoint(tcl.lng, tcl.lat), 4326)) AS truck_fraction
      FROM route_assignment ra
      JOIN route r ON r.id = ra.route_id
      JOIN truck_current_location tcl ON tcl.route_assignment_id = ra.id
      WHERE ra.id = ${assignmentId} AND ra.status = 'active' AND ${t.filter('ra')}
    ),
    due AS (
      SELECT cp.user_id
      FROM run
      JOIN citizen_profile cp ON cp.lat IS NOT NULL AND cp.lng IS NOT NULL AND cp.notifications_enabled
      CROSS JOIN LATERAL (SELECT ST_SetSRID(ST_MakePoint(cp.lng, cp.lat), 4326) AS geom) home
      WHERE ST_DWithin(run.path::geography, home.geom::geography, ${maxDistanceMeters}::float8)
        AND (ST_LineLocatePoint(run.path, home.geom) - run.truck_fraction) * run.minutes BETWEEN 0 AND ${minutes}::float8
        AND EXISTS (SELECT 1 FROM push_notification_token t WHERE t.user_id = cp.user_id)
    ),
    claimed AS (
      INSERT INTO arrival_alert (route_assignment_id, user_id)
      SELECT ${assignmentId}, user_id FROM due
      ON CONFLICT DO NOTHING
      RETURNING user_id
    )
    SELECT t.token FROM claimed JOIN push_notification_token t ON t.user_id = claimed.user_id
  `,
};
