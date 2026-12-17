import {
  boolean,
  customType,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { user } from './auth.ts';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });

// Photos live in the database so a deployment needs no object store. Clients shrink a photo to
// about 1280 px before upload, which keeps a row near 200 KB.
export const citizenPhoto = pgTable(
  'citizen_photo',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    contentType: text('content_type').notNull(),
    content: bytea('content').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('citizen_photo_user_idx').on(table.userId)],
);

export const citizenProfile = pgTable('citizen_profile', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  streetName: text('street_name'),
  reference: text('reference'),
  notificationsEnabled: boolean('notifications_enabled').default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at')
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const userEducationProgress = pgTable(
  'user_education_progress',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    contentId: text('content_id').notNull(),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
    score: integer('score'),
    timeSpentSeconds: integer('time_spent_seconds'),
  },
  (table) => [primaryKey({ columns: [table.userId, table.contentId] })],
);
