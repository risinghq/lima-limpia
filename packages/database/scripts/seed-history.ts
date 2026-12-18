import { createId } from '@paralleldrive/cuid2';
import type { PoolClient } from 'pg';

const HISTORY_NOTE = 'seed:history';
const HISTORY_DAYS = 7;
const MILLISECONDS_PER_MINUTE = 60_000;
const MILLISECONDS_PER_DAY = 86_400_000;
const HASH_MULTIPLIER = 31;
const HASH_MODULUS = 1000;
/** Coverage at or above this value is a fully served run, so it has no missed stretch. */
const FULL_COVERAGE = 0.985;

/** The people and trucks that run one municipality's routes. */
export interface HistoryTeam {
  organizationId: string;
  driverIds: readonly string[];
  truckIds: readonly string[];
}

interface HistoryInput {
  client: PoolClient;
  supervisorId: string;
  teams: readonly HistoryTeam[];
}

interface ScheduledRoute {
  id: string;
  durationMinutes: number;
  startHour: number;
  days: number[];
}

/** A stable number in [0, 1) for a route and a day offset, so a reseed gives the same history. */
function unit(routeIndex: number, dayOffset: number, salt: number): number {
  let h = salt + 7;
  for (const n of [routeIndex, dayOffset]) {
    h = (h * HASH_MULTIPLIER + n + 3) % HASH_MODULUS;
    h = (h * HASH_MULTIPLIER + routeIndex + n) % HASH_MODULUS;
  }
  return h / HASH_MODULUS;
}

/**
 * Most routes run well. Every fifth one runs poorly and every seventh one runs late, so the
 * scorecard has a worst-first order worth reading. A municipality's first route always runs well,
 * so no district reads as having served nothing.
 */
function coverageOf(routeIndex: number, position: number, dayOffset: number): number {
  const noise = unit(routeIndex, dayOffset, 1);
  if (routeIndex % 5 === 2 && position > 0) {
    return 0.45 + noise * 0.35;
  }
  return 0.88 + noise * 0.12;
}

function minutesLateOf(routeIndex: number, dayOffset: number): number {
  const base = routeIndex % 7 === 3 ? 14 : 2;
  return Math.round(base + unit(routeIndex, dayOffset, 2) * 8);
}

async function findScheduledRoutes(client: PoolClient, organizationId: string): Promise<ScheduledRoute[]> {
  const { rows } = await client.query<{
    id: string;
    estimated_duration_minutes: number;
    start_hour: number;
    days: number[];
  }>(
    `SELECT r.id, r.estimated_duration_minutes,
       EXTRACT(HOUR FROM MIN(s.start_time))::int AS start_hour,
       array_agg(s.day_of_week ORDER BY s.day_of_week) AS days
     FROM route r
     JOIN route_schedule s ON s.route_id = r.id AND s.organization_id = r.organization_id
     WHERE r.organization_id = $1 AND r.status = 'active'
     GROUP BY r.id
     ORDER BY r.name, r.id`,
    [organizationId],
  );
  return rows.map((row) => ({
    id: row.id,
    durationMinutes: row.estimated_duration_minutes,
    startHour: row.start_hour,
    days: row.days,
  }));
}

/** Removes the invented runs of every municipality, so a route they point at can be deleted. */
export async function clearRunHistory(client: PoolClient): Promise<void> {
  await client.query('DELETE FROM route_assignment WHERE notes = $1', [HISTORY_NOTE]);
}

/**
 * Gives each route a week of completed runs with their measured coverage and stop times, the rows
 * the scorecard reads. Each run belongs to its route's municipality. The runs are invented but
 * deterministic. A reseed replaces them.
 */
