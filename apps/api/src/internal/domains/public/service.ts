import { allOrganizations } from '@/internal/shared/tenancy/scope';
import { NotFoundError } from '@/internal/shared/utils/errors';

import { arrivalsAt } from './arrivals';
import type { Arrival, PublicDistrict, PublicPosition, PublicRoute, PublicRouteDetail, SilentTruck } from './models';
import type { PublicRepository } from './repository';

/** A route counts as passing a point when its path comes this close. */
const ARRIVAL_RADIUS_M = 200;

/**
 * Reads anyone may make without an account: every municipality's active routes and live trucks.
 * Nothing here names a driver.
 */
export class PublicService {
  private readonly publicRepo: PublicRepository;

  constructor({ publicRepo }: { publicRepo: PublicRepository }) {
    this.publicRepo = publicRepo;
  }

  getRoutes(): Promise<PublicRoute[]> {
    return this.publicRepo.findActiveRoutes(allOrganizations);
  }

  getDistricts(): Promise<PublicDistrict[]> {
    return this.publicRepo.findDistricts(allOrganizations);
  }

  getNetwork(): Promise<PublicRouteDetail[]> {
    return this.publicRepo.findNetwork(allOrganizations);
  }

  async getRoute(id: string): Promise<PublicRouteDetail> {
    const route = await this.publicRepo.findActiveRoute(allOrganizations, id);
    if (!route) {
      throw new NotFoundError('Route not found');
    }
    return route;
  }

  getPositions(): Promise<PublicPosition[]> {
    return this.publicRepo.findLivePositions(allOrganizations);
  }

  getSilentTrucks(): Promise<SilentTruck[]> {
    return this.publicRepo.findSilentTrucks(allOrganizations);
  }

  async getArrivals(point: { lat: number; lng: number }, now = new Date()): Promise<Arrival[]> {
    const rows = await this.publicRepo.findRoutesPassingPoint(allOrganizations, point, ARRIVAL_RADIUS_M);
    return arrivalsAt(rows, now);
  }
}
