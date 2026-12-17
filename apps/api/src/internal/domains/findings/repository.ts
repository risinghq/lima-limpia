import type { OrganizationScope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import { FindingsQueries } from './queries';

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
}
