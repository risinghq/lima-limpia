import { z } from '@hono/zod-openapi';

import { CoordinateSchema } from '@/internal/shared/utils/openapi';
import { CommonSchemas } from '@/internal/shared/utils/validation';

const Status = z.enum(['pending', 'approved', 'rejected']).openapi('RouteProposalStatus');

export const CreateProposalSchema = z
  .object({ route_id: CommonSchemas.id.openapi({ description: 'The route whose stops to reorder' }) })
  .openapi('CreateRouteProposal');

export const ProposalQuerySchema = z.object({
  route_id: CommonSchemas.id.optional(),
  status: Status.optional(),
});

export const ProposalSummarySchema = z
  .object({
    id: z.string(),
    route_id: z.string(),
    route_name: z.string(),
    status: Status,
    current_distance_m: z.number().openapi({ description: 'Driving distance of the current stop order' }),
    current_duration_s: z.number().openapi({ description: 'Driving time of the current stop order' }),
    proposed_distance_m: z.number(),
    proposed_duration_s: z.number(),
    created_by: z.string(),
    decided_by: z.string().nullable(),
    decided_at: z.string().nullable(),
    created_at: z.string(),
  })
  .openapi('RouteProposalSummary');

export const ProposalStopSchema = z
  .object({
    id: z.string(),
    lat: z.number(),
    lng: z.number(),
    street_name: z.string().nullable(),
    current_order: z.number().int(),
    proposed_order: z
      .number()
      .int()
      .nullable()
      .openapi({ description: 'Null when the stop was added after the proposal' }),
    proposed_arrival_offset_minutes: z.number().int().nullable(),
  })
  .openapi('RouteProposalStop');

export const ProposalDetailSchema = ProposalSummarySchema.extend({
  current_path: z.array(CoordinateSchema).openapi({ description: 'The road path of the current order' }),
  proposed_path: z.array(CoordinateSchema).openapi({ description: 'The road path of the proposed order' }),
  stops: z.array(ProposalStopSchema),
}).openapi('RouteProposal');
