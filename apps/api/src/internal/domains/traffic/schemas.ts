import { z } from '@hono/zod-openapi';

export const HourFactorSchema = z
  .object({
    day_of_week: z.number().int().openapi({ description: 'Sunday is 0' }),
    hour: z.number().int().openapi({ description: 'Lima local hour, 0 to 23' }),
    factor: z.number().openapi({ description: 'Real driving time over free-flow driving time' }),
    runs: z.number().int().openapi({ description: 'Completed runs of the last 90 days that started in this hour' }),
    source: z.enum(['default', 'blended']).openapi({
      description: 'Blended when completed runs in this hour corrected the Lima default',
    }),
  })
  .openapi('TrafficHourFactor');

export const DayPlanSchema = z
  .object({
    day_of_week: z.number().int(),
    scheduled_start: z.string().openapi({ description: 'Lima local time, HH:MM' }),
    expected_minutes: z.number().int().openapi({ description: 'Run time when it starts as scheduled' }),
    best_start: z
      .string()
      .openapi({ description: 'The scheduled start, or an earlier or later one that saves a minute or more' }),
    best_minutes: z.number().int(),
    saving_minutes: z.number().int(),
  })
  .openapi('TrafficDayPlan');

export const RouteTrafficSchema = z
  .object({
    route_id: z.string(),
    route_name: z.string(),
    free_flow_minutes: z.number().int().openapi({ description: "The route's estimated duration, without traffic" }),
    days: z.array(DayPlanSchema),
  })
  .openapi('RouteTraffic');
