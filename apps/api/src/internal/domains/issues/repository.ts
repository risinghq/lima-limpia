import type { OrganizationScope, Scope, WriteScope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type {
  CitizenIssueReport,
  CreateCitizenIssueRequest,
  CreateDriverIssueRequest,
  IssueReportSummary,
} from './models';
import { IssueQueries } from './queries';

export class IssueRepository extends TenantRepository {
  /** `scope` is the municipality that receives the report, or unassigned when none is in reach. */
  async createCitizenIssue(scope: WriteScope, userId: string, data: CreateCitizenIssueRequest): Promise<void> {
    await this.write(scope, (t) => IssueQueries.createCitizenIssue(t, userId, data));
  }

  async findCitizenIssuesByUserId(scope: Scope, userId: string): Promise<CitizenIssueReport[]> {
    const { rows } = await this.read(scope, (t) => IssueQueries.findCitizenIssuesByUserId(t, userId));
    return rows;
  }

  async createDriverIssue(
    scope: OrganizationScope,
    driverId: string,
    assignmentId: string,
    data: CreateDriverIssueRequest,
  ): Promise<void> {
    await this.write(scope, (t) => IssueQueries.createDriverIssue(t, driverId, assignmentId, data));
  }

  async findAllOpen(scope: Scope): Promise<IssueReportSummary[]> {
    const { rows } = await this.read(scope, IssueQueries.findAllOpen);
    return rows;
  }
}
