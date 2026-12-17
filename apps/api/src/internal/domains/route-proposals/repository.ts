import type { OrganizationScope } from '@/internal/shared/tenancy/scope';
import { TenantRepository } from '@/internal/shared/tenancy/tenant-repository';

import type {
  ApprovalOutcome,
  NewProposal,
  ProposalDetail,
  ProposalFilter,
  ProposalStatus,
  ProposalSummary,
  RouteStops,
} from './models';
import { RouteProposalQueries } from './queries';

interface LockedProposal {
  id: string;
  route_id: string;
  status: ProposalStatus;
  waypoint_ids: string[];
}

interface LockedRoute {
  id: string;
  waypoint_ids: string[];
  has_active_run: boolean;
}

export class RouteProposalRepository extends TenantRepository {
  findRouteStops(scope: OrganizationScope, routeId: string): Promise<RouteStops | null> {
    return this.readOne(scope, RouteProposalQueries.findRouteStops, [routeId]);
  }

  async insert(scope: OrganizationScope, proposal: NewProposal): Promise<string> {
    const { rows } = await this.write<{ id: string }>(scope, RouteProposalQueries.insert, [
      proposal.routeId,
      proposal.waypointIds,
      proposal.arrivalOffsetsMinutes,
      proposal.currentPath,
      proposal.proposedPath,
      proposal.currentDistanceM,
      proposal.currentDurationS,
      proposal.proposedDistanceM,
      proposal.proposedDurationS,
      proposal.createdBy,
    ]);
    const [row] = rows;
    if (!row) {
      throw new Error('The proposal insert returned no row');
    }
    return row.id;
  }

  async list(scope: OrganizationScope, filter: ProposalFilter): Promise<ProposalSummary[]> {
    const { rows } = await this.read<ProposalSummary>(scope, RouteProposalQueries.list, [
      filter.route_id ?? null,
      filter.status ?? null,
    ]);
    return rows;
  }

  findById(scope: OrganizationScope, id: string): Promise<ProposalDetail | null> {
    return this.readOne(scope, RouteProposalQueries.findById, [id]);
  }

  /**
   * Applies a pending proposal to its route in one transaction. It refuses while a truck is driving
   * the route, and when the route's stops changed since the proposal was measured.
   */
  approve(scope: OrganizationScope, id: string, userId: string): Promise<ApprovalOutcome> {
    return this.transaction(scope, async (tx) => {
      const proposal = (await tx.read<LockedProposal>(RouteProposalQueries.lockProposal, [id])).rows[0];
      if (!proposal) {
        return 'not_found';
      }
      if (proposal.status !== 'pending') {
        return 'decided';
      }

      const route = (await tx.read<LockedRoute>(RouteProposalQueries.lockRouteWaypoints, [proposal.route_id])).rows[0];
      if (!route) {
        return 'not_found';
      }
      if (route.has_active_run) {
        return 'route_active';
      }
      if (!sameMembers(route.waypoint_ids, proposal.waypoint_ids)) {
        return 'stale';
      }

      await tx.write(RouteProposalQueries.reorderWaypoints, [id]);
      await tx.write(RouteProposalQueries.applyPath, [id, userId]);
      await tx.write(RouteProposalQueries.decide, [id, 'approved', userId]);
      await tx.write(RouteProposalQueries.rejectOtherPending, [proposal.route_id, id, userId]);
      return 'approved';
    });
  }

  /** Rejects a pending proposal. Returns the status it had, or null when it does not exist. */
  reject(scope: OrganizationScope, id: string, userId: string): Promise<ProposalStatus | null> {
    return this.transaction(scope, async (tx) => {
      const proposal = (await tx.read<LockedProposal>(RouteProposalQueries.lockProposal, [id])).rows[0];
      if (proposal?.status === 'pending') {
        await tx.write(RouteProposalQueries.decide, [id, 'rejected', userId]);
      }
      return proposal?.status ?? null;
    });
  }
}

function sameMembers(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  const members = new Set(a);
  return b.every((id) => members.has(id));
}
