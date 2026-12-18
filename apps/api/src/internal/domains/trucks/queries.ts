import { sql } from 'kysely';

import type { Tenant } from '@/internal/shared/tenancy/tenant';

import type { Truck, TruckWithDetails } from './models';

export const TruckQueries = {
  findAllActiveWithDetails: (t: Tenant) => sql<TruckWithDetails>`
    SELECT
      t.*,
      tcl.lat,
      tcl.lng,
      tcl.recorded_at as location_updated_at,
      u.name as driver_name,
      ra.status as assignment_status
    FROM truck t
    LEFT JOIN truck_current_location tcl ON t.id = tcl.truck_id
    LEFT JOIN route_assignment ra ON t.id = ra.truck_id AND ra.status IN ('scheduled', 'active')
    LEFT JOIN "user" u ON ra.driver_id = u.id
    WHERE t.is_active = true AND ${t.filter('t')}
    ORDER BY t.created_at DESC
  `,
  create: (t: Tenant, name: string, licensePlate: string) => sql<Truck>`
    INSERT INTO truck (id, organization_id, name, license_plate)
    VALUES (gen_random_uuid(), ${t.organizationId()}, ${name}, ${licensePlate})
    RETURNING id, name, license_plate, is_active, created_at
  `,
  deactivate: (t: Tenant, id: string) => sql<{ id: string }>`
    UPDATE truck t SET is_active = false WHERE t.id = ${id} AND ${t.filter('t')} RETURNING t.id
  `,
} as const;
