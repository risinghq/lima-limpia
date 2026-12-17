import type { OrganizationScope, Scope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';
import type { Location, LocationFix } from './models';
import { LocationQueries } from './queries';

export interface NearbyTruck {
  truck_id: string;
  truck_name: string;
  distance_km: number;
}

export class LocationRepository extends TenantRepository {
  /**
   * Records a batch of the driver's fixes against their active assignment, or returns false when
   * they have none. The assignment is read and locked in the same transaction as the writes, so it
   * cannot complete in between, and the history rows and the current position land together.
   */
  recordDriverLocations(scope: OrganizationScope, driverId: string, fixes: LocationFix[]): Promise<boolean> {
    return this.transaction(scope, async (tx) => {
      const { rows } = await tx.read<{ id: string; truck_id: string }>(LocationQueries.lockActiveAssignmentByDriverId, [
        driverId,
      ]);
      const [assignment] = rows;
      if (!assignment) {
        return false;
      }
      const latest = fixes.reduce((a, b) => (Date.parse(b.recorded_at) > Date.parse(a.recorded_at) ? b : a));
      await tx.write(LocationQueries.upsertTruckCurrentLocation, [
        assignment.truck_id,
        assignment.id,
        latest.lat,
        latest.lng,
        latest.speed ?? null,
        latest.heading ?? null,
        latest.recorded_at,
      ]);
      await tx.write(LocationQueries.createTruckLocationHistory, [
        assignment.truck_id,
        assignment.id,
        fixes.map((fix) => fix.lat),
        fixes.map((fix) => fix.lng),
        fixes.map((fix) => fix.speed ?? null),
        fixes.map((fix) => fix.heading ?? null),
        fixes.map((fix) => fix.recorded_at),
      ]);
      return true;
    });
  }

  /** The closest active truck within 1 km of the point, if any has reported in the last ten minutes. */
  findNearestTruck(scope: Scope, point: Location): Promise<NearbyTruck | null> {
    return this.readOne<NearbyTruck>(scope, LocationQueries.findNearbyTrucks, [point.lat, point.lng]);
  }
}
