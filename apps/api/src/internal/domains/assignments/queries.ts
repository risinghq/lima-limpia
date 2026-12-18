import { sql } from 'kysely';

import type { Tenant } from '@/internal/shared/tenancy/tenant';

import type { AssignmentWithDetails, CreateAssignmentRequest, RouteAssignment } from './models';

export const AssignmentQueries = {
  // The composite foreign keys reject a route, truck or driver from another organization.
  create: (t: Tenant, data: CreateAssignmentRequest, assignedBy: string) => sql<RouteAssignment>`
    INSERT INTO route_assignment (id, organization_id, route_id, truck_id, driver_id, assigned_date, scheduled_start_time, scheduled_end_time, notes, assigned_by)
    VALUES (gen_random_uuid(), ${t.organizationId()}, ${data.route_id}, ${data.truck_id}, ${data.driver_id}, CURRENT_DATE, ${data.scheduled_start_time}, ${data.scheduled_end_time}, ${data.notes}, ${assignedBy})
    RETURNING *
  `,
  findCurrentByDriverId: (t: Tenant, driverId: string) => sql<AssignmentWithDetails>`
    SELECT ra.*, r.name as route_name, r.description as route_description, r.start_lat, r.start_lng, t.name as truck_name, t.license_plate
    FROM route_assignment ra
    JOIN route r ON ra.route_id = r.id
    JOIN truck t ON ra.truck_id = t.id
    WHERE ra.driver_id = ${driverId} AND ra.status IN ('scheduled', 'active') AND ${t.filter('ra')}
    ORDER BY ra.scheduled_start_time ASC
    LIMIT 1
  `,
  start: (t: Tenant, id: string, driverId: string) => sql<{ id: string }>`
    UPDATE route_assignment ra
    SET status = 'active', actual_start_time = NOW()
    WHERE ra.id = ${id} AND ra.driver_id = ${driverId} AND ra.status = 'scheduled' AND ${t.filter('ra')}
    RETURNING ra.id
  `,
  complete: (t: Tenant, id: string, driverId: string) => sql<{ id: string }>`
    UPDATE route_assignment ra
    SET status = 'completed', actual_end_time = NOW()
    WHERE ra.id = ${id} AND ra.driver_id = ${driverId} AND ra.status = 'active' AND ${t.filter('ra')}
    RETURNING ra.id
  `,
  findActiveByDriverId: (t: Tenant, driverId: string) => sql<{ id: string; truck_id: string }>`
    SELECT ra.id, ra.truck_id FROM route_assignment ra
    WHERE ra.driver_id = ${driverId} AND ra.status = 'active' AND ${t.filter('ra')}
    LIMIT 1
  `,
} as const;
