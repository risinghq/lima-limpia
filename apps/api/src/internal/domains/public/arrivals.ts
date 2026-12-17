import type { Arrival, RoutePassingPoint, Schedule } from './models';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
// Peru keeps UTC-5 all year; it has had no daylight saving time since 1994.
const LIMA_OFFSET_MS = -5 * 60 * MINUTE_MS;

/**
 * The arrival at a point for each route passing it. `rows` holds one row per route and live truck,
 * as the repository returns them. A truck runs at the plan's pace: the path length over the
 * route's estimated duration, so the time to the point is the path fraction between them times
 * that duration.
 */
export function arrivalsAt(rows: RoutePassingPoint[], now: Date): Arrival[] {
  const byRoute = Map.groupBy(rows, (row) => row.route_id);
  return [...byRoute.values()].map((routeRows) => arrivalOnRoute(routeRows, now));
}

function arrivalOnRoute(rows: RoutePassingPoint[], now: Date): Arrival {
  const [route] = rows as [RoutePassingPoint, ...RoutePassingPoint[]];
  const base = {
    route_id: route.route_id,
    route_name: route.route_name,
    municipality_name: route.municipality_name,
    distance_m: Math.round(route.distance_m),
  };

  const trucks = rows.filter((row) => row.truck_id !== null && row.truck_fraction !== null);
  const approaching = trucks
    .filter((row) => (row.truck_fraction as number) <= row.point_fraction)
    .map((row) => ({
      truck_id: row.truck_id as string,
      truck_name: row.truck_name as string,
      eta_minutes: Math.round((row.point_fraction - (row.truck_fraction as number)) * row.estimated_duration_minutes),
    }))
    .toSorted((a, b) => a.eta_minutes - b.eta_minutes);

  const [nearest] = approaching;
  if (nearest) {
    return { ...base, status: 'approaching', ...nearest };
  }
  if (trucks.length > 0) {
    return { ...base, status: 'passed' };
  }

  const nextPass = nextPassAt(route.schedules, route.point_fraction, route.estimated_duration_minutes, now);
  return nextPass
    ? { ...base, status: 'scheduled', next_pass_at: nextPass.toISOString() }
    : { ...base, status: 'unscheduled' };
}

/** The first planned pass at `fraction` of the path that is not yet over, within the coming week. */
export function nextPassAt(schedules: Schedule[], fraction: number, durationMinutes: number, now: Date): Date | null {
  const limaNow = new Date(now.getTime() + LIMA_OFFSET_MS);
  const limaMidnight = Date.UTC(limaNow.getUTCFullYear(), limaNow.getUTCMonth(), limaNow.getUTCDate());
  const offsetMs = fraction * durationMinutes * MINUTE_MS;

  let best: number | null = null;
  for (let day = 0; day <= 7; day++) {
    const dayStart = limaMidnight + day * DAY_MS;
    const dayOfWeek = new Date(dayStart).getUTCDay();
    for (const schedule of schedules.filter((s) => s.day_of_week === dayOfWeek)) {
      const [hours = 0, minutes = 0] = schedule.start_time.split(':').map(Number);
      const passAt = dayStart + (hours * 60 + minutes) * MINUTE_MS + offsetMs - LIMA_OFFSET_MS;
      if (passAt >= now.getTime() && (best === null || passAt < best)) {
        best = passAt;
      }
    }
  }
  return best === null ? null : new Date(best);
}
