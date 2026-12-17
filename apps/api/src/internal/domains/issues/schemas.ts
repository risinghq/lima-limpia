import { z } from '@hono/zod-openapi';

import { CommonSchemas } from '@/internal/shared/utils/validation';

const CitizenIssueTypeSchema = z.enum(['missed_collection', 'illegal_dumping', 'other']);

export const CreateCitizenIssueSchema = z.object({
  type: CitizenIssueTypeSchema,
  description: CommonSchemas.description,
  photo_url: z.url().optional(),
  ...CommonSchemas.location.shape,
});

const DriverIssueTypeSchema = z.enum(['mechanical_failure', 'road_blocked', 'truck_full', 'other']);
const IssueStatusSchema = z.enum(['open', 'in_progress', 'resolved']);

export const CreateDriverIssueSchema = z.object({
  type: DriverIssueTypeSchema,
  notes: CommonSchemas.description,
  ...CommonSchemas.location.shape,
});

// Admin-created issues are stored as citizen issue reports, so they share the same type enum.
export const CreateAdminIssueSchema = z.object({
  type: CitizenIssueTypeSchema,
  description: CommonSchemas.description,
  ...CommonSchemas.location.shape,
});

export const CitizenIssueReportSchema = z
  .object({
    id: z.string(),
    user_id: z.string(),
    type: CitizenIssueTypeSchema,
    status: IssueStatusSchema,
    description: z.string().nullish(),
    photo_url: z.string().nullish(),
    lat: z.number(),
    lng: z.number(),
    created_at: z.iso.datetime(),
  })
  .openapi('CitizenIssueReport');

export const IssueReportSummarySchema = z
  .object({
    source: z.enum(['driver', 'citizen']),
    id: z.string(),
    type: z.union([CitizenIssueTypeSchema, DriverIssueTypeSchema]),
    status: IssueStatusSchema,
    created_at: z.iso.datetime(),
    description: z.string().nullish(),
    lat: z.number(),
    lng: z.number(),
  })
  .openapi('IssueReportSummary');

export type CreateCitizenIssueRequest = z.infer<typeof CreateCitizenIssueSchema>;
export type CreateDriverIssueRequest = z.infer<typeof CreateDriverIssueSchema>;
