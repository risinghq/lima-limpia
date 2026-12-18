import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

/** INEI's district limits for all of Peru. Each feature's `IDDIST` property is the district's ubigeo. */
export const ineiDistrictsFile = fileURLToPath(
  new URL('../../../datasets/src/public/geojson/distrital.geojson', import.meta.url),
);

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

/**
 * Limits for districts whose INEI feature has a null geometry. The file holds OpenStreetMap
 * data (ODbL 1.0, © OpenStreetMap contributors), and each feature names its relation.
 */
export const districtGapsFile = fileURLToPath(
  new URL('../../../datasets/src/public/geojson/santa-anita.geojson', import.meta.url),
);

/**
 * The drawn limits of a district: INEI's features that carry a geometry, or the gap file's when
 * INEI draws none. `source` names the file the limits came from.
 */
export function limitsOf(ineiDocument: unknown, gapsDocument: unknown, ubigeo: string) {
  const drawn = districtOf(ineiDocument, ubigeo).features.filter((feature) => feature.geometry !== null);
  if (drawn.length > 0) {
    return { source: `${basename(ineiDistrictsFile)}#${ubigeo}`, features: drawn };
  }
  const fallback = ((gapsDocument as { features?: Feature[] }).features ?? []).filter(
    (feature) => feature.properties?.IDDIST === ubigeo && feature.geometry !== null,
  );
  return { source: `${basename(districtGapsFile)}#${ubigeo}`, features: fallback };
}

export async function readDistrict(ubigeo: string, file = ineiDistrictsFile) {
  return districtOf(JSON.parse(await readFile(file, 'utf8')), ubigeo);
}
