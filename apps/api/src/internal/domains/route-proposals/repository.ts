import { RouteQueries } from '@/internal/domains/routes/queries';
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

export class RouteProposalRepository extends TenantRepository {
  findRouteStops(scope: OrganizationScope, routeId: string): Promise<RouteStops | null> {
    return this.readOne(scope, (t) => RouteProposalQueries.findRouteStops(t, routeId));
  }

  async insert(scope: OrganizationScope, proposal: NewProposal): Promise<string> {
    const { rows } = await this.write(scope, (t) => RouteProposalQueries.insert(t, proposal));
    const [row] = rows;
    if (!row) {
      throw new Error('The proposal insert returned no row');
    }
    return row.id;
  }

  async list(scope: OrganizationScope, filter: ProposalFilter): Promise<ProposalSummary[]> {
    const { rows } = await this.read(scope, (t) =>
      RouteProposalQueries.list(t, filter.route_id ?? null, filter.status ?? null),
    );
    return rows;
  }

  findById(scope: OrganizationScope, id: string): Promise<ProposalDetail | null> {
    return this.readOne(scope, (t) => RouteProposalQueries.findById(t, id));
  }

  /**
   * Applies a pending proposal to its route in one transaction. It refuses while a truck is driving
   * the route, and when the route's stops changed since the proposal was measured.
   */
  approve(scope: OrganizationScope, id: string, userId: string): Promise<ApprovalOutcome> {
    return this.transaction(scope, async (tx) => {
      const proposal = (await tx.read((t) => RouteProposalQueries.lockProposal(t, id))).rows[0];
      if (!proposal) {
        return 'not_found';
      }
      if (proposal.status !== 'pending') {
        return 'decided';
      }

      const route = (await tx.read((t) => RouteProposalQueries.lockRouteWaypoints(t, proposal.route_id))).rows[0];
      if (!route) {
        return 'not_found';
      }
      if (route.has_active_run) {
        return 'route_active';
      }
      if (!sameMembers(route.waypoint_ids, proposal.waypoint_ids)) {
        return 'stale';
      }

      await tx.write((t) => RouteProposalQueries.reorderWaypoints(t, id));
      await tx.write((t) => RouteProposalQueries.applyPath(t, id, userId));
      await tx.write((t) => RouteQueries.deleteCollectionPoints(t, proposal.route_id));
      await tx.write((t) => RouteQueries.insertCollectionPoints(t, proposal.route_id));
      await tx.write((t) => RouteProposalQueries.decide(t, id, 'approved', userId));
      await tx.write((t) => RouteProposalQueries.rejectOtherPending(t, proposal.route_id, id, userId));
      return 'approved';
    });
  }

  /** Rejects a pending proposal. Returns the status it had, or null when it does not exist. */
  reject(scope: OrganizationScope, id: string, userId: string): Promise<ProposalStatus | null> {
    return this.transaction(scope, async (tx) => {
      const proposal = (await tx.read((t) => RouteProposalQueries.lockProposal(t, id))).rows[0];
      if (proposal?.status === 'pending') {
        await tx.write((t) => RouteProposalQueries.decide(t, id, 'rejected', userId));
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
