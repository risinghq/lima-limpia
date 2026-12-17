import type { DistrictsScope, OrganizationScope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type { DayWindow, Hotspot, RouteRuns, RouteScore } from './models';
import { FindingsQueries } from './queries';
import { ScorecardQueries } from './scorecard-queries';

export class FindingsRepository extends TenantRepository {
  /**
   * Measures a completed run against its route and stores the coverage, the missed sections and
   * when each stop was reached. Measuring again replaces the earlier result.
   */
  measureRun(scope: OrganizationScope, assignmentId: string): Promise<void> {
    return this.transaction(scope, async (tx) => {
      await tx.write(FindingsQueries.upsertServiceReport, [assignmentId]);
      await tx.write(FindingsQueries.upsertStopVisits, [assignmentId]);
    });
  }

  async findRouteScores(
    scope: OrganizationScope | DistrictsScope,
    window: DayWindow,
    servedCoverage: number,
  ): Promise<RouteScore[]> {
    const { rows } = await this.read<RouteScore>(scope, ScorecardQueries.findRouteScores, [
      window.from,
      window.to,
      servedCoverage,
    ]);
    return rows;
  }

  async findHotspots(
    scope: OrganizationScope | DistrictsScope,
    window: DayWindow,
    radiusMetres: number,
    minReports: number,
  ): Promise<Hotspot[]> {
    const { rows } = await this.read<Hotspot>(scope, ScorecardQueries.findHotspots, [
      window.from,
      window.to,
      radiusMetres,
      minReports,
    ]);
    return rows;
  }

  findRouteRuns(
    scope: OrganizationScope,
    window: DayWindow,
    routeId: string,
  ): Promise<Omit<RouteRuns, keyof DayWindow> | null> {
    return this.readOne(scope, ScorecardQueries.findRouteRuns, [window.from, window.to, routeId]);
  }
}
