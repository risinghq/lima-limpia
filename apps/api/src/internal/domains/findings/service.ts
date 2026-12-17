import type { DistrictsScope, OrganizationScope } from '@/internal/shared/tenancy/scope';
import { NotFoundError, ValidationError } from '@/internal/shared/utils/errors';

import type { DayWindow, RouteRuns, RouteScore, Scorecard, ScorecardTotals } from './models';
import type { FindingsRepository } from './repository';

/** A run that covered this share of its route counts as served. */
const SERVED_COVERAGE = 0.9;
/** Citizen reports this close to each other, and at least this many, form a hotspot. */
const HOTSPOT_RADIUS_M = 150;
const HOTSPOT_MIN_REPORTS = 3;
const DEFAULT_DAYS = 7;
const MAX_DAYS = 92;
const DAY_MS = 86_400_000;

const limaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' });

/** How well each route of a municipality was served over a window of days, and where residents complain. */
export class ScorecardService {
  private readonly findingsRepo: FindingsRepository;

  constructor({ findingsRepo }: { findingsRepo: FindingsRepository }) {
    this.findingsRepo = findingsRepo;
  }

  async getScorecard(
    scope: OrganizationScope | DistrictsScope,
    query: Partial<DayWindow>,
    now = new Date(),
  ): Promise<Scorecard> {
    const window = resolveWindow(query, now);
    const [routes, hotspots] = await Promise.all([
      this.findingsRepo.findRouteScores(scope, window, SERVED_COVERAGE),
      this.findingsRepo.findHotspots(scope, window, HOTSPOT_RADIUS_M, HOTSPOT_MIN_REPORTS),
    ]);
    return { ...window, totals: totalsOf(routes), routes, hotspots };
  }

  async getRouteRuns(
    scope: OrganizationScope,
    routeId: string,
    query: Partial<DayWindow>,
    now = new Date(),
  ): Promise<RouteRuns> {
    const window = resolveWindow(query, now);
    const route = await this.findingsRepo.findRouteRuns(scope, window, routeId);
    if (!route) {
      throw new NotFoundError('Route not found');
    }
    return { ...window, ...route, path: route.path ?? [] };
  }
}

function resolveWindow(query: Partial<DayWindow>, now: Date): DayWindow {
  const to = query.to ?? limaDay.format(now);
  const from = query.from ?? shiftDay(to, 1 - DEFAULT_DAYS);
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
  if (days < 1) {
    throw new ValidationError('`from` must not be after `to`');
  }
  if (days > MAX_DAYS) {
    throw new ValidationError(`A scorecard covers at most ${MAX_DAYS} days`);
  }
  return { from, to };
}

function shiftDay(day: string, offset: number): string {
  return new Date(Date.parse(day) + offset * DAY_MS).toISOString().slice(0, 10);
}

/** Sums the route rows. The mean coverage weighs each route by its completed runs. */
export function totalsOf(routes: RouteScore[]): ScorecardTotals {
  let planned = 0;
  let completed = 0;
  let served = 0;
  let missed = 0;
  let coverageSum = 0;
  for (const route of routes) {
    planned += route.planned_runs;
    completed += route.completed_runs;
    served += route.served_runs;
    missed += route.missed_stops;
    coverageSum += (route.mean_coverage ?? 0) * route.completed_runs;
  }
  return {
    planned_runs: planned,
    completed_runs: completed,
    served_runs: served,
    mean_coverage: completed > 0 ? coverageSum / completed : null,
    missed_stops: missed,
  };
}
