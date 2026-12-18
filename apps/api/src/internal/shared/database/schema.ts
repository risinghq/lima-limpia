import type * as schema from '@lima-garbage/database';
import type { ColumnType } from 'kysely';

type AnyTable = { _: { name: string; columns: Record<string, unknown> } };

type KyselyColumn<C> = C extends { _: { data: infer Data; notNull: infer NotNull; hasDefault: infer HasDefault } }
  ? ColumnType<
      NotNull extends true ? Data : Data | null,
      HasDefault extends true ? Data | undefined : NotNull extends true ? Data : Data | null,
      NotNull extends true ? Data : Data | null
    >
  : never;

type KyselyTable<T extends AnyTable> = {
  [
    K in keyof T['_']['columns'] as T['_']['columns'][K] extends { _: { name: infer N extends string } } ? N : never
  ]: KyselyColumn<T['_']['columns'][K]>;
};

type TableName<T> = T extends { _: { name: infer N extends string } } ? N : never;

type Tables = {
  [
    K in keyof typeof schema as (typeof schema)[K] extends AnyTable ? TableName<(typeof schema)[K]> : never
  ]: (typeof schema)[K] extends AnyTable ? KyselyTable<(typeof schema)[K]> : never;
};

/** Kysely's view of the tables Drizzle defines, so the schema stays the one source of column names and types. */
export type DB = Tables;
