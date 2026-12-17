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
