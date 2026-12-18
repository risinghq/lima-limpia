import type { Scope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import { MunicipalityQueries } from './queries';

export class MunicipalityRepository extends TenantRepository {
  /** The municipality whose district contains the point, if any. */
  async findCoveringOrganizationId(scope: Scope, point: { lat: number; lng: number }): Promise<string | null> {
    const row = await this.readOne(scope, (t) => MunicipalityQueries.findOrganizationCoveringPoint(t, point));
    return row?.organization_id ?? null;
  }
}
