import { sql } from 'drizzle-orm';
import {
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

import { member, organization, user } from './auth.ts';
import { geometry } from './geometry.ts';
import { truck } from './trucks.ts';

export const routeStatusEnum = pgEnum('route_status', ['active', 'inactive', 'draft']);
export const assignmentStatusEnum = pgEnum('assignment_status', ['scheduled', 'active', 'completed', 'cancelled']);

export const route = pgTable(
  'route',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    description: text('description'),
    startLat: doublePrecision('start_lat').notNull(),
    startLng: doublePrecision('start_lng').notNull(),
    // Where the truck ends the route, such as a transfer station. Both columns are set together or neither.
    depotLat: doublePrecision('depot_lat'),
    depotLng: doublePrecision('depot_lng'),
    estimatedDurationMinutes: integer('estimated_duration_minutes').notNull(),
    // The line the truck drives. It starts as the start point joined to the waypoints in order.
    path: geometry('path', 'LineString').notNull(),
    status: routeStatusEnum('status').default('active').notNull(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'restrict' }),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id),
    approvedBy: text('approved_by').references(() => user.id),
    approvedAt: timestamp('approved_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('route_status_idx').on(table.status),
    index('route_organization_idx').on(table.organizationId),
    // Reach queries measure metres with ST_DWithin on the geography cast; the cast needs its own index.
    index('route_path_geography_idx').using('gist', sql`(${table.path}::geography)`),
    unique('route_id_organization_uidx').on(table.id, table.organizationId),
  ],
);

export const routeWaypoint = pgTable(
  'route_waypoint',
  {
    id: text('id').primaryKey(),
    routeId: text('route_id').notNull(),
    organizationId: text('organization_id').notNull(),
    sequenceOrder: integer('sequence_order').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    streetName: text('street_name'),
    estimatedArrivalOffsetMinutes: integer('estimated_arrival_offset_minutes').notNull(),
  },
  (table) => [
    foreignKey({
      name: 'route_waypoint_route_organization_fk',
      columns: [table.routeId, table.organizationId],
      foreignColumns: [route.id, route.organizationId],
    }).onDelete('cascade'),
    index('route_waypoint_route_sequence_idx').on(table.routeId, table.sequenceOrder),
  ],
);

/**
 * A place where residents put their trash out and the minutes after the route's start time when the
 * truck is there. The public map shows these points. The route's path is the truck's way between them and
 * is not a place to leave trash.
 */
export const routeCollectionPoint = pgTable(
  'route_collection_point',
  {
    id: text('id').primaryKey(),
    routeId: text('route_id').notNull(),
    organizationId: text('organization_id').notNull(),
    sequenceOrder: integer('sequence_order').notNull(),
    name: text('name').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    arrivalOffsetMinutes: integer('arrival_offset_minutes').notNull(),
    // Residents put trash out from this many minutes before the offset until the truck has passed.
    windowMinutes: integer('window_minutes').default(15).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'route_collection_point_route_organization_fk',
      columns: [table.routeId, table.organizationId],
      foreignColumns: [route.id, route.organizationId],
    }).onDelete('cascade'),
    uniqueIndex('route_collection_point_sequence_uidx').on(table.routeId, table.sequenceOrder),
  ],
);

export const routeSchedule = pgTable(
  'route_schedule',
  {
    routeId: text('route_id').notNull(),
    organizationId: text('organization_id').notNull(),
    // 0 is Sunday, as EXTRACT(DOW) counts. The start time is Lima local time.
    dayOfWeek: integer('day_of_week').notNull(),
    startTime: time('start_time').notNull(),
  },
  (table) => [
    foreignKey({
      name: 'route_schedule_route_organization_fk',
      columns: [table.routeId, table.organizationId],
      foreignColumns: [route.id, route.organizationId],
    }).onDelete('cascade'),
    uniqueIndex('route_schedule_pkey').on(table.routeId, table.dayOfWeek),
    index('route_schedule_day_idx').on(table.dayOfWeek),
  ],
);

export const routeAssignment = pgTable(
  'route_assignment',
  {
    id: text('id').primaryKey(),
    routeId: text('route_id').notNull(),
    truckId: text('truck_id').notNull(),
    driverId: text('driver_id').notNull(),
    organizationId: text('organization_id').notNull(),
    assignedDate: date('assigned_date').notNull(),
    scheduledStartTime: timestamp('scheduled_start_time').notNull(),
    scheduledEndTime: timestamp('scheduled_end_time').notNull(),
    status: assignmentStatusEnum('status').default('scheduled').notNull(),
    actualStartTime: timestamp('actual_start_time'),
    actualEndTime: timestamp('actual_end_time'),
    lastCompletedWaypointSequence: integer('last_completed_waypoint_sequence'),
    notes: text('notes'),
    assignedBy: text('assigned_by')
      .notNull()
      .references(() => user.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    // The route, the truck and the driver's membership must all belong to the assignment's organization.
    foreignKey({
      name: 'route_assignment_route_organization_fk',
      columns: [table.routeId, table.organizationId],
      foreignColumns: [route.id, route.organizationId],
    }),
    foreignKey({
      name: 'route_assignment_truck_organization_fk',
      columns: [table.truckId, table.organizationId],
      foreignColumns: [truck.id, truck.organizationId],
    }),
    foreignKey({
      name: 'route_assignment_driver_member_fk',
      columns: [table.driverId, table.organizationId],
      foreignColumns: [member.userId, member.organizationId],
    }),
    unique('route_assignment_id_organization_uidx').on(table.id, table.organizationId),
    index('route_assignment_organization_idx').on(table.organizationId),
    index('idx_assignment_driver_date').on(table.driverId, table.assignedDate),
    index('idx_assignment_truck_date').on(table.truckId, table.assignedDate),
    index('idx_assignment_date_status').on(table.assignedDate, table.status),
    index('idx_assignment_driver_status').on(table.driverId, table.status),
  ],
);
