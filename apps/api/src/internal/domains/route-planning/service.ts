import { COLLECTION_POINT_SPACING_METERS } from '@/internal/domains/routes/queries';
import type { LatLng, OsrmClient } from '@/internal/shared/services/osrm';
import type { Scope } from '@/internal/shared/tenancy/scope';

import type { UncoveredArea } from './models';
import type { RoutePlanningRepository } from './repository';

export interface Preview {
  path: LatLng[];
  distance_m: number;
  duration_s: number;
  residents: number;
  uncovered_residents: number;
  residents_per_km: number;
  collection_points: number;
}

/** Measures a drawn route on the road network before anyone saves it. */
export class RoutePlanningService {
  private readonly repo: RoutePlanningRepository;
  private readonly osrm: OsrmClient;

  constructor({ repo, osrm }: { repo: RoutePlanningRepository; osrm: OsrmClient }) {
    this.repo = repo;
    this.osrm = osrm;
  }

  async preview(scope: Scope, input: { start: LatLng; waypoints: LatLng[]; depot?: LatLng }): Promise<Preview> {
    const points = [input.start, ...input.waypoints, ...(input.depot ? [input.depot] : [])];
    const driven = await this.osrm.route(points);
    const { residents, uncovered_residents } = await this.repo.countReach(scope, JSON.stringify(driven.geometry));
    const km = driven.distanceM / 1000;
    return {
      path: driven.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      distance_m: Math.round(driven.distanceM),
      duration_s: Math.round(driven.durationS),
      residents,
      uncovered_residents,
      residents_per_km: km > 0 ? Math.round((uncovered_residents / km) * 10) / 10 : 0,
      // Same rule as the stored collection points: one every spacing, at least two.
      collection_points: Math.max(2, Math.ceil(driven.distanceM / COLLECTION_POINT_SPACING_METERS) + 1),
    };
  }

  uncovered(scope: Scope, limit: number): Promise<UncoveredArea[]> {
    return this.repo.uncoveredAreas(scope, limit);
  }
}
