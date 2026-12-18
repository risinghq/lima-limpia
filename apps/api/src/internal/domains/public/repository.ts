import type { Scope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type { PublicPosition, PublicRoute, PublicRouteDetail, RoutePassingPoint } from './models';
import { PublicQueries } from './queries';

export class PublicRepository extends TenantRepository {
  async findActiveRoutes(scope: Scope): Promise<PublicRoute[]> {
    const { rows } = await this.read<PublicRoute>(scope, PublicQueries.findActiveRoutes);
    return rows;
  }

  async findNetwork(scope: Scope): Promise<PublicRouteDetail[]> {
    const { rows } = await this.read<PublicRouteDetail>(scope, PublicQueries.findNetwork);
    return rows;
  }

  findActiveRoute(scope: Scope, id: string): Promise<PublicRouteDetail | null> {
    return this.readOne<PublicRouteDetail>(scope, PublicQueries.findActiveRoute, [id]);
  }

  async findLivePositions(scope: Scope): Promise<PublicPosition[]> {
    const { rows } = await this.read<PublicPosition>(scope, PublicQueries.findLivePositions);
    return rows;
  }

  async findRoutesPassingPoint(
    scope: Scope,
    point: { lat: number; lng: number },
    radiusM: number,
  ): Promise<RoutePassingPoint[]> {
    const { rows } = await this.read<RoutePassingPoint>(scope, PublicQueries.findRoutesPassingPoint, [
      point.lat,
      point.lng,
      radiusM,
    ]);
    return rows;
  }
}
