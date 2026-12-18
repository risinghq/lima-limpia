import { sql } from 'kysely';

import type { DatabaseInterface } from '@/internal/shared/database/database';

import type { District } from './models';

/**
 * Reads the link between a metropolitan municipality and its districts. The link table belongs to
 * no single tenant, so this is not a tenant repository; district rows are read through the tenant
 * repositories under a districts scope.
 */
export class MetropolitanRepository {
  constructor(private readonly db: DatabaseInterface) {}

  async findDistricts(metropolitanOrganizationId: string): Promise<District[]> {
    const { rows } = await sql<District>`
      SELECT o.id, o.name, o.slug
      FROM metropolitan_district md
      JOIN organization o ON o.id = md.district_organization_id
      WHERE md.metropolitan_organization_id = ${metropolitanOrganizationId}
      ORDER BY o.name, o.id
    `.execute(this.db.kysely);
    return rows;
  }
}
