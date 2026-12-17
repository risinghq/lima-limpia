import { z } from '@hono/zod-openapi';

export const CitizenTruckStatusSchema = z
  .discriminatedUnion('status', [
    z.object({ status: z.literal('ON_THE_WAY'), etaMinutes: z.number(), truckId: z.string(), truckName: z.string() }),
    z.object({ status: z.literal('NEARBY'), truckId: z.string(), truckName: z.string() }),
    z.object({ status: z.literal('NOT_SCHEDULED'), message: z.string() }),
    z.object({ status: z.literal('LOCATION_NOT_SET'), message: z.string() }),
  ])
  .openapi('CitizenTruckStatus');
