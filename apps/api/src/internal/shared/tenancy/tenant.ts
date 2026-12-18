import { type Kysely, type RawBuilder, sql } from 'kysely';

import type { DB } from '@/internal/shared/database/schema';

import type { Scope } from './scope';

export interface TenantResult<R> {
  rows: R[];
  count: number;
}

/**
 * A scope bound to a Kysely executor. A statement on a tenant table takes its organization filter
 * from {@link Tenant.filter} and its owner from {@link Tenant.organizationId}. A statement that
 * calls neither does not run, so a repository method cannot forget the tenant filter.
 */
export class Tenant {
  private used = false;

  constructor(
    readonly db: Kysely<DB>,
    readonly scope: Scope,
  ) {}

  /** The organization filter on `alias`, for a WHERE or JOIN condition. */
  filter(alias: string): RawBuilder<boolean> {
    this.used = true;
    const column = sql.ref(`${alias}.organization_id`);
    switch (this.scope.kind) {
      case 'organization':
        return sql<boolean>`${column} = ${this.scope.organizationId}`;
      case 'districts':
        return sql<boolean>`${column} = ANY(${this.scope.organizationIds}::text[])`;
      case 'all':
        return sql<boolean>`TRUE`;
      case 'unassigned':
        return sql<boolean>`${column} IS NULL`;
    }
  }

  /** The owning organization of a row being inserted. */
  organizationId(): RawBuilder<string | null> {
    this.used = true;
    switch (this.scope.kind) {
      case 'organization':
        return sql<string>`${this.scope.organizationId}`;
      case 'unassigned':
        return sql<null>`NULL`;
      case 'all':
        throw new Error('A row cannot be written into all organizations.');
      case 'districts':
        throw new Error('A row cannot be written into several districts at once.');
    }
  }

  /** Runs a `sql` statement that was built with this tenant's filter or organization. */
  async run<R>(query: RawBuilder<R>): Promise<TenantResult<R>> {
    this.assertScoped();
    const result = await query.execute(this.db);
    return { rows: result.rows, count: Number(result.numAffectedRows ?? result.rows.length) };
  }

  private assertScoped(): void {
    if (!this.used) {
      throw new Error('A tenant statement must use the tenant filter or organization.');
    }
    this.used = false;
  }
}
