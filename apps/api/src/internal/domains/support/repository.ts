import { PlatformRoles } from '@lima-garbage/database';

import type { DatabaseInterface } from '@/internal/shared/database/database';

import type { AuditEntry, Citizen, ImpersonationTarget, Organization } from './models';
import { SupportQueries } from './queries';

/**
 * Municipality-independent reads for the support role, and the audit trail. It reads the
 * organization, user, member and session tables only, and never a tenant table: municipality data
 * is read through the tenant repositories under an explicit organization scope.
 */
export class SupportRepository {
  constructor(private readonly db: DatabaseInterface) {}

  async findOrganizations(): Promise<Organization[]> {
    const { rows } = await SupportQueries.findOrganizations().execute(this.db.kysely);
    return rows;
  }

  async findOrganization(organizationId: string): Promise<Organization | null> {
    const { rows } = await SupportQueries.findOrganization(organizationId).execute(this.db.kysely);
    return rows[0] ?? null;
  }

  async findImpersonationTarget(userId: string): Promise<ImpersonationTarget | null> {
    const { rows } = await SupportQueries.findUser(userId).execute(this.db.kysely);
    return rows[0] ?? null;
  }

  async findMembershipOrganizationIds(userId: string): Promise<string[]> {
    const { rows } = await SupportQueries.findMembershipOrganizationIds(userId).execute(this.db.kysely);
    return rows.map((row) => row.id);
  }

  /** Users with no municipality, matched on the exact email. */
  async findCitizensByEmail(email: string): Promise<Citizen[]> {
    const { rows } = await SupportQueries.findCitizensByEmail(email, PlatformRoles.SUPPORT).execute(this.db.kysely);
    return rows;
  }

  /** Read from the database on every request, so a revoked support user loses access at once. */
  async isSupportUser(userId: string): Promise<boolean> {
    const { rows } = await SupportQueries.isSupportUser(userId, PlatformRoles.SUPPORT).execute(this.db.kysely);
    return rows.length > 0;
  }

  /** The municipality an impersonated session opened in, or null when it has no start row. */
  async findImpersonationStart(sessionId: string): Promise<{ organizationId: string | null } | null> {
    const { rows } = await SupportQueries.findImpersonationStart(sessionId).execute(this.db.kysely);
    return rows[0] ?? null;
  }

  /** Point the new impersonated session at its municipality and record the start, or do neither. */
  async startImpersonation(entry: AuditEntry): Promise<void> {
    await this.db.transaction(async (trx) => {
      if (entry.organizationId) {
        await SupportQueries.setSessionOrganization(entry.sessionId, entry.organizationId).execute(trx);
      }
      await SupportQueries.insertAudit(entry).execute(trx);
    });
  }

  async deleteSession(sessionId: string): Promise<void> {
    await SupportQueries.deleteSession(sessionId).execute(this.db.kysely);
  }

  /** Returns the row id, so the response status can be recorded once the request has run. */
  async insertAudit(entry: AuditEntry): Promise<string> {
    const { rows } = await SupportQueries.insertAudit(entry).execute(this.db.kysely);
    const [row] = rows;
    if (!row) {
      throw new Error('The audit row was not written.');
    }
    return row.id;
  }

  async recordStatus(auditId: string, statusCode: number): Promise<void> {
    await SupportQueries.recordAuditStatus(auditId, statusCode).execute(this.db.kysely);
  }
}
