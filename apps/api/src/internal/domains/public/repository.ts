import type { Scope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type {
  PublicDistrict,
  PublicPosition,
  PublicRoute,
  PublicRouteDetail,
  RoutePassingPoint,
  SilentTruck,
} from './models';
import { PublicQueries } from './queries';

export class PublicRepository extends TenantRepository {
  async findActiveRoutes(scope: Scope): Promise<PublicRoute[]> {
    const { rows } = await this.read(scope, PublicQueries.findActiveRoutes);
    return rows;
  }

  async findDistricts(scope: Scope): Promise<PublicDistrict[]> {
    const { rows } = await this.read(scope, PublicQueries.findDistricts);
    return rows;
  }

  async findNetwork(scope: Scope): Promise<PublicRouteDetail[]> {
    const { rows } = await this.read(scope, PublicQueries.findNetwork);
    return rows;
  }

  findActiveRoute(scope: Scope, id: string): Promise<PublicRouteDetail | null> {
    return this.readOne(scope, (t) => PublicQueries.findActiveRoute(t, id));
  }

  async findLivePositions(scope: Scope): Promise<PublicPosition[]> {
    const { rows } = await this.read(scope, PublicQueries.findLivePositions);
    return rows;
  }

  async findSilentTrucks(scope: Scope): Promise<SilentTruck[]> {
    const { rows } = await this.read(scope, PublicQueries.findSilentTrucks);
    return rows;
  }

  async findRoutesPassingPoint(
    scope: Scope,
    point: { lat: number; lng: number },
    radiusM: number,
  ): Promise<RoutePassingPoint[]> {
    const { rows } = await this.read(scope, (t) => PublicQueries.findRoutesPassingPoint(t, point, radiusM));
    return rows;
  }
}
