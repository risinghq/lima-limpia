import { doublePrecision, index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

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

/**
 * The kilometres of drivable street inside a district, from OpenStreetMap. A road shared by two
 * districts counts in each for the part that lies inside it. It is the street length a truck would
 * have to drive to serve the district once, which coverage planning divides by a truck's shift.
 */
export const districtStreetLength = pgTable('district_street_length', {
  organizationId: text('organization_id')
    .primaryKey()
    .references(() => organization.id, { onDelete: 'cascade' }),
  km: doublePrecision('km').notNull(),
  // The extract the lengths were measured from, so they can be refreshed.
  source: text('source').notNull(),
  updatedAt: timestamp('updated_at')
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});
