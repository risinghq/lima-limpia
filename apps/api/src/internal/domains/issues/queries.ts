import { sql } from 'kysely';

import type { Tenant } from '@/internal/shared/tenancy/tenant';

import type {
  CitizenIssueReport,
  CreateCitizenIssueRequest,
  CreateDriverIssueRequest,
  IssueReportSummary,
} from './models';

export const IssueQueries = {
  createCitizenIssue: (t: Tenant, userId: string, data: CreateCitizenIssueRequest) => sql<{ id: string }>`
    INSERT INTO citizen_issue_report (id, organization_id, user_id, type, description, photo_url, lat, lng)
    VALUES (gen_random_uuid(), ${t.organizationId()}, ${userId}, ${data.type}, ${data.description}, ${data.photo_url}, ${data.lat}, ${data.lng})
    RETURNING id
  `,
  findCitizenIssuesByUserId: (t: Tenant, userId: string) => sql<CitizenIssueReport>`
    SELECT c.* FROM citizen_issue_report c
    WHERE c.user_id = ${userId} AND ${t.filter('c')}
    ORDER BY c.created_at DESC
  `,
  createDriverIssue: (t: Tenant, driverId: string, assignmentId: string, data: CreateDriverIssueRequest) => sql<{
    id: string;
  }>`
    INSERT INTO driver_issue_report (id, organization_id, driver_id, route_assignment_id, type, notes, lat, lng)
    VALUES (gen_random_uuid(), ${t.organizationId()}, ${driverId}, ${assignmentId}, ${data.type}, ${data.notes}, ${data.lat}, ${data.lng})
    RETURNING id
  `,
  findAllOpen: (t: Tenant) => sql<IssueReportSummary>`
    (
      SELECT 'driver' as source, d.id, d.type, d.status, d.created_at, d.notes as description, d.lat, d.lng
      FROM driver_issue_report d
      WHERE d.status = 'open' AND ${t.filter('d')}
    )
    UNION ALL
    (
      SELECT 'citizen' as source, c.id, c.type, c.status, c.created_at, c.description, c.lat, c.lng
      FROM citizen_issue_report c
      WHERE c.status = 'open' AND ${t.filter('c')}
    )
    ORDER BY created_at DESC
    LIMIT 200
  `,
} as const;
