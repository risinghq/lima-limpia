import { tenantQuery } from '@/internal/shared/tenancy/tenant-query';

export const LocationQueries = {
  // The share lock holds off a concurrent completion of the assignment until the location is written.
  lockActiveAssignmentByDriverId: tenantQuery(`
    SELECT ra.id, ra.truck_id FROM route_assignment ra
    WHERE ra.driver_id = $1 AND ra.status = 'active' AND {{scope:ra}}
    LIMIT 1
    FOR SHARE OF ra
  `),
  // A device clock ahead of the server is clamped to NOW(), so a wrong clock cannot pin the row.
  upsertTruckCurrentLocation: tenantQuery(`
    INSERT INTO truck_current_location (truck_id, organization_id, route_assignment_id, lat, lng, speed, heading, recorded_at, updated_at)
    VALUES ($1, {{organization_id}}, $2, $3, $4, $5, $6, LEAST($7::timestamptz, NOW()), NOW())
    ON CONFLICT (truck_id) DO UPDATE SET
      route_assignment_id = EXCLUDED.route_assignment_id,
      lat = EXCLUDED.lat,
      lng = EXCLUDED.lng,
      speed = EXCLUDED.speed,
      heading = EXCLUDED.heading,
      recorded_at = EXCLUDED.recorded_at,
      updated_at = NOW()
    WHERE truck_current_location.recorded_at < EXCLUDED.recorded_at
  `),
  createTruckLocationHistory: tenantQuery(`
    INSERT INTO truck_location_history (id, organization_id, truck_id, route_assignment_id, lat, lng, speed, heading, recorded_at)
    SELECT gen_random_uuid(), {{organization_id}}, $1, $2, p.lat, p.lng, p.speed, p.heading, LEAST(p.recorded_at, NOW())
    FROM unnest($3::float8[], $4::float8[], $5::float8[], $6::float8[], $7::timestamptz[])
      AS p(lat, lng, speed, heading, recorded_at)
  `),
} as const;
