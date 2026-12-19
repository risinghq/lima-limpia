import { z } from '@hono/zod-openapi';

import { CoordinateSchema } from '@/internal/shared/utils/openapi';

export const PreviewRequestSchema = z
  .object({
    start: CoordinateSchema,
    waypoints: z.array(CoordinateSchema).min(1).max(48),
    depot: CoordinateSchema.optional(),
  })
  .openapi('RoutePlanPreviewRequest');

export const PreviewSchema = z
  .object({
    path: z.array(z.object({ lat: z.number(), lng: z.number() })).openapi({
      description: 'The street path through the points, in driving order',
    }),
    distance_m: z.number(),
    duration_s: z.number(),
    residents: z.number().int().openapi({ description: 'Residents who live within reach of the path' }),
    uncovered_residents: z
      .number()
      .int()
      .openapi({ description: 'Of those, residents no active route already serves' }),
    residents_per_km: z.number().openapi({ description: 'Uncovered residents served per kilometre driven' }),
    collection_points: z.number().int().openapi({ description: 'Drop-off points the route would get' }),
  })
  .openapi('RoutePlanPreview');

export const UncoveredAreaSchema = z
  .object({
    lat: z.number(),
    lng: z.number(),
    residents: z.number().int(),
  })
  .openapi('UncoveredArea');

export const UncoveredQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
