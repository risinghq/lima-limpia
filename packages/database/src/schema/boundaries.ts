import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import { organization } from './auth.ts';
import { geometry } from './geometry.ts';

/** The district a municipality serves. A citizen report goes to the municipality whose area covers it. */
export const municipalityBoundary = pgTable(
  'municipality_boundary',
  {
    organizationId: text('organization_id')
      .primaryKey()
      .references(() => organization.id, { onDelete: 'cascade' }),
    area: geometry('area', 'MultiPolygon').notNull(),
    // Where the polygon came from, such as an OpenStreetMap relation, so it can be refreshed.
    source: text('source').notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [index('municipality_boundary_area_idx').using('gist', table.area)],
);
