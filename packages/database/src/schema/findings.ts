import { doublePrecision, foreignKey, index, integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

import { geometry } from './geometry.ts';
import { routeAssignment } from './routes.ts';

/** How much of its route a completed run drove, measured once from its location history. */
export const assignmentServiceReport = pgTable(
  'assignment_service_report',
  {
    routeAssignmentId: text('route_assignment_id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    // The share of the route's length, from 0 to 1, that some fix passed within the buffer.
    coverage: doublePrecision('coverage').notNull(),
    // The sections no fix passed. Null when the truck drove the whole route.
    missedPath: geometry('missed_path', 'MultiLineString'),
    computedAt: timestamp('computed_at').defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      name: 'assignment_service_report_assignment_organization_fk',
      columns: [table.routeAssignmentId, table.organizationId],
      foreignColumns: [routeAssignment.id, routeAssignment.organizationId],
    }).onDelete('cascade'),
    index('assignment_service_report_organization_idx').on(table.organizationId),
  ],
);

/**
 * When a run reached each stop. The stop is copied rather than referenced, so the record of a
 * past run stays as it was when the route's stops change.
 */
export const assignmentStopVisit = pgTable(
  'assignment_stop_visit',
  {
    routeAssignmentId: text('route_assignment_id').notNull(),
    organizationId: text('organization_id').notNull(),
    sequenceOrder: integer('sequence_order').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    streetName: text('street_name'),
    plannedAt: timestamp('planned_at').notNull(),
    // Null when no fix came near the stop.
    arrivedAt: timestamp('arrived_at'),
  },
  (table) => [
    primaryKey({ columns: [table.routeAssignmentId, table.sequenceOrder] }),
    foreignKey({
      name: 'assignment_stop_visit_assignment_organization_fk',
      columns: [table.routeAssignmentId, table.organizationId],
      foreignColumns: [routeAssignment.id, routeAssignment.organizationId],
    }).onDelete('cascade'),
    index('assignment_stop_visit_organization_idx').on(table.organizationId),
  ],
);
