import { sql } from 'kysely';

import type { AuditEntry, Citizen, ImpersonationTarget, Organization } from './models';

export const SupportQueries = {
  findOrganizations: () => sql<Organization>`
    SELECT id, name, slug, "createdAt"
    FROM organization
    ORDER BY name
  `,
  findOrganization: (organizationId: string) => sql<Organization>`
    SELECT id, name, slug, "createdAt"
    FROM organization
    WHERE id = ${organizationId}
  `,
  findUser: (userId: string) => sql<ImpersonationTarget>`
    SELECT id, role, COALESCE(banned, false) AS banned
    FROM "user"
    WHERE id = ${userId}
  `,
  findMembershipOrganizationIds: (userId: string) => sql<{ id: string }>`
    SELECT "organizationId" AS id
    FROM member
    WHERE "userId" = ${userId}
  `,
  findCitizensByEmail: (email: string, supportRole: string) => sql<Citizen>`
    SELECT u.id, u.name, u.email, u."createdAt"
    FROM "user" u
    WHERE u.email = lower(${email}::text)
      AND u.role <> ${supportRole}
      AND NOT EXISTS (SELECT 1 FROM member m WHERE m."userId" = u.id)
  `,
  isSupportUser: (userId: string, supportRole: string) => sql`
    SELECT 1 FROM "user" WHERE id = ${userId} AND role = ${supportRole}
  `,
  findImpersonationStart: (sessionId: string) => sql<{ organizationId: string | null }>`
    SELECT organization_id AS "organizationId"
    FROM support_audit
    WHERE session_id = ${sessionId} AND action = 'impersonation.start'
  `,
  setSessionOrganization: (sessionId: string, organizationId: string) => sql`
    UPDATE session SET "activeOrganizationId" = ${organizationId} WHERE id = ${sessionId}
  `,
  deleteSession: (sessionId: string) => sql`
    DELETE FROM session WHERE id = ${sessionId}
  `,
  insertAudit: (entry: AuditEntry) => sql<{ id: string }>`
    INSERT INTO support_audit
      (action, impersonator_id, impersonated_user_id, organization_id, session_id, method, path)
    VALUES (
      ${entry.action}, ${entry.impersonatorId}, ${entry.impersonatedUserId}, ${entry.organizationId},
      ${entry.sessionId}, ${entry.method ?? null}, ${entry.path ?? null}
    )
    RETURNING id
  `,
  recordAuditStatus: (auditId: string, statusCode: number) => sql`
    UPDATE support_audit SET status_code = ${statusCode}::int WHERE id = ${auditId}
  `,
};
