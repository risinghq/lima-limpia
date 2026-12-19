import { districtsScope, type OrganizationScope } from '@/internal/shared/tenancy/scope';
import { NotFoundError } from '@/internal/shared/utils/errors';

import type { DayWindow, RouteScore } from '../findings/models';
import { type ScorecardService, totalsOf } from '../findings/service';
import type { TruckWithDetails } from '../trucks/models';
import type { TruckRepository } from '../trucks/repository';
import { planCoverage } from './coverage';
import type { CoveragePlan, District, DistrictScore, DistrictStats, MetropolitanScorecard } from './models';
import type { MetropolitanRepository } from './repository';

/** A run is on time when its median stop arrival is at most this many minutes after the plan. */
const ON_TIME_MINUTES = 15;

interface CoverageQuery {
  visits_per_week: number;
  shifts_per_truck_per_week: number;
  km_per_shift?: number | undefined;
}

interface Dependencies {
  metropolitanRepo: MetropolitanRepository;
  scorecardService: ScorecardService;
  truckRepo: TruckRepository;
}

/** What a metropolitan municipality sees of the districts it oversees. It reads and never writes. */
export class MetropolitanService {
  private readonly metropolitanRepo: MetropolitanRepository;
  private readonly scorecardService: ScorecardService;
  private readonly truckRepo: TruckRepository;

  constructor({ metropolitanRepo, scorecardService, truckRepo }: Dependencies) {
    this.metropolitanRepo = metropolitanRepo;
    this.scorecardService = scorecardService;
    this.truckRepo = truckRepo;
  }

  /** Empty when the caller's municipality oversees no district. */
  getDistricts(scope: OrganizationScope): Promise<District[]> {
    return this.metropolitanRepo.findDistricts(scope.organizationId);
  }

  async getScorecard(
    scope: OrganizationScope,
    query: Partial<DayWindow>,
    now = new Date(),
  ): Promise<MetropolitanScorecard> {
    const districts = await this.requireDistricts(scope);
    const card = await this.scorecardService.getScorecard(districtsScope(districts.map((d) => d.id)), query, now);
    const stats = await this.metropolitanRepo.findDistrictStats(scope.organizationId, card, ON_TIME_MINUTES);
    return {
      from: card.from,
      to: card.to,
      totals: card.totals,
      districts: rankDistricts(districts, card.routes, stats),
      hotspots: card.hotspots,
    };
  }

  async getTrucks(scope: OrganizationScope): Promise<TruckWithDetails[]> {
    const districts = await this.requireDistricts(scope);
    return this.truckRepo.findAllActive(districtsScope(districts.map((d) => d.id)));
  }

  /**
   * How many trucks the overseen districts need for every street to be passed `visitsPerWeek`
   * times. A shift is as long as the mean active route unless the caller gives a length.
   */
  async getCoverage(scope: OrganizationScope, query: CoverageQuery): Promise<CoveragePlan> {
    await this.requireDistricts(scope);
    const [inputs, meanRouteKm] = await Promise.all([
      this.metropolitanRepo.findCoverageInputs(scope.organizationId),
      query.km_per_shift === undefined ? this.metropolitanRepo.findMeanRouteKm(scope.organizationId) : null,
    ]);
    return planCoverage(inputs, {
      visitsPerWeek: query.visits_per_week,
      shiftsPerTruckPerWeek: query.shifts_per_truck_per_week,
      kmPerShift: query.km_per_shift ?? meanRouteKm,
    });
  }

  private async requireDistricts(scope: OrganizationScope): Promise<District[]> {
    const districts = await this.getDistricts(scope);
    if (districts.length === 0) {
      throw new NotFoundError('This municipality oversees no districts');
    }
    return districts;
  }
}

/**
 * One row per district, worst served first. A district with no run in the window has nothing to
 * rank by and goes last.
 */
function rankDistricts(districts: District[], routes: RouteScore[], stats: DistrictStats[]): DistrictScore[] {
  const scores = districts.map((district) => {
    const own = routes.filter((route) => route.organization_id === district.id);
    const found = stats.find((row) => row.organization_id === district.id);
    return {
      ...district,
      routes: own.length,
      ...totalsOf(own),
      open_reports: found?.open_reports ?? 0,
      median_days_to_resolve: found?.median_days_to_resolve ?? null,
      on_time_share: found && found.timed_runs > 0 ? found.on_time_runs / found.timed_runs : null,
    };
  });
  return scores.toSorted((a, b) => servedShare(a) - servedShare(b) || a.name.localeCompare(b.name, 'es'));
}

function servedShare(score: DistrictScore): number {
  const runs = Math.max(score.planned_runs, score.completed_runs);
  return runs > 0 ? score.served_runs / runs : Number.POSITIVE_INFINITY;
}
