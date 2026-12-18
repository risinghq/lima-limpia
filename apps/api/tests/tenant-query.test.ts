import { describe, expect, test } from 'bun:test';

import {
  DummyDriver,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  type RawBuilder,
  sql,
} from 'kysely';

import type { DB } from '@/internal/shared/database/schema';
import { allOrganizations, districtsScope, organizationScope, unassignedScope } from '@/internal/shared/tenancy/scope';
import { Tenant } from '@/internal/shared/tenancy/tenant';

const db = new Kysely<DB>({
  dialect: {
    createAdapter: () => new PostgresAdapter(),
    createDriver: () => new DummyDriver(),
    createIntrospector: (kysely) => new PostgresIntrospector(kysely),
    createQueryCompiler: () => new PostgresQueryCompiler(),
  },
});

const compile = (query: RawBuilder<unknown>) => query.compile(db);

describe('Tenant filter', () => {
  const read = (tenant: Tenant) => sql`SELECT * FROM truck t WHERE t.is_active = ${true} AND ${tenant.filter('t')}`;

  test('binds the organization as a parameter after the caller parameters', () => {
    const { sql: text, parameters } = compile(read(new Tenant(db, organizationScope('org-1'))));

    expect(text).toBe('SELECT * FROM truck t WHERE t.is_active = $1 AND "t"."organization_id" = $2');
    expect(parameters).toEqual([true, 'org-1']);
  });

  test('reads every organization only when asked for all of them', () => {
    const { sql: text, parameters } = compile(read(new Tenant(db, allOrganizations)));

    expect(text).toBe('SELECT * FROM truck t WHERE t.is_active = $1 AND TRUE');
    expect(parameters).toEqual([true]);
  });

  test('an unassigned scope matches rows that no organization owns', () => {
    const { sql: text } = compile(read(new Tenant(db, unassignedScope)));

    expect(text).toBe('SELECT * FROM truck t WHERE t.is_active = $1 AND "t"."organization_id" IS NULL');
  });

  test('a districts scope binds its organizations as one array parameter', () => {
    const { sql: text, parameters } = compile(read(new Tenant(db, districtsScope(['org-1', 'org-2']))));

    expect(text).toBe('SELECT * FROM truck t WHERE t.is_active = $1 AND "t"."organization_id" = ANY($2::text[])');
    expect(parameters).toEqual([true, ['org-1', 'org-2']]);
  });
});

describe('Tenant organization id', () => {
  const insert = (tenant: Tenant) =>
    sql`INSERT INTO truck (id, organization_id) VALUES (${'t'}, ${tenant.organizationId()})`;

  test('is the scope organization, or NULL when unassigned', () => {
    expect(compile(insert(new Tenant(db, organizationScope('org-1')))).parameters).toEqual(['t', 'org-1']);
    expect(compile(insert(new Tenant(db, unassignedScope))).sql).toBe(
      'INSERT INTO truck (id, organization_id) VALUES ($1, NULL)',
    );
  });

  test('refuses to insert a row into every organization', () => {
    expect(() => insert(new Tenant(db, allOrganizations))).toThrow('all organizations');
  });

  test('refuses to insert a row under a districts scope', () => {
    expect(() => insert(new Tenant(db, districtsScope(['org-1'])))).toThrow('several districts');
  });
});

describe('Tenant run', () => {
  test('refuses a statement that never used the tenant filter', async () => {
    const tenant = new Tenant(db, organizationScope('org-1'));

    await expect(tenant.run(sql`SELECT * FROM truck`)).rejects.toThrow('tenant filter');
  });

  test('refuses a statement whose filter was built for an earlier one', async () => {
    const tenant = new Tenant(db, organizationScope('org-1'));
    await tenant.run(sql`SELECT 1 WHERE ${tenant.filter('t')}`);

    await expect(tenant.run(sql`SELECT * FROM truck`)).rejects.toThrow('tenant filter');
  });
});

describe('scope constructors', () => {
  test('an empty organization id never widens the query', () => {
    expect(() => organizationScope('')).toThrow();
  });

  test('an empty district list never becomes a scope', () => {
    expect(() => districtsScope([])).toThrow();
    expect(() => districtsScope([''])).toThrow();
  });
});
