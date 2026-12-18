import type { DrivenRoute, LatLng, OsrmClient } from '@/internal/shared/services/osrm';
import type { OrganizationScope } from '@/internal/shared/tenancy/scope';
import { ConflictError, NotFoundError, ValidationError } from '@/internal/shared/utils/errors';

import type { ProposalDetail, ProposalFilter, ProposalSummary } from './models';
import type { RouteProposalRepository } from './repository';

/** A proposal must save at least this much driving time to be worth a decision. */
const MIN_SAVING_S = 30;

/**
 * Proposes a faster stop order for a route, measured on the road network, and applies it once a
 * staff member approves it.
 */
export class RouteProposalService {
  private readonly proposalRepo: RouteProposalRepository;
  private readonly osrm: OsrmClient;

  constructor({ proposalRepo, osrm }: { proposalRepo: RouteProposalRepository; osrm: OsrmClient }) {
    this.proposalRepo = proposalRepo;
    this.osrm = osrm;
  }

  async propose(scope: OrganizationScope, routeId: string, userId: string): Promise<ProposalDetail> {
    const stops = await this.proposalRepo.findRouteStops(scope, routeId);
    if (!stops) {
      throw new NotFoundError('Route not found');
    }
    if (stops.waypoints.length < 2) {
      throw new ValidationError('A route needs at least two stops to reorder');
    }

    const points: LatLng[] = [stops.start, ...stops.waypoints];
    const { depot } = stops;
    const candidates = depot ? await this.candidatesToDepot(points, depot) : await this.candidatesAsLoop(points);
    const withDepot = (order: LatLng[]) => (depot ? [...order, depot] : order);

    const [current, ...measured] = await Promise.all([
      this.osrm.route(withDepot(points)),
      ...candidates.map((order) =>
        this.osrm.route(withDepot([stops.start, ...order.map((index) => points[index] as LatLng)])),
      ),
    ]);
    const best = pickFastest(candidates, measured as DrivenRoute[]);

    if (!current || current.durationS - best.route.durationS < MIN_SAVING_S) {
      throw new ConflictError('The current stop order is already the fastest');
    }

    const id = await this.proposalRepo.insert(scope, {
      routeId,
      waypointIds: best.order.map((index) => stops.waypoints[index - 1]?.id as string),
      // The leg to the depot is not a stop.
      arrivalOffsetsMinutes: arrivalOffsets(best.route.legDurationsS.slice(0, best.order.length)),
      currentPath: JSON.stringify(current.geometry),
      proposedPath: JSON.stringify(best.route.geometry),
      currentDistanceM: current.distanceM,
      currentDurationS: current.durationS,
      proposedDistanceM: best.route.distanceM,
      proposedDurationS: best.route.durationS,
      createdBy: userId,
    });
    return this.get(scope, id);
  }

  /** Orders that end at the depot, which stays the last point of the drive. */
  private async candidatesToDepot(points: LatLng[], depot: LatLng): Promise<number[][]> {
    const order = await this.osrm.tripOrderToEnd([...points, depot]);
    return [order.filter((index) => index !== 0 && index !== points.length)];
  }

  /**
   * The trip is a loop from the start, and a route without a depot ends at its last stop, so
   * either direction around the loop can be the faster open route.
   */
  private async candidatesAsLoop(points: LatLng[]): Promise<number[][]> {
    const forward = (await this.osrm.tripOrder(points)).filter((index) => index !== 0);
    return [forward, forward.toReversed()];
  }

  list(scope: OrganizationScope, filter: ProposalFilter): Promise<ProposalSummary[]> {
    return this.proposalRepo.list(scope, filter);
  }

  async get(scope: OrganizationScope, id: string): Promise<ProposalDetail> {
    const proposal = await this.proposalRepo.findById(scope, id);
    if (!proposal) {
      throw new NotFoundError('Proposal not found');
    }
    return proposal;
  }

  async approve(scope: OrganizationScope, id: string, userId: string): Promise<ProposalDetail> {
    const outcome = await this.proposalRepo.approve(scope, id, userId);
    switch (outcome) {
      case 'not_found':
        throw new NotFoundError('Proposal not found');
      case 'decided':
        throw new ConflictError('The proposal was already decided');
      case 'route_active':
        throw new ConflictError('A truck is driving this route now; approve it after the run ends');
      case 'stale':
        throw new ConflictError("The route's stops changed since the proposal; propose again");
      case 'approved':
        return this.get(scope, id);
    }
  }

  async reject(scope: OrganizationScope, id: string, userId: string): Promise<ProposalDetail> {
    const previous = await this.proposalRepo.reject(scope, id, userId);
    if (!previous) {
      throw new NotFoundError('Proposal not found');
    }
    if (previous !== 'pending') {
      throw new ConflictError('The proposal was already decided');
    }
    return this.get(scope, id);
  }
}

function pickFastest(orders: number[][], routes: DrivenRoute[]): { order: number[]; route: DrivenRoute } {
  let best = { order: orders[0] as number[], route: routes[0] as DrivenRoute };
  routes.forEach((route, index) => {
    if (route.durationS < best.route.durationS) {
      best = { order: orders[index] as number[], route };
    }
  });
  return best;
}

/** Minutes of driving from the start to each stop, rounded up. */
function arrivalOffsets(legDurationsS: number[]): number[] {
  let elapsed = 0;
  return legDurationsS.map((seconds) => {
    elapsed += seconds;
    return Math.ceil(elapsed / 60);
  });
}
