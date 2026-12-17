import { tenantQuery } from '@/internal/shared/tenancy/tenant-query';

export const MunicipalityQueries = {
  // Ties go to the lower organization id so a point on a shared border always lands on the same municipality.
  findOrganizationCoveringPoint: tenantQuery(`
    SELECT mb.organization_id
    FROM municipality_boundary mb
    WHERE ST_Covers(mb.area, ST_SetSRID(ST_MakePoint($2, $1), 4326)) AND {{scope:mb}}
    ORDER BY mb.organization_id ASC
    LIMIT 1
  `),
} as const;
