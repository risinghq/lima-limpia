import { z } from 'zod';

import { citizenIssueTypes } from './labels';

const MIN_LATITUDE = -90;
const MAX_LATITUDE = 90;
const MIN_LONGITUDE = -180;
const MAX_LONGITUDE = 180;
const MIN_DESCRIPTION_LENGTH = 10;

export const createIssueSchema = z.object({
  type: z.enum(citizenIssueTypes, { error: 'Elige el tipo de incidencia.' }),
  description: z.string().min(MIN_DESCRIPTION_LENGTH, 'La descripción debe tener al menos 10 caracteres.'),
  lat: z.coerce.number().min(MIN_LATITUDE).max(MAX_LATITUDE),
  lng: z.coerce.number().min(MIN_LONGITUDE).max(MAX_LONGITUDE),
});

export type CreateIssueSchema = z.infer<typeof createIssueSchema>;
