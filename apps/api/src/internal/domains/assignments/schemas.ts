import { z } from '@hono/zod-openapi';

import { CommonSchemas } from '@/internal/shared/utils/validation';

import { RouteWaypointSchema } from '../routes/schemas';

export const CreateAssignmentSchema = z.object({
  route_id: CommonSchemas.id,
  truck_id: CommonSchemas.id,
  driver_id: CommonSchemas.id,
  scheduled_start_time: CommonSchemas.timestamp,
  scheduled_end_time: CommonSchemas.timestamp,
  notes: CommonSchemas.description,
});

export const AssignmentStatusSchema = z.enum(['scheduled', 'active', 'completed', 'cancelled']);

export const RouteAssignmentSchema = z
  .object({
    id: z.string(),
    route_id: z.string(),
    truck_id: z.string(),
    driver_id: z.string(),
    assigned_date: z.iso.datetime(),
    scheduled_start_time: z.iso.datetime(),
    scheduled_end_time: z.iso.datetime(),
    status: AssignmentStatusSchema,
    actual_start_time: z.iso.datetime().nullish(),
    actual_end_time: z.iso.datetime().nullish(),
    notes: z.string().nullish(),
    assigned_by: z.string(),
  })
  .openapi('RouteAssignment');

export const AssignmentWithDetailsSchema = RouteAssignmentSchema.extend({
  route_name: z.string(),
  route_description: z.string().nullish(),
  start_lat: z.number(),
  start_lng: z.number(),
  truck_name: z.string(),
  license_plate: z.string(),
  waypoints: z.array(RouteWaypointSchema),
}).openapi('AssignmentWithDetails');
