import { sql } from 'kysely';

/**
 * Where a run should be now if it spreads its scheduled window evenly along the route path: 0 at
 * the scheduled start, 1 at the scheduled end. Expects the aliases `ra` (route_assignment).
 * Timestamps are naive UTC, so LOCALTIMESTAMP, which is UTC on the database, compares with them.
 */
export const expectedProgress = sql`LEAST(1, GREATEST(0,
  EXTRACT(EPOCH FROM (LOCALTIMESTAMP - ra.scheduled_start_time))
  / GREATEST(EXTRACT(EPOCH FROM (ra.scheduled_end_time - ra.scheduled_start_time)), 1)))`;

/** Minutes the truck trails the plan; negative when it is ahead. */
export const minutesBehind = sql`(${expectedProgress} - progress.fraction)
  * GREATEST(EXTRACT(EPOCH FROM (ra.scheduled_end_time - ra.scheduled_start_time)), 1) / 60`;

/** The truck is late once it trails the plan by this many minutes. */
export const DELAY_OPEN_MINUTES = 15;
/** An open delay ends once the truck is within this many minutes of the plan. */
export const DELAY_CLOSE_MINUTES = 5;

export type DelayStep = 'open' | 'close' | 'none';

/**
 * Hysteresis between the two thresholds keeps a truck hovering around fifteen minutes from
 * opening and closing a delay on every fix.
 */
export function delayStep(behindMinutes: number, isOpen: boolean): DelayStep {
  if (!isOpen && behindMinutes >= DELAY_OPEN_MINUTES) {
    return 'open';
  }
  if (isOpen && behindMinutes <= DELAY_CLOSE_MINUTES) {
    return 'close';
  }
  return 'none';
}
