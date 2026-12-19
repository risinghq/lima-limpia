import { sql } from 'kysely';

import type { Tenant } from '@/internal/shared/tenancy/tenant';

import { minutesBehind } from './plan';

export const DelayQueries = {
  // The truck's lag on an active run, with its last fix, and whether a delay is open on it.
  findRun: (t: Tenant, assignmentId: string) => sql<{
    behind: number;
    delay_open: boolean;
  }>`
    SELECT ${minutesBehind} AS behind,
      EXISTS (SELECT 1 FROM route_delay d WHERE d.route_assignment_id = ra.id AND d.resolved_at IS NULL) AS delay_open
    FROM route_assignment ra
    JOIN route r ON r.id = ra.route_id
    JOIN truck_current_location tcl ON tcl.route_assignment_id = ra.id
    CROSS JOIN LATERAL (
      SELECT ST_LineLocatePoint(r.path, ST_SetSRID(ST_MakePoint(tcl.lng, tcl.lat), 4326)) AS fraction
    ) progress
    WHERE ra.id = ${assignmentId} AND ra.status = 'active' AND ${t.filter('ra')}
  `,
  // Opens the run's delay, or reopens a resolved one.
  openDelay: (t: Tenant, assignmentId: string, behind: number) => sql<{ route_assignment_id: string }>`
    INSERT INTO route_delay (route_assignment_id, peak_minutes_behind)
    SELECT ra.id, ${behind}::float8 FROM route_assignment ra WHERE ra.id = ${assignmentId} AND ${t.filter('ra')}
    ON CONFLICT (route_assignment_id) DO UPDATE
      SET resolved_at = NULL, opened_at = NOW(), peak_minutes_behind = EXCLUDED.peak_minutes_behind
      WHERE route_delay.resolved_at IS NOT NULL
    RETURNING route_assignment_id
  `,
  raisePeak: (t: Tenant, assignmentId: string, behind: number) => sql`
    UPDATE route_delay d SET peak_minutes_behind = GREATEST(d.peak_minutes_behind, ${behind}::float8)
    FROM route_assignment ra
    WHERE d.route_assignment_id = ra.id AND ra.id = ${assignmentId} AND d.resolved_at IS NULL AND ${t.filter('ra')}
  `,
  closeDelay: (t: Tenant, assignmentId: string) => sql`
    UPDATE route_delay d SET resolved_at = NOW()
    FROM route_assignment ra
    WHERE d.route_assignment_id = ra.id AND ra.id = ${assignmentId} AND d.resolved_at IS NULL AND ${t.filter('ra')}
  `,
};
