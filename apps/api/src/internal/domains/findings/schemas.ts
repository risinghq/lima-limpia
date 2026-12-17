import { z } from '@hono/zod-openapi';

import { CoordinateSchema } from '@/internal/shared/utils/openapi';

const Day = z.iso.date().openapi({ description: 'A Lima calendar day, YYYY-MM-DD' });

export const ScorecardQuerySchema = z.object({
  from: Day.optional().openapi({ description: 'First day, included. Defaults to six days before `to`' }),
  to: Day.optional().openapi({ description: 'Last day, included. Defaults to today in Lima' }),
});

const Window = {
  from: z.string().openapi({ description: 'First day of the window, YYYY-MM-DD' }),
  to: z.string().openapi({ description: 'Last day of the window, YYYY-MM-DD' }),
};

export const Counts = {
  planned_runs: z.number().int().openapi({ description: 'Runs the schedule or an assignment called for' }),
  completed_runs: z.number().int().openapi({ description: 'Runs completed and measured' }),
  served_runs: z.number().int().openapi({ description: 'Completed runs that covered at least 90% of the route' }),
  mean_coverage: z.number().nullable().openapi({ description: 'Mean share of the route covered, 0 to 1' }),
  missed_stops: z.number().int().openapi({ description: 'Stops the truck never reached on a completed run' }),
};

export const RouteScoreSchema = z
  .object({
    route_id: z.string(),
    organization_id: z.string().openapi({ description: 'The municipality that runs the route' }),
    name: z.string(),
    ...Counts,
    median_minutes_late: z
      .number()
      .nullable()
      .openapi({ description: 'Median minutes between the planned and actual arrival at a stop' }),
  })
  .openapi('RouteScore');

export const HotspotSchema = z
  .object({
    reports: z.number().int(),
    lat: z.number(),
    lng: z.number(),
    top_type: z.string().openapi({ description: 'The most common report type in the cluster' }),
  })
  .openapi('Hotspot');

export const ScorecardSchema = z
  .object({
    ...Window,
    totals: z.object(Counts),
    routes: z.array(RouteScoreSchema).openapi({ description: 'Worst served first' }),
    hotspots: z.array(HotspotSchema).openapi({ description: 'Clusters of citizen reports, largest first' }),
  })
  .openapi('Scorecard');

export const RouteRunsSchema = z
  .object({
    ...Window,
    id: z.string(),
    name: z.string(),
    path: z.array(CoordinateSchema),
    runs: z
      .array(
        z.object({
          assignment_id: z.string(),
          date: z.string(),
          coverage: z.number(),
          missed_path: z
            .array(z.array(CoordinateSchema))
            .openapi({ description: 'Sections of the route the truck did not drive' }),
        }),
      )
      .openapi({ description: 'Completed runs, newest first' }),
  })
  .openapi('RouteRuns');
