import { sql } from 'kysely';

import type { Tenant } from '@/internal/shared/tenancy/tenant';

export interface RouteSchedule {
  route_id: string;
  route_name: string;
  estimated_duration_minutes: number;
  /** Sunday is 0. */
  day_of_week: number;
  /** Lima local time, `HH:MM:SS`. */
  start_time: string;
}

export const TrafficQueries = {
  /**
   * How long completed runs of the last 90 days took against their route's estimate, grouped by the
   * Lima hour of the week they started in. A ratio is clamped to 0.5 to 4 so one forgotten
   * "finish" tap does not set an hour.
   */
  observedRatios: (t: Tenant) => sql<{ hour_of_week: number; runs: number; mean_ratio: number }>`
    SELECT hour_of_week, COUNT(*)::int AS runs, AVG(ratio)::float8 AS mean_ratio
    FROM (
      SELECT
        EXTRACT(DOW FROM ra.actual_start_time - interval '5 hours')::int * 24
          + EXTRACT(HOUR FROM ra.actual_start_time - interval '5 hours')::int AS hour_of_week,
        LEAST(4, GREATEST(0.5,
          EXTRACT(EPOCH FROM ra.actual_end_time - ra.actual_start_time) / 60.0 / r.estimated_duration_minutes
        )) AS ratio
      FROM route_assignment ra
      JOIN route r ON r.id = ra.route_id AND r.organization_id = ra.organization_id
      WHERE ${t.filter('ra')}
        AND ${t.filter('r')}
        AND ra.status = 'completed'
        AND ra.actual_start_time IS NOT NULL
        AND ra.actual_end_time > ra.actual_start_time
        AND r.estimated_duration_minutes > 0
        AND ra.actual_start_time > now() - interval '90 days'
    ) runs
    GROUP BY hour_of_week
  `,
  routeSchedules: (t: Tenant, routeId: string) => sql<RouteSchedule>`
    SELECT r.id AS route_id, r.name AS route_name, r.estimated_duration_minutes,
      s.day_of_week, s.start_time::text AS start_time
    FROM route r
    JOIN route_schedule s ON s.route_id = r.id AND s.organization_id = r.organization_id
    WHERE r.id = ${routeId} AND ${t.filter('r')} AND ${t.filter('s')}
    ORDER BY s.day_of_week
  `,
  routeExists: (t: Tenant, routeId: string) => sql<{ id: string }>`
    SELECT r.id FROM route r WHERE r.id = ${routeId} AND ${t.filter('r')}
  `,
};
