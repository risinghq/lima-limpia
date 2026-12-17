import { zValidator } from '@hono/zod-validator';
import type { Context } from 'hono';
import { z } from 'zod';

import { validationError } from './response';

export const CommonSchemas = {
  id: z.union([z.uuid(), z.string().regex(/^[a-zA-Z0-9]{20,40}$/, 'Invalid ID format')]),

  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),

  name: z.string().min(3).max(100),
  description: z.string().max(500).optional(),

  timestamp: z.iso.datetime(),
} as const;

/** A request that fails its schema answers 400 with the same body as a thrown ZodError. */
export function rejectInvalid(result: { success: true } | { success: false; error: z.core.$ZodError }, c: Context) {
  if (!result.success) {
    const { formErrors, fieldErrors } = z.flattenError(result.error);
    return validationError(c, formErrors, fieldErrors as Record<string, string[]>);
  }
}

export const validateJson = <T extends z.ZodType>(schema: T) => zValidator('json', schema, rejectInvalid);
export const validateParam = <T extends z.ZodType>(schema: T) => zValidator('param', schema, rejectInvalid);
export const validateQuery = <T extends z.ZodType>(schema: T) => zValidator('query', schema, rejectInvalid);
