import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import process from 'node:process';

import { intro, log, outro } from '@clack/prompts';
import { Pool } from 'pg';
import color from 'picocolors';

import { mustEnv } from './env.js';

const DATABASE_URL = mustEnv('DATABASE_URL');

export const db = new Pool({ connectionString: DATABASE_URL });

interface Geometry {
  type: string;
}

/** The polygons of a GeoJSON document: a FeatureCollection, a Feature or a bare geometry. */
export function polygonsOf(document: unknown): Geometry[] {
  const node = document as { type?: string; features?: unknown[]; geometry?: unknown };
  if (node.type === 'FeatureCollection') {
    return (node.features ?? []).flatMap(polygonsOf);
  }
  if (node.type === 'Feature') {
    return polygonsOf(node.geometry);
  }
  if (node.type === 'Polygon' || node.type === 'MultiPolygon') {
    return [node as Geometry];
  }
  throw new Error(`El GeoJSON debe contener polígonos; se encontró "${node.type ?? 'nada'}".`);
}

/**
 * Sets the district of the municipality with `slug` to the union of the polygons in `document`,
 * replacing any district it had. Reports are routed to the municipality whose district covers them.
 */
export async function loadBoundary(slug: string, document: unknown, source: string): Promise<void> {
  const polygons = polygonsOf(document);
  if (polygons.length === 0) {
    throw new Error('El GeoJSON no contiene polígonos.');
  }

  const { rows } = await db.query<{ id: string }>('SELECT id FROM organization WHERE slug = $1', [slug]);
  const organizationId = rows[0]?.id;
  if (!organizationId) {
    throw new Error(`No existe una municipalidad con el identificador "${slug}".`);
  }

  await db.query(
    `INSERT INTO municipality_boundary (organization_id, area, source, updated_at)
     SELECT $1, ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_Union(ST_SetSRID(ST_GeomFromGeoJSON(polygon), 4326))), 3)), $3, now()
     FROM UNNEST($2::text[]) AS polygon
     ON CONFLICT (organization_id) DO UPDATE SET area = EXCLUDED.area, source = EXCLUDED.source, updated_at = now()`,
    [organizationId, polygons.map((polygon) => JSON.stringify(polygon)), source],
  );
}

async function main() {
  const [slug, file] = process.argv.slice(2);
  if (!(slug && file)) {
    log.error('Uso: bun run setup:boundary <identificador> <archivo.geojson>');
    process.exit(1);
  }

  intro(color.inverse(' @packages/database: límite del distrito '));
  try {
    await loadBoundary(slug, JSON.parse(await readFile(file, 'utf8')), basename(file));
    outro(color.green(`Distrito de "${slug}" cargado desde ${basename(file)}.`));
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
