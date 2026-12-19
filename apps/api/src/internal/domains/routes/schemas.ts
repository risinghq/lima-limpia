import { z } from '@hono/zod-openapi';

import { CoordinateSchema } from '@/internal/shared/utils/openapi';
import { CommonSchemas } from '@/internal/shared/utils/validation';

export const WaypointSchema = z.object({
  ...CommonSchemas.location.shape,
  sequence_order: z.number().int().min(1),
});

export const CreateRouteSchema = z
  .object({
    name: CommonSchemas.name,
    description: CommonSchemas.description,
    start_lat: z.number().min(-90).max(90),
    start_lng: z.number().min(-180).max(180),
    depot_lat: z.number().min(-90).max(90).optional(),
    depot_lng: z.number().min(-180).max(180).optional(),
    estimated_duration_minutes: z.number().int().positive().max(1440),
    waypoints: z.array(WaypointSchema).min(1).max(50),
    schedules: z
      .array(
        z.object({
          day_of_week: z.number().int().min(0).max(6),
          start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        }),
      )
      .max(7)
      .refine((schedules) => new Set(schedules.map((s) => s.day_of_week)).size === schedules.length, {
        message: 'One schedule per day',
      })
      .optional(),
  })
  .refine((route) => (route.depot_lat === undefined) === (route.depot_lng === undefined), {
    message: 'Send depot_lat and depot_lng together',
    path: ['depot_lat'],
  });

/** Both coordinates place the depot; both null clear it. */
export const SetDepotSchema = z
  .object({
    depot_lat: z.number().min(-90).max(90).nullable(),
    depot_lng: z.number().min(-180).max(180).nullable(),
  })
  .refine((depot) => (depot.depot_lat === null) === (depot.depot_lng === null), {
    message: 'Send depot_lat and depot_lng together',
    path: ['depot_lat'],
  });

export const RouteWaypointSchema = z
  .object({
    id: z.string(),
    route_id: z.string(),
    sequence_order: z.number().int(),
    lat: z.number(),
    lng: z.number(),
  })
  .openapi('RouteWaypoint');

export const RouteSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string().nullish(),
    start_lat: z.number(),
    start_lng: z.number(),
    depot_lat: z.number().nullable(),
    depot_lng: z.number().nullable(),
    estimated_duration_minutes: z.number().int(),
    status: z.enum(['active', 'inactive', 'draft']),
    created_by: z.string(),
  })
  .openapi('Route');

export const RouteWithDetailsSchema = RouteSchema.extend({
  created_by_name: z.string().nullish(),
  waypoint_count: z.number().int(),
  path: z.array(CoordinateSchema).openapi({ description: "The truck's road path. Only staff see it" }),
}).openapi('RouteWithDetails');