export async function ensureRunHistory({ client, supervisorId, teams }: HistoryInput): Promise<number> {
  await clearRunHistory(client);
  let runs = 0;
  let firstIndex = 0;
  for (const team of teams) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- the teams share one transaction client.
    const routes = await findScheduledRoutes(client, team.organizationId);
    // oxlint-disable-next-line eslint/no-await-in-loop -- the teams share one transaction client.
    runs += await writeRuns(client, supervisorId, team, routes, firstIndex);
    firstIndex += routes.length;
  }
  return runs;
}

async function writeRuns(
  client: PoolClient,
  supervisorId: string,
  { organizationId, driverIds, truckIds }: HistoryTeam,
  routes: readonly ScheduledRoute[],
  firstIndex: number,
): Promise<number> {
  const now = new Date();
  let runs = 0;

  for (const [position, route] of routes.entries()) {
    const routeIndex = firstIndex + position;
    for (let dayOffset = 1; dayOffset <= HISTORY_DAYS; dayOffset += 1) {
      const day = new Date(now.getTime() - dayOffset * MILLISECONDS_PER_DAY);
      if (!route.days.includes(day.getDay())) {
        continue;
      }
      const [assignedDate = ''] = day.toISOString().split('T');
      const start = new Date(day);
      start.setHours(route.startHour, 0, 0, 0);
      const end = new Date(start.getTime() + route.durationMinutes * MILLISECONDS_PER_MINUTE);
      const coverage = coverageOf(routeIndex, position, dayOffset);
      const lateMinutes = minutesLateOf(routeIndex, dayOffset);
      const assignmentId = createId();

      // oxlint-disable-next-line eslint/no-await-in-loop -- the inserts share one transaction client.
      await client.query(
        `INSERT INTO route_assignment
           (id, organization_id, route_id, truck_id, driver_id, assigned_date, scheduled_start_time,
            scheduled_end_time, status, actual_start_time, actual_end_time, notes, assigned_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'completed',$9,$10,$11,$12)`,
        [
          assignmentId,
          organizationId,
          route.id,
          truckIds[(routeIndex + dayOffset) % truckIds.length],
          driverIds[routeIndex % driverIds.length],
          assignedDate,
          start,
          end,
          new Date(start.getTime() + lateMinutes * MILLISECONDS_PER_MINUTE),
          new Date(end.getTime() + lateMinutes * MILLISECONDS_PER_MINUTE),
          HISTORY_NOTE,
          supervisorId,
        ],
      );

      // oxlint-disable-next-line eslint/no-await-in-loop -- the inserts share one transaction client.
      await client.query(
        `INSERT INTO assignment_service_report (route_assignment_id, organization_id, coverage, missed_path)
         SELECT $1, $2, $3::float8,
           CASE WHEN $3::float8 >= $4::float8 THEN NULL
             ELSE ST_Multi(ST_LineSubstring(r.path, 0.5, LEAST(1, 0.5 + (1 - $3::float8)))) END
         FROM route r WHERE r.id = $5 AND r.organization_id = $2`,
        [assignmentId, organizationId, coverage, FULL_COVERAGE, route.id],
      );

      // A poor run never reached the last stops.
      const reachedShare = coverage >= FULL_COVERAGE ? 1 : coverage;
      // oxlint-disable-next-line eslint/no-await-in-loop -- the inserts share one transaction client.
      await client.query(
        `INSERT INTO assignment_stop_visit
           (route_assignment_id, organization_id, sequence_order, lat, lng, street_name, planned_at, arrived_at)
         SELECT $1, $2, w.sequence_order, w.lat, w.lng, w.street_name,
           $3::timestamp + make_interval(mins => w.estimated_arrival_offset_minutes),
           CASE WHEN w.sequence_order::float8 / count(*) OVER () <= $5::float8
             THEN $3::timestamp + make_interval(mins => w.estimated_arrival_offset_minutes + $4::int) END
         FROM route_waypoint w
         WHERE w.route_id = $6 AND w.organization_id = $2`,
        [assignmentId, organizationId, start, lateMinutes, reachedShare, route.id],
      );
      runs += 1;
    }
  }
  return runs;
}
