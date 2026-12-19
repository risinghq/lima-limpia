import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import process from 'node:process';

import { intro, log, outro } from '@clack/prompts';
import { Pool } from 'pg';
import color from 'picocolors';

import { mustEnv } from './env.js';

export const db = new Pool({ connectionString: mustEnv('DATABASE_URL') });

const BATCH = 5000;

/** One GeoJSON feature per line, as `ogr2ogr -f GeoJSONSeq` writes them. */
export function linesOf(text: string): string[] {
  return text.split('\n').filter((line) => line.trim() !== '');
}

/**
 * Sets, for every district that has a boundary, the length of the street lines inside it. Each
 * line is a GeoJSON feature; only its geometry is read. Replaces the lengths already stored.
 */
export async function loadStreets(lines: string[], source: string): Promise<number> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE street (geom geometry(Geometry, 4326)) ON COMMIT DROP');
    for (let at = 0; at < lines.length; at += BATCH) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one transaction on one connection runs its statements in order.
      await client.query(
        `INSERT INTO street
         SELECT ST_SetSRID(ST_GeomFromGeoJSON(feature::json -> 'geometry'), 4326)
         FROM UNNEST($1::text[]) AS feature`,
        [lines.slice(at, at + BATCH)],
      );
    }
    await client.query('CREATE INDEX ON street USING gist (geom)');
    await client.query('DELETE FROM district_street_length');
    const { rowCount } = await client.query(
      `INSERT INTO district_street_length (organization_id, km, source, updated_at)
       SELECT mb.organization_id,
              COALESCE(SUM(ST_Length(ST_Intersection(s.geom, mb.area)::geography)), 0) / 1000,
              $1, now()
       FROM municipality_boundary mb
       LEFT JOIN street s ON ST_Intersects(s.geom, mb.area)
       GROUP BY mb.organization_id`,
      [source],
    );
    await client.query('COMMIT');
    return rowCount ?? 0;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    log.error('Uso: bun run setup:streets <calles.geojsonl>');
    process.exit(1);
  }
  intro(color.inverse(' @packages/database: calles por distrito '));
  try {
    const lines = linesOf(await readFile(file, 'utf8'));
    const districts = await loadStreets(lines, basename(file));
    outro(color.green(`${lines.length} calles medidas en ${districts} distritos.`));
  } catch (error: unknown) {
    log.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

if (import.meta.main) {
  main();
}
