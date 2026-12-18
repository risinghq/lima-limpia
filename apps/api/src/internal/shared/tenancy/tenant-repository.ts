import type { RawBuilder } from 'kysely';

import type { DatabaseInterface } from '@/internal/shared/database/database';

import type { Scope, WriteScope } from './scope';
import { Tenant, type TenantResult } from './tenant';

export type { TenantResult } from './tenant';

/** A statement written against a tenant: it takes the scope's filter or owner from the tenant. */
export type TenantStatement<R> = (tenant: Tenant) => RawBuilder<R>;

/** Statements run inside one transaction, still bound to the scope the transaction was opened with. */
export interface TenantTransaction {
  read: <R>(statement: TenantStatement<R>) => Promise<TenantResult<R>>;
  write: <R>(statement: TenantStatement<R>) => Promise<TenantResult<R>>;
}

/**
 * Base for repositories of tenant tables. It has no raw query method: a statement runs only as a
 * {@link TenantStatement} together with a scope, and it fails unless it used the tenant's filter or
 * owner, so a repository method cannot forget the tenant filter.
 */
export abstract class TenantRepository {
  protected readonly db: DatabaseInterface;

  constructor(db: DatabaseInterface) {
    this.db = db;
  }

  protected read<R>(scope: Scope, statement: TenantStatement<R>): Promise<TenantResult<R>> {
    const tenant = new Tenant(this.db.kysely, scope);
    return tenant.run(statement(tenant));
  }

  protected async readOne<R>(scope: Scope, statement: TenantStatement<R>): Promise<R | null> {
    const { rows } = await this.read(scope, statement);
    return rows[0] ?? null;
  }

  protected write<R>(scope: WriteScope, statement: TenantStatement<R>): Promise<TenantResult<R>> {
    return this.read(scope, statement);
  }

  protected transaction<T>(scope: WriteScope, callback: (tx: TenantTransaction) => Promise<T>): Promise<T> {
    return this.db.transaction((trx) => {
      const run = <R>(statement: TenantStatement<R>) => {
        const tenant = new Tenant(trx, scope);
        return tenant.run(statement(tenant));
      };
      return callback({ read: run, write: run });
    });
  }
}
