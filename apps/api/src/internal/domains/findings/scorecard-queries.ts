import { sql } from 'kysely';

import { points } from '@/internal/shared/database/points';
import type { Tenant } from '@/internal/shared/tenancy/tenant';

import type { DayWindow, Hotspot, RouteRuns, RouteScore } from './models';

/**
 * Lima has no daylight saving and `created_at` is stored in UTC, so a Lima day starts at 05:00 UTC.
 * `window` holds the first and last Lima day.
 */
const limaWindow = (window: DayWindow) =>
  sql`c.created_at >= ${window.from}::date + INTERVAL '5 hours' AND c.created_at < ${window.to}::date + INTERVAL '29 hours'`;

export const ScorecardQueries = {
  /**
   * Each non-draft route with runs planned or completed in the window, worst first. A run is
   * planned on each day its weekly schedule names, from the day the route was created, and on each
   * day it has an assignment that was not cancelled. A completed run counts as served when its
   * coverage reaches `servedCoverage`.
   */
  findRouteScores: (t: Tenant, window: DayWindow, servedCoverage: number) => sql<RouteScore>`
    WITH days AS (
      SELECT d::date AS day FROM generate_series(${window.from}::date, ${window.to}::date, INTERVAL '1 day') d
    ),
    planned AS (
      SELECT s.route_id, days.day
      FROM route_schedule s
      JOIN route sr ON sr.id = s.route_id AND sr.organization_id = s.organization_id
      JOIN days ON EXTRACT(DOW FROM days.day) = s.day_of_week AND days.day >= sr.created_at::date
      WHERE ${t.filter('s')}
      UNION
      SELECT a.route_id, a.assigned_date
      FROM route_assignment a
      WHERE ${t.filter('a')} AND a.status <> 'cancelled' AND a.assigned_date BETWEEN ${window.from}::date AND ${window.to}::date
    ),
    runs AS (
      SELECT a.route_id, a.id, report.coverage
      FROM route_assignment a
      JOIN assignment_service_report report
        ON report.route_assignment_id = a.id AND report.organization_id = a.organization_id
      WHERE ${t.filter('a')} AND a.status = 'completed' AND a.assigned_date BETWEEN ${window.from}::date AND ${window.to}::date
    ),
    run_stats AS (
      SELECT route_id, count(*)::int AS completed_runs,
        (count(*) FILTER (WHERE coverage >= ${servedCoverage}::float8))::int AS served_runs,
        avg(coverage)::float8 AS mean_coverage
      FROM runs GROUP BY route_id
    ),
    visit_stats AS (
      SELECT runs.route_id,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY (EXTRACT(EPOCH FROM v.arrived_at - v.planned_at) / 60)::float8)
          FILTER (WHERE v.arrived_at IS NOT NULL) AS median_minutes_late,
        (count(*) FILTER (WHERE v.arrived_at IS NULL))::int AS missed_stops
      FROM runs
      JOIN assignment_stop_visit v ON v.route_assignment_id = runs.id
      GROUP BY runs.route_id
    ),
    planned_stats AS (
      SELECT route_id, count(*)::int AS planned_runs FROM planned GROUP BY route_id
    ),
    scores AS (
      SELECT r.id AS route_id, r.organization_id, r.name,
        COALESCE(ps.planned_runs, 0) AS planned_runs,
        COALESCE(rs.completed_runs, 0) AS completed_runs,
        COALESCE(rs.served_runs, 0) AS served_runs,
        rs.mean_coverage,
        vs.median_minutes_late,
        COALESCE(vs.missed_stops, 0) AS missed_stops
      FROM route r
      LEFT JOIN planned_stats ps ON ps.route_id = r.id
      LEFT JOIN run_stats rs ON rs.route_id = r.id
      LEFT JOIN visit_stats vs ON vs.route_id = r.id
      WHERE ${t.filter('r')} AND r.status <> 'draft'
    )
    SELECT * FROM scores
    WHERE planned_runs > 0 OR completed_runs > 0
    ORDER BY served_runs::float8 / GREATEST(planned_runs, completed_runs) ASC,
      mean_coverage ASC NULLS FIRST, name ASC
  `,

  /**
   * Citizen reports made in the window that cluster: at least `minReports` reports each within
   * `radiusMetres` of another. Distances are measured in the UTM zone of the reports' centroid.
   */
  findHotspots: (t: Tenant, window: DayWindow, radiusMetres: number, minReports: number) => sql<Hotspot>`
    WITH reports AS (
      SELECT c.type, ST_SetSRID(ST_MakePoint(c.lng, c.lat), 4326) AS geom
      FROM citizen_issue_report c
      WHERE ${t.filter('c')} AND ${limaWindow(window)}
    ),
    zone AS (
      SELECT 32600 + (CASE WHEN ST_Y(centre.g) < 0 THEN 100 ELSE 0 END)
        + floor((ST_X(centre.g) + 180) / 6)::int + 1 AS srid
      FROM (SELECT ST_Centroid(ST_Collect(geom)) AS g FROM reports) centre
    ),
    clustered AS (
      SELECT reports.type, reports.geom,
        ST_ClusterDBSCAN(ST_Transform(reports.geom, zone.srid), ${radiusMetres}::float8, ${minReports}::int) OVER () AS cluster
      FROM reports CROSS JOIN zone
    )
    SELECT count(*)::int AS reports,
      ST_Y(ST_Centroid(ST_Collect(geom))) AS lat,
      ST_X(ST_Centroid(ST_Collect(geom))) AS lng,
      mode() WITHIN GROUP (ORDER BY type) AS top_type
    FROM clustered
    WHERE cluster IS NOT NULL
    GROUP BY cluster
    ORDER BY reports DESC, lat ASC
    LIMIT 20
  `,

  /** Route `routeId` with its path and each run completed in the window, newest first. */
  findRouteRuns: (t: Tenant, window: DayWindow, routeId: string) => sql<Omit<RouteRuns, keyof DayWindow>>`
    SELECT r.id, r.name, ${points('r.path')} AS path,
      COALESCE(
        (SELECT json_agg(json_build_object(
            'assignment_id', a.id,
            'date', to_char(a.assigned_date, 'YYYY-MM-DD'),
            'coverage', report.coverage,
            'missed_path', COALESCE(
              (SELECT json_agg(${points('line.geom')} ORDER BY line.path) FROM ST_Dump(report.missed_path) line),
              '[]'::json))
          ORDER BY a.assigned_date DESC, a.scheduled_start_time DESC)
         FROM route_assignment a
         JOIN assignment_service_report report
           ON report.route_assignment_id = a.id AND report.organization_id = a.organization_id
         WHERE a.route_id = r.id AND a.organization_id = r.organization_id AND a.status = 'completed'
           AND a.assigned_date BETWEEN ${window.from}::date AND ${window.to}::date),
        '[]'::json) AS runs
    FROM route r
    WHERE r.id = ${routeId} AND ${t.filter('r')}
  `,
};
