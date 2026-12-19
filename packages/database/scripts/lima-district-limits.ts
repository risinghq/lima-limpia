import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The limits of Lima province's 43 districts, clipped to land. Each feature's `IDDIST` property
 * is the district's ubigeo. The file holds OpenStreetMap data (ODbL 1.0, © OpenStreetMap
 * contributors) and is built by `datasets/src/build-lima-districts.py`.
 */
export const districtLimitsFile = fileURLToPath(
  new URL('../../../datasets/src/public/geojson/lima-districts.geojson', import.meta.url),
);

/** The `source` stored with a district's boundary. */
export function limitsSource(ubigeo: string) {
  return `${basename(districtLimitsFile)}#${ubigeo}`;
}

interface Feature {
  type: 'Feature';
  properties: { IDDIST?: unknown } | null;
  geometry: unknown;
}

/** The features of a district-limits FeatureCollection whose `IDDIST` is `ubigeo`. */
export function districtOf(document: unknown, ubigeo: string): { type: 'FeatureCollection'; features: Feature[] } {
  const features = ((document as { features?: Feature[] }).features ?? []).filter(
    (feature) => feature.properties?.IDDIST === ubigeo,
  );
  if (features.length === 0) {
    throw new Error(`El archivo no tiene un distrito con ubigeo "${ubigeo}".`);
  }
  return { type: 'FeatureCollection', features };
}

export async function readLimits(file = districtLimitsFile): Promise<unknown> {
  return JSON.parse(await readFile(file, 'utf8'));
}

export async function readDistrict(ubigeo: string, file = districtLimitsFile) {
  return districtOf(await readLimits(file), ubigeo);
}
