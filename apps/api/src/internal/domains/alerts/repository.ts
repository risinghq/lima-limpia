import type { OrganizationScope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import { AlertQueries } from './queries';

export class AlertRepository extends TenantRepository {
  /**
   * Marks every citizen the run's truck now reaches within `minutes` as alerted, and returns the
   * push tokens of those not alerted before on this run.
   */
  async claimDueAlerts(
    scope: OrganizationScope,
    assignmentId: string,
    maxDistanceMeters: number,
    minutes: number,
  ): Promise<string[]> {
    const { rows } = await this.write<{ token: string }>(scope, AlertQueries.claimDueAlerts, [
      assignmentId,
      maxDistanceMeters,
      minutes,
    ]);
    return rows.map((row) => row.token);
  }
}
