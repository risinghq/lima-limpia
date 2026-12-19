import { z } from '@hono/zod-openapi';

import { CoordinateSchema } from '@/internal/shared/utils/openapi';

const ScheduleSchema = z.object({
  day_of_week: z.number().int().openapi({ description: '0 is Sunday' }),
  start_time: z.string().openapi({ description: 'Lima local time, HH:MM' }),
});

export const PublicRouteSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    estimated_duration_minutes: z.number().int(),
    municipality_id: z.string(),
    municipality_name: z.string(),
    schedules: z.array(ScheduleSchema),
  })
  .openapi('PublicRoute');

export const PublicRouteDetailSchema = PublicRouteSchema.extend({
  path: z.array(CoordinateSchema).openapi({ description: 'The line the truck drives, in order' }),
  stops: z.array(
    z.object({
      sequence_order: z.number().int(),
      lat: z.number(),
      lng: z.number(),
      street_name: z.string().nullable(),
    }),
  ),
}).openapi('PublicRouteDetail');

export const PublicDistrictSchema = z
  .object({
    municipality_id: z.string(),
    municipality_name: z.string(),
    area: z
      .object({ type: z.literal('MultiPolygon'), coordinates: z.array(z.unknown()) })
      .openapi({ description: 'GeoJSON limit of the district, simplified for drawing' }),
  })
  .openapi('PublicDistrict');

export const PublicPositionSchema = z
  .object({
    route_id: z.string(),
    truck_id: z.string(),
    truck_name: z.string(),
    lat: z.number(),
    lng: z.number(),
    heading: z.number().nullable(),
    speed: z.number().nullable(),
    recorded_at: z.iso.datetime(),
    progress: z.number().openapi({ description: 'Position along the route path, from 0 at the start to 1 at the end' }),
    expected_lat: z.number().openapi({ description: 'Latitude where the plan puts the truck now' }),
    expected_lng: z.number().openapi({ description: 'Longitude where the plan puts the truck now' }),
    minutes_behind: z.number().openapi({ description: 'Minutes the truck trails the plan; negative when it is ahead' }),
  })
  .openapi('PublicPosition');

export const SilentTruckSchema = z
  .object({
    route_id: z.string(),
    truck_id: z.string(),
    truck_name: z.string(),
    last_seen_at: z.iso.datetime().nullable().openapi({ description: 'Last fix of this run; null when it sent none' }),
  })
  .openapi('SilentTruck');

const ArrivalBase = {
  route_id: z.string(),
  route_name: z.string(),
  municipality_name: z.string(),
  distance_m: z.number().int().openapi({ description: 'Distance from the point to the route path' }),
};

export const ArrivalSchema = z
  .discriminatedUnion('status', [
    z.object({
      ...ArrivalBase,
      status: z.literal('approaching'),
      truck_id: z.string(),
      truck_name: z.string(),
      eta_minutes: z.number().int(),
    }),
    z.object({ ...ArrivalBase, status: z.literal('passed') }),
    z.object({ ...ArrivalBase, status: z.literal('scheduled'), next_pass_at: z.iso.datetime() }),
    z.object({ ...ArrivalBase, status: z.literal('unscheduled') }),
  ])
  .openapi('Arrival');

export const ArrivalsQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});
