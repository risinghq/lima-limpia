import { doublePrecision, foreignKey, index, integer, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import { user } from './auth.ts';
import { geometry } from './geometry.ts';
import { route } from './routes.ts';

export const routeProposalStatusEnum = pgEnum('route_proposal_status', ['pending', 'approved', 'rejected']);

/**
 * A new stop order for a route, measured on the road network against the order it replaces.
 * Approving it rewrites the route's stops and path; until then the route is unchanged.
 */
export const routeProposal = pgTable(
  'route_proposal',
  {
    id: text('id').primaryKey(),
    routeId: text('route_id').notNull(),
    organizationId: text('organization_id').notNull(),
    // The route's waypoint ids in the proposed order, and the minutes from the start to each one.
    waypointIds: text('waypoint_ids').array().notNull(),
    arrivalOffsetsMinutes: integer('arrival_offsets_minutes').array().notNull(),
    // Both lines follow the roads, so the map compares like with like.
    currentPath: geometry('current_path', 'LineString').notNull(),
    proposedPath: geometry('proposed_path', 'LineString').notNull(),
    currentDistanceM: doublePrecision('current_distance_m').notNull(),
    currentDurationS: doublePrecision('current_duration_s').notNull(),
    proposedDistanceM: doublePrecision('proposed_distance_m').notNull(),
    proposedDurationS: doublePrecision('proposed_duration_s').notNull(),
    status: routeProposalStatusEnum('status').default('pending').notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id),
    decidedBy: text('decided_by').references(() => user.id),
    decidedAt: timestamp('decided_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      name: 'route_proposal_route_organization_fk',
      columns: [table.routeId, table.organizationId],
      foreignColumns: [route.id, route.organizationId],
    }).onDelete('cascade'),
    index('route_proposal_organization_idx').on(table.organizationId),
    index('route_proposal_route_status_idx').on(table.routeId, table.status),
  ],
);
