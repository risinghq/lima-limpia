import type { OrganizationScope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import { DelayQueries } from './queries';

export interface RunLag {
  behind: number;
  delay_open: boolean;
}

export class DelayRepository extends TenantRepository {
  /** The lag of an active run that has a fix, or null when the run has no fix or is not active. */
  async findRun(scope: OrganizationScope, assignmentId: string): Promise<RunLag | null> {
    const { rows } = await this.read(scope, (t) => DelayQueries.findRun(t, assignmentId));
    return rows[0] ?? null;
  }

  async openDelay(scope: OrganizationScope, assignmentId: string, behind: number): Promise<void> {
    await this.write(scope, (t) => DelayQueries.openDelay(t, assignmentId, behind));
  }

  async raisePeak(scope: OrganizationScope, assignmentId: string, behind: number): Promise<void> {
    await this.write(scope, (t) => DelayQueries.raisePeak(t, assignmentId, behind));
  }

  async closeDelay(scope: OrganizationScope, assignmentId: string): Promise<void> {
    await this.write(scope, (t) => DelayQueries.closeDelay(t, assignmentId));
  }
}
