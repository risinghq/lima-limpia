import { z } from '@hono/zod-openapi';

import { CommonSchemas } from '@/internal/shared/utils/validation';

import { AssignmentStatusSchema } from '../assignments/schemas';

export const CreateTruckSchema = z.object({
  name: CommonSchemas.name.max(50),
  license_plate: z.string().min(6).max(10),
});

export const TruckSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    license_plate: z.string(),
    is_active: z.boolean(),
    created_at: z.iso.datetime(),
  })
  .openapi('Truck');

export const TruckWithDetailsSchema = TruckSchema.extend({
  organization_id: z.string().openapi({ description: 'The municipality that runs the truck' }),
  lat: z.number().nullish(),
  lng: z.number().nullish(),
  location_updated_at: z.iso.datetime().nullish(),
  assignment_status: AssignmentStatusSchema.nullish(),
  driver_name: z.string().nullish(),
}).openapi('TruckWithDetails');
