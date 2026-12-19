import type { Scope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type { ReachCounts, UncoveredArea } from './models';
import { RoutePlanningQueries } from './queries';

export class RoutePlanningRepository extends TenantRepository {
  async countReach(scope: Scope, geojson: string): Promise<ReachCounts> {
    const { rows } = await this.read(scope, (t) => RoutePlanningQueries.countReach(t, geojson));
    return rows[0] ?? { residents: 0, uncovered_residents: 0 };
  }

  async uncoveredAreas(scope: Scope, limit: number): Promise<UncoveredArea[]> {
    const { rows } = await this.read(scope, (t) => RoutePlanningQueries.uncoveredAreas(t, limit));
    return rows;
  }
}
