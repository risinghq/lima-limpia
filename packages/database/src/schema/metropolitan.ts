import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import { organization } from './auth.ts';

/**
 * Links a district municipality to the metropolitan municipality that oversees it. A metropolitan
 * municipality reads its districts' records and never writes them. An organization is
 * metropolitan when it has at least one linked district; a district belongs to one at most.
 */
export const metropolitanDistrict = pgTable(
  'metropolitan_district',
  {
    districtOrganizationId: text('district_organization_id')
      .primaryKey()
      .references(() => organization.id, { onDelete: 'cascade' }),
    metropolitanOrganizationId: text('metropolitan_organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    linkedAt: timestamp('linked_at').defaultNow().notNull(),
  },
  (table) => [
    check(
      'metropolitan_district_not_self',
      sql`${table.districtOrganizationId} <> ${table.metropolitanOrganizationId}`,
    ),
    index('metropolitan_district_metropolitan_idx').on(table.metropolitanOrganizationId),
  ],
);
