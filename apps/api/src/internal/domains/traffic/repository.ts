import type { OrganizationScope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type { HourObservation } from './profile';
import { type RouteSchedule, TrafficQueries } from './queries';

export class TrafficRepository extends TenantRepository {
  async observedRatios(scope: OrganizationScope): Promise<HourObservation[]> {
    const { rows } = await this.read(scope, (t) => TrafficQueries.observedRatios(t));
    return rows.map((row) => ({ hourOfWeek: row.hour_of_week, runs: row.runs, meanRatio: row.mean_ratio }));
  }

  async routeExists(scope: OrganizationScope, routeId: string): Promise<boolean> {
    return (await this.readOne(scope, (t) => TrafficQueries.routeExists(t, routeId))) !== null;
  }

  async routeSchedules(scope: OrganizationScope, routeId: string): Promise<RouteSchedule[]> {
    const { rows } = await this.read(scope, (t) => TrafficQueries.routeSchedules(t, routeId));
    return rows;
  }
}
