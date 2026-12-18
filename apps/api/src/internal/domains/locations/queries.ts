import { sql } from 'kysely';

import type { Tenant } from '@/internal/shared/tenancy/tenant';

import type { LocationFix } from './models';

export const LocationQueries = {
  // The share lock holds off a concurrent completion of the assignment until the location is written.
  lockActiveAssignmentByDriverId: (t: Tenant, driverId: string) => sql<{ id: string; truck_id: string }>`
    SELECT ra.id, ra.truck_id FROM route_assignment ra
    WHERE ra.driver_id = ${driverId} AND ra.status = 'active' AND ${t.filter('ra')}
    LIMIT 1
    FOR SHARE OF ra
  `,
  // A device clock ahead of the server is clamped to NOW(), so a wrong clock cannot pin the row.
  upsertTruckCurrentLocation: (t: Tenant, truckId: string, assignmentId: string, latest: LocationFix) => sql`
    INSERT INTO truck_current_location (truck_id, organization_id, route_assignment_id, lat, lng, speed, heading, recorded_at, updated_at)
    VALUES (${truckId}, ${t.organizationId()}, ${assignmentId}, ${latest.lat}, ${latest.lng}, ${latest.speed ?? null}, ${latest.heading ?? null}, LEAST(${latest.recorded_at}::timestamptz, NOW()), NOW())
    ON CONFLICT (truck_id) DO UPDATE SET
      route_assignment_id = EXCLUDED.route_assignment_id,
      lat = EXCLUDED.lat,
      lng = EXCLUDED.lng,
      speed = EXCLUDED.speed,
      heading = EXCLUDED.heading,
      recorded_at = EXCLUDED.recorded_at,
      updated_at = NOW()
    WHERE truck_current_location.recorded_at < EXCLUDED.recorded_at
  `,
  createTruckLocationHistory: (t: Tenant, truckId: string, assignmentId: string, fixes: LocationFix[]) => sql`
    INSERT INTO truck_location_history (id, organization_id, truck_id, route_assignment_id, lat, lng, speed, heading, recorded_at)
    SELECT gen_random_uuid(), ${t.organizationId()}, ${truckId}, ${assignmentId}, p.lat, p.lng, p.speed, p.heading, LEAST(p.recorded_at, NOW())
    FROM unnest(
      ${fixes.map((fix) => fix.lat)}::float8[],
      ${fixes.map((fix) => fix.lng)}::float8[],
      ${fixes.map((fix) => fix.speed ?? null)}::float8[],
      ${fixes.map((fix) => fix.heading ?? null)}::float8[],
      ${fixes.map((fix) => fix.recorded_at)}::timestamptz[]
    ) AS p(lat, lng, speed, heading, recorded_at)
  `,
} as const;
