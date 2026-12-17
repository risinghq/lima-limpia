import { z } from 'zod';

import { CommonSchemas } from '@/internal/shared/utils/validation';

export const UpdateLocationSchema = CommonSchemas.location;

export const LocationFixSchema = z.object({
  ...CommonSchemas.location.shape,
  speed: z.number().min(0).optional(),
  heading: z.number().min(0).max(360).optional(),
  recorded_at: z.iso.datetime({ offset: true }),
});

/** A phone queues fixes while it has no signal and sends them together once it reconnects. */
export const DriverLocationBatchSchema = z.object({
  points: z.array(LocationFixSchema).min(1).max(100),
});
