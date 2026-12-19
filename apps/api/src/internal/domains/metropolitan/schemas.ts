import { z } from '@hono/zod-openapi';

import { Counts, HotspotSchema } from '../findings/schemas';

export const DistrictSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
  })
  .openapi('District');

export const DistrictScoreSchema = DistrictSchema.extend({
  routes: z.number().int().openapi({ description: 'Routes that had a planned or completed run in the window' }),
  ...Counts,
  open_reports: z.number().int().openapi({ description: 'Citizen and driver reports not yet resolved, as of now' }),
  median_days_to_resolve: z.number().nullable().openapi({
    description: 'Median days to resolve the driver reports resolved in the window; null when none were',
  }),
  on_time_share: z.number().min(0).max(1).nullable().openapi({
    description:
      'Share of completed runs whose median stop arrival was within 15 minutes of plan; null without arrivals',
  }),
}).openapi('DistrictScore');

export const MetropolitanScorecardSchema = z
  .object({
    from: z.string().openapi({ description: 'First day of the window, YYYY-MM-DD' }),
    to: z.string().openapi({ description: 'Last day of the window, YYYY-MM-DD' }),
    totals: z.object(Counts),
    districts: z
      .array(DistrictScoreSchema)
      .openapi({ description: 'Worst served first; districts with no run in the window last' }),
    hotspots: z.array(HotspotSchema).openapi({ description: 'Clusters of citizen reports across every district' }),
  })
  .openapi('MetropolitanScorecard');

export const CoverageQuerySchema = z.object({
  visits_per_week: z.coerce
    .number()
    .int()
    .min(1)
    .max(7)
    .default(3)
    .openapi({ description: 'How many times a week every street is passed' }),
  shifts_per_truck_per_week: z.coerce
    .number()
    .int()
    .min(1)
    .max(7)
    .default(6)
    .openapi({ description: 'How many routes one truck drives in a week' }),
  km_per_shift: z.coerce
    .number()
    .positive()
    .optional()
    .openapi({ description: 'Kilometres one shift covers. Defaults to the mean length of the active routes' }),
});

const nullableCount = z.number().int().nullable();

export const CoveragePlanSchema = z
  .object({
    assumptions: z.object({
      visits_per_week: z.number().int(),
      shifts_per_truck_per_week: z.number().int(),
      km_per_shift: z.number().nullable().openapi({ description: 'Null when no active route exists to measure' }),
    }),
    totals: z.object({
      street_km: z.number(),
      weekly_route_km: z.number(),
      trucks: z.number().int(),
      trucks_needed: nullableCount,
      districts_without_streets: z.number().int().openapi({ description: 'Districts left out of the street total' }),
    }),
    scenarios: z
      .array(z.object({ visits_per_week: z.number().int(), trucks_needed: nullableCount }))
      .openapi({ description: 'Trucks the city needs at other visit counts, other assumptions unchanged' }),
    districts: z
      .array(
        DistrictSchema.extend({
          street_km: z.number().nullable(),
          weekly_route_km: z.number(),
          covered_share: z.number().nullable().openapi({ description: 'Share of the weekly street demand, 0 to 1' }),
          trucks: z.number().int(),
          trucks_needed: nullableCount,
          truck_gap: nullableCount.openapi({ description: 'Trucks needed minus trucks held' }),
        }),
      )
      .openapi({ description: 'Largest truck gap first' }),
  })
  .openapi('CoveragePlan');
