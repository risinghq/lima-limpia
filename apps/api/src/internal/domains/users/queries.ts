import { sql } from 'kysely';

import type { MemberRole, UserWithRole } from './models';

export const UserQueries = {
  findOrganizationMember: (userId: string, organizationId: string) => sql<UserWithRole>`
    SELECT u.id, u.name, u.email, u."createdAt", m.role
    FROM member m
    JOIN "user" u ON u.id = m."userId"
    WHERE m."userId" = ${userId} AND m."organizationId" = ${organizationId}
  `,
  findOrganizationMembersByRole: (organizationId: string, role: MemberRole) => sql<UserWithRole>`
    SELECT u.id, u.name, u.email, u."createdAt", m.role
    FROM member m
    JOIN "user" u ON u.id = m."userId"
    WHERE m."organizationId" = ${organizationId} AND m.role = ${role}
    ORDER BY u.name
  `,
  findOrganizationMembers: (organizationId: string) => sql<UserWithRole>`
    SELECT u.id, u.name, u.email, u."createdAt", m.role
    FROM member m
    JOIN "user" u ON u.id = m."userId"
    WHERE m."organizationId" = ${organizationId}
    ORDER BY m.role, u.name
  `,
  updateProfile: (userId: string, name: string, email: string) => sql`
    UPDATE "user" SET name = ${name}, email = ${email}, "updatedAt" = NOW()
    WHERE id = ${userId}
  `,
  updateCredentialPassword: (userId: string, passwordHash: string) => sql`
    UPDATE account SET password = ${passwordHash}, "updatedAt" = NOW()
    WHERE "userId" = ${userId} AND "providerId" = 'credential'
  `,
  deleteSessions: (userId: string) => sql`
    DELETE FROM session WHERE "userId" = ${userId}
  `,
};
