import type { OrganizationScope, Scope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type { CreateTruckRequest, Truck, TruckWithDetails } from './models';
import { TruckQueries } from './queries';

export class TruckRepository extends TenantRepository {
  async findAllActive(scope: Scope): Promise<TruckWithDetails[]> {
    const { rows } = await this.read(scope, TruckQueries.findAllActiveWithDetails);
    return rows;
  }

  async create(scope: OrganizationScope, data: CreateTruckRequest): Promise<Truck> {
    const { rows } = await this.write(scope, (t) => TruckQueries.create(t, data.name, data.license_plate));
    if (!rows[0]) {
      throw new Error('Database query failed to return created truck.');
    }
    return rows[0];
  }

  async deactivate(scope: OrganizationScope, id: string): Promise<boolean> {
    const { count } = await this.write(scope, (t) => TruckQueries.deactivate(t, id));
    return count > 0;
  }
}
