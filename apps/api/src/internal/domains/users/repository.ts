import type { DatabaseInterface } from '@/internal/shared/database/database';
import { ValidationError } from '@/internal/shared/utils/errors';

import type { MemberRole, UserWithRole } from './models';
import { UserQueries } from './queries';

export class UserRepository {
  constructor(private readonly db: DatabaseInterface) {}

  async findOrganizationMember(userId: string, organizationId: string): Promise<UserWithRole | null> {
    const { rows } = await UserQueries.findOrganizationMember(userId, organizationId).execute(this.db.kysely);
    return rows[0] ?? null;
  }

  /**
   * Writes the profile and, when given, the password hash in one transaction, so a failed
   * step leaves nothing applied. A new password also revokes every session of the user.
   */
  async updateProfile(userId: string, name: string, email: string, passwordHash?: string): Promise<void> {
    await this.db.transaction(async (trx) => {
      await UserQueries.updateProfile(userId, name, email).execute(trx);
      if (!passwordHash) {
        return;
      }
      const result = await UserQueries.updateCredentialPassword(userId, passwordHash).execute(trx);
      if (Number(result.numAffectedRows ?? 0) === 0) {
        throw new ValidationError('User has no password sign-in to update');
      }
      await UserQueries.deleteSessions(userId).execute(trx);
    });
  }

  async findOrganizationMembers(organizationId: string): Promise<UserWithRole[]> {
    const { rows } = await UserQueries.findOrganizationMembers(organizationId).execute(this.db.kysely);
    return rows;
  }

  async findOrganizationMembersByRole(organizationId: string, role: MemberRole): Promise<UserWithRole[]> {
    const { rows } = await UserQueries.findOrganizationMembersByRole(organizationId, role).execute(this.db.kysely);
    return rows;
  }
}
