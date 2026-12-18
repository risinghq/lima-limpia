import type { OrganizationScope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type { LocationFix } from './models';
import { LocationQueries } from './queries';

export class LocationRepository extends TenantRepository {
  /**
   * Records a batch of the driver's fixes against their active assignment and returns its id, or
   * undefined when they have none. The assignment is read and locked in the same transaction as the writes, so it
   * cannot complete in between, and the history rows and the current position land together.
   */
  recordDriverLocations(scope: OrganizationScope, driverId: string, fixes: LocationFix[]): Promise<string | undefined> {
    return this.transaction(scope, async (tx) => {
      const { rows } = await tx.read((t) => LocationQueries.lockActiveAssignmentByDriverId(t, driverId));
      const [assignment] = rows;
      if (!assignment) {
        return;
      }
      const latest = fixes.reduce((a, b) => (Date.parse(b.recorded_at) > Date.parse(a.recorded_at) ? b : a));
      await tx.write((t) => LocationQueries.upsertTruckCurrentLocation(t, assignment.truck_id, assignment.id, latest));
      await tx.write((t) => LocationQueries.createTruckLocationHistory(t, assignment.truck_id, assignment.id, fixes));
      return assignment.id;
    });
  }
}
