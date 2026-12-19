/**
 * How much slower than free flow a truck drives, by hour of the week in Lima local time. Index 0 is
 * Sunday 00:00, as `EXTRACT(DOW)` counts. A factor of 1.5 means a drive that takes 10 minutes on an
 * empty road takes 15.
 */
export const HOURS_PER_WEEK = 168;

/** Observed runs it takes for the learned factor to weigh as much as the default. */
const PRIOR_RUNS = 5;

export interface HourObservation {
  hourOfWeek: number;
  runs: number;
  /** Mean of actual drive time over the route's free-flow estimate, across the runs. */
  meanRatio: number;
}

export interface HourFactor {
  hourOfWeek: number;
  factor: number;
  runs: number;
}

/** Lima's usual congestion, used for an hour until runs in that hour correct it. */
export function defaultFactor(hourOfWeek: number): number {
  const day = Math.floor(hourOfWeek / 24);
  const hour = hourOfWeek % 24;
  if (day === 0) {
    return hour >= 11 && hour < 20 ? 1.15 : 1;
  }
  if (day === 6) {
    if (hour >= 10 && hour < 21) {
      return 1.3;
    }
    return hour >= 6 && hour < 10 ? 1.1 : 1;
  }
  if (hour === 18) {
    return 1.8;
  }
  if (hour === 17 || hour === 19) {
    return 1.7;
  }
  if (hour === 7 || hour === 8) {
    return 1.6;
  }
  if (hour === 9) {
    return 1.4;
  }
  if (hour === 20) {
    return 1.4;
  }
  if (hour >= 10 && hour < 17) {
    return 1.25;
  }
  if (hour === 6 || hour === 21) {
    return 1.2;
  }
  return 1;
}

/** A factor for each of the 168 hours: the default, pulled toward what the trucks drove. */
export function buildProfile(observed: HourObservation[]): HourFactor[] {
  const byHour = new Map(observed.map((o) => [o.hourOfWeek, o]));
  return Array.from({ length: HOURS_PER_WEEK }, (_, hourOfWeek) => {
    const fallback = defaultFactor(hourOfWeek);
    const seen = byHour.get(hourOfWeek);
    if (!seen || seen.runs === 0) {
      return { hourOfWeek, factor: fallback, runs: 0 };
    }
    const weight = seen.runs / (seen.runs + PRIOR_RUNS);
    // A truck cannot beat free flow, so a ratio under 1 is the estimate being long, not an empty road.
    const learned = Math.max(1, seen.meanRatio);
    return { hourOfWeek, factor: weight * learned + (1 - weight) * fallback, runs: seen.runs };
  });
}

/**
 * Real seconds a drive takes when it starts `startSeconds` into the week. The drive walks hour by
 * hour, so one that begins before the evening peak and runs into it slows down when it reaches it.
 */
export function driveSeconds(profile: HourFactor[], startSeconds: number, freeFlowSeconds: number): number {
  const week = HOURS_PER_WEEK * 3600;
  let clock = ((startSeconds % week) + week) % week;
  let remaining = freeFlowSeconds;
  let elapsed = 0;
  while (remaining > 0) {
    const hour = Math.floor(clock / 3600);
    const factor = profile[hour]?.factor ?? 1;
    const untilNextHour = (hour + 1) * 3600 - clock;
    const covered = untilNextHour / factor;
    if (covered >= remaining) {
      return elapsed + remaining * factor;
    }
    remaining -= covered;
    elapsed += untilNextHour;
    clock = (clock + untilNextHour) % week;
  }
  return elapsed;
}

export interface Departure {
  startSeconds: number;
  driveSeconds: number;
}

const STEP_SECONDS = 15 * 60;

/** The start within a day's window that makes the drive shortest. The earliest start wins a tie. */
export function bestDeparture(
  profile: HourFactor[],
  day: number,
  window: { fromHour: number; toHour: number },
  freeFlowSeconds: number,
): Departure {
  let best: Departure | null = null;
  for (let s = window.fromHour * 3600; s <= window.toHour * 3600; s += STEP_SECONDS) {
    const startSeconds = day * 86_400 + s;
    const seconds = driveSeconds(profile, startSeconds, freeFlowSeconds);
    if (!best || seconds < best.driveSeconds - 1) {
      best = { startSeconds, driveSeconds: seconds };
    }
  }
  return best as Departure;
}
