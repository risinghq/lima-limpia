import { BaseRepository } from '@/internal/shared/repository/base-repository';

import type { District } from './models';

const findDistricts = `
  SELECT o.id, o.name, o.slug
  FROM metropolitan_district md
  JOIN organization o ON o.id = md.district_organization_id
  WHERE md.metropolitan_organization_id = $1
  ORDER BY o.name, o.id
`;

/**
 * Reads the link between a metropolitan municipality and its districts. The link table belongs to
 * no single tenant, so this is not a tenant repository; district rows are read through the tenant
 * repositories under a districts scope.
 */
export class MetropolitanRepository extends BaseRepository {
  findDistricts(metropolitanOrganizationId: string): Promise<District[]> {
    return this.executeQuery<District>(findDistricts, [metropolitanOrganizationId]);
  }
}
