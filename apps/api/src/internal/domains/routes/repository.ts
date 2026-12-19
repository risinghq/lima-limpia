import type { DrivenRoute } from '@/internal/shared/services/osrm';
import type { OrganizationScope, Scope } from '@/internal/shared/tenancy/scope';
import { type TenantTransaction, TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type { CreateRouteRequest, Route, RouteWaypoint, RouteWithDetails } from './models';
import { RouteQueries } from './queries';

const ETA_MINUTES_PER_SEQUENCE_STEP = 5;

export class RouteRepository extends TenantRepository {
  async findAllActive(scope: Scope): Promise<RouteWithDetails[]> {
    const { rows } = await this.read(scope, RouteQueries.findAllActiveWithDetails);
    return rows;
  }

  async exists(scope: Scope, id: string): Promise<boolean> {
    const { count } = await this.read(scope, (t) => RouteQueries.exists(t, id));
    return count > 0;
  }

  /** `path` is a GeoJSON LineString along the streets; without it the path is straight between points. */
  async create(
    scope: OrganizationScope,
    data: CreateRouteRequest,
    createdBy: string,
    path: DrivenRoute['geometry'] | null = null,
  ): Promise<Route> {
    return this.transaction(scope, async (tx) => {
      const { waypoints, schedules = [] } = data;

      const routeResult = await tx.write((t) => RouteQueries.create(t, data, createdBy, path && JSON.stringify(path)));
      const [route] = routeResult.rows;

      if (!route) {
        throw new Error('Database query failed to return created route.');
      }

      await tx.write((t) => RouteQueries.createWaypoints(t, route.id, waypoints, ETA_MINUTES_PER_SEQUENCE_STEP));

      if (schedules.length > 0) {
        await tx.write((t) => RouteQueries.createSchedules(t, route.id, schedules));
      }

      await this.rebuildCollectionPoints(tx, route.id);

      return route;
    });
  }

  private async rebuildCollectionPoints(tx: TenantTransaction, routeId: string): Promise<void> {
    await tx.write((t) => RouteQueries.deleteCollectionPoints(t, routeId));
    await tx.write((t) => RouteQueries.insertCollectionPoints(t, routeId));
  }

  async findStart(scope: Scope, id: string): Promise<{ start_lat: number; start_lng: number } | null> {
    const { rows } = await this.read(scope, (t) => RouteQueries.findStart(t, id));
    return rows[0] ?? null;
  }

  async setDepot(
    scope: OrganizationScope,
    id: string,
    depot: { lat: number; lng: number } | null,
    path: DrivenRoute['geometry'] | null,
  ): Promise<Route | null> {
    return this.transaction(scope, async (tx) => {
      const { rows } = await tx.write((t) => RouteQueries.setDepot(t, id, depot, path && JSON.stringify(path)));
      const route = rows[0] ?? null;
      if (route) {
        await this.rebuildCollectionPoints(tx, id);
      }
      return route;
    });
  }

  async findWaypointsByRouteId(scope: Scope, routeId: string): Promise<RouteWaypoint[]> {
    const { rows } = await this.read(scope, (t) => RouteQueries.findWaypointsByRouteId(t, routeId));
    return rows;
  }
}
