import { intro, log, outro } from '@clack/prompts';
import { Pool } from 'pg';
import color from 'picocolors';

import { withTransaction } from '../src/auth/index.ts';
import { mustEnv } from './env.js';

export const db = new Pool({ connectionString: mustEnv('DATABASE_URL') });

/**
 * Puts each district municipality under the metropolitan municipality, by organization slug. A
 * district already linked to this metropolitan municipality is left as it is; one linked to another
 * is refused, since a district answers to one at most. Nothing is linked unless every slug resolves.
 */
export async function linkDistricts(metropolitanSlug: string, districtSlugs: string[]): Promise<void> {
  await withTransaction(db, async (client) => {
    const slugs = [metropolitanSlug, ...districtSlugs];
    const { rows } = await client.query<{ id: string; slug: string }>(
      'SELECT id, slug FROM organization WHERE slug = ANY($1::text[])',
      [slugs],
    );
    const ids = new Map(rows.map((row) => [row.slug, row.id]));
    const missing = slugs.filter((slug) => !ids.has(slug));
    if (missing.length > 0) {
      throw new Error(`No existe ninguna municipalidad con el identificador ${missing.join(', ')}.`);
    }

    const metropolitanId = ids.get(metropolitanSlug);
    // The no-op update makes RETURNING yield existing rows too, so a link to another
    // metropolitan municipality shows up here instead of being skipped.
    const { rows: linked } = await client.query<{ district: string; metropolitan: string }>(
      `INSERT INTO metropolitan_district (district_organization_id, metropolitan_organization_id)
       SELECT unnest($1::text[]), $2
       ON CONFLICT (district_organization_id) DO UPDATE SET district_organization_id = EXCLUDED.district_organization_id
       RETURNING district_organization_id AS district, metropolitan_organization_id AS metropolitan`,
      [[...new Set(districtSlugs)].map((slug) => ids.get(slug)), metropolitanId],
    );
    const taken = linked.filter((row) => row.metropolitan !== metropolitanId);
    if (taken.length > 0) {
      const slugOf = new Map(rows.map((row) => [row.id, row.slug]));
      const names = taken.map((row) => slugOf.get(row.district)).join(', ');
      throw new Error(`${names} ya está bajo otra municipalidad metropolitana.`);
    }
  });
}

async function main() {
  intro(color.inverse(' @packages/database: distritos de una municipalidad metropolitana '));

  const [metropolitanSlug, ...districtSlugs] = process.argv.slice(2);
  try {
    if (!metropolitanSlug || districtSlugs.length === 0) {
      throw new Error('Uso: setup:metropolitan <municipalidad-metropolitana> <distrito>...');
    }
    await linkDistricts(metropolitanSlug, districtSlugs);
    outro(color.green(`${districtSlugs.length} distrito(s) bajo ${metropolitanSlug}.`));
  } catch (error: unknown) {
    log.error(error instanceof Error ? error.message : String(error));
    outro(color.red('Proceso fallido.'));
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

if (import.meta.main) {
  await main();
}
