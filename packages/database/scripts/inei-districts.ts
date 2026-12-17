import { readFile } from 'node:fs/promises';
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

export async function readDistrict(ubigeo: string, file = ineiDistrictsFile) {
  return districtOf(JSON.parse(await readFile(file, 'utf8')), ubigeo);
}
