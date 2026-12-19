import { doublePrecision, foreignKey, index, pgEnum, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

import { member, organization, user } from './auth.ts';
import { routeAssignment } from './routes.ts';

export const deviceTypeEnum = pgEnum('device_type', ['ios', 'android']);

export const dispatchMessage = pgTable(
  'dispatch_message',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'restrict' }),
    senderId: text('sender_id').notNull(),
    recipientId: text('recipient_id').notNull(),
    content: text('content').notNull(),
    readAt: timestamp('read_at'),
    sentAt: timestamp('sent_at').defaultNow().notNull(),
  },
  (table) => [
    // Dispatch is staff to staff: both ends must be members of the message's organization.
    foreignKey({
      name: 'dispatch_message_sender_member_fk',
      columns: [table.senderId, table.organizationId],
      foreignColumns: [member.userId, member.organizationId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'dispatch_message_recipient_member_fk',
      columns: [table.recipientId, table.organizationId],
      foreignColumns: [member.userId, member.organizationId],
    }).onDelete('cascade'),
    index('dispatch_message_organization_idx').on(table.organizationId),
    index('dispatch_message_recipient_sent_idx').on(table.recipientId, table.sentAt),
  ],
);

export const pushNotificationToken = pgTable(
  'push_notification_token',
  {
    token: text('token').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    deviceType: deviceTypeEnum('device_type').notNull(),
    lastUsedAt: timestamp('last_used_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('push_notification_token_user_idx').on(table.userId)],
);

// One row per citizen alerted for one run of a route. The primary key makes the alert fire once
// per run however many fixes arrive inside the ten-minute window.
export const arrivalAlert = pgTable(
  'arrival_alert',
  {
    routeAssignmentId: text('route_assignment_id')
      .notNull()
      .references(() => routeAssignment.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    sentAt: timestamp('sent_at').defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.routeAssignmentId, table.userId] })],
);

// One row per late run. The primary key opens a delay once however many fixes arrive while the
// truck stays behind plan; `resolvedAt` is set when it catches up.
export const routeDelay = pgTable('route_delay', {
  routeAssignmentId: text('route_assignment_id')
    .primaryKey()
    .references(() => routeAssignment.id, { onDelete: 'cascade' }),
  openedAt: timestamp('opened_at').defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at'),
  peakMinutesBehind: doublePrecision('peak_minutes_behind').notNull(),
});
