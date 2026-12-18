import type { OrganizationScope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type { AssignmentWithDetails, CreateAssignmentRequest, RouteAssignment } from './models';
import { AssignmentQueries } from './queries';

export class AssignmentRepository extends TenantRepository {
  async create(scope: OrganizationScope, data: CreateAssignmentRequest, assignedBy: string): Promise<RouteAssignment> {
    const { rows } = await this.write(scope, (t) => AssignmentQueries.create(t, data, assignedBy));

    if (!rows[0]) {
      throw new Error('Database query failed to return created assignment.');
    }
    return rows[0];
  }

  findCurrentByDriverId(scope: OrganizationScope, driverId: string): Promise<AssignmentWithDetails | null> {
    return this.readOne(scope, (t) => AssignmentQueries.findCurrentByDriverId(t, driverId));
  }

  async start(scope: OrganizationScope, id: string, driverId: string): Promise<boolean> {
    const { count } = await this.write(scope, (t) => AssignmentQueries.start(t, id, driverId));
    return count > 0;
  }

  async complete(scope: OrganizationScope, id: string, driverId: string): Promise<boolean> {
    const { count } = await this.write(scope, (t) => AssignmentQueries.complete(t, id, driverId));
    return count > 0;
  }

  findActiveByDriverId(scope: OrganizationScope, driverId: string): Promise<{ id: string; truck_id: string } | null> {
    return this.readOne(scope, (t) => AssignmentQueries.findActiveByDriverId(t, driverId));
  }
}
