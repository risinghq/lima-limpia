import { sql } from 'kysely';

import type { Tenant } from '@/internal/shared/tenancy/tenant';

export const MunicipalityQueries = {
  // Ties go to the lower organization id so a point on a shared border always lands on the same municipality.
  findOrganizationCoveringPoint: (t: Tenant, point: { lat: number; lng: number }) => sql<{ organization_id: string }>`
    SELECT mb.organization_id
    FROM municipality_boundary mb
    WHERE ST_Covers(mb.area, ST_SetSRID(ST_MakePoint(${point.lng}, ${point.lat}), 4326)) AND ${t.filter('mb')}
    ORDER BY mb.organization_id ASC
    LIMIT 1
  `,
} as const;
