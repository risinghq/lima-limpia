import { Kysely, PostgresDialect, type Transaction } from 'kysely';
import { Pool, type QueryResultRow } from 'pg';

import type { DatabaseConfig } from '@/internal/shared/config/config';
import type { DB } from '@/internal/shared/database/schema';
import { instrumentPool } from '@/internal/shared/telemetry/server-timing';

export interface DatabaseInterface {
  query: <T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ) => Promise<{ rows: T[]; rowCount: number }>;
  getPool: () => Pool;
  kysely: Kysely<DB>;
  transaction: <T>(callback: (trx: Transaction<DB>) => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
}

export class Database implements DatabaseInterface {
  private readonly pool: Pool;
  readonly kysely: Kysely<DB>;

  constructor(config: DatabaseConfig) {
    this.pool = new Pool({
      connectionString: config.url,
      max: config.maxConnections,
      idleTimeoutMillis: config.idleTimeoutMs,
      connectionTimeoutMillis: config.connectionTimeoutMs,
      statement_timeout: config.statementTimeoutMs,
    });
    instrumentPool(this.pool);
    this.kysely = new Kysely<DB>({ dialect: new PostgresDialect({ pool: this.pool }) });
  }

  transaction<T>(callback: (trx: Transaction<DB>) => Promise<T>): Promise<T> {
    return this.kysely.transaction().execute(callback);
  }

  getPool(): Pool {
    return this.pool;
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<{ rows: T[]; rowCount: number }> {
    const result = await this.pool.query<T>(text, params);
    return {
      rows: result.rows,
      rowCount: result.rowCount ?? 0,
    };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
