import { afterAll, beforeEach, expect, test } from 'bun:test';

import { limitsSource, readDistrict } from './lima-district-limits.ts';
import { db, loadBoundary } from './load-boundary.ts';

const square = (west: number, south: number, size: number) => ({
  type: 'Polygon',
  coordinates: [
    [
      [west, south],
      [west + size, south],
      [west + size, south + size],
      [west, south + size],
      [west, south],
    ],
  ],
});

let organizationId: string;

beforeEach(async () => {
  await db.query('TRUNCATE TABLE organization, "user" CASCADE');
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO organization (id, name, slug) VALUES (gen_random_uuid(), 'Miraflores', 'miraflores') RETURNING id`,
  );
  // oxlint-disable-next-line typescript/no-non-null-assertion -- the insert above always returns one row.
  organizationId = rows[0]!.id;
});

afterAll(async () => {
  await db.end();
});

async function covers(lng: number, lat: number): Promise<boolean> {
  const { rows } = await db.query<{ covers: boolean }>(
    'SELECT ST_Covers(area, ST_SetSRID(ST_MakePoint($2, $3), 4326)) AS covers FROM municipality_boundary WHERE organization_id = $1',
    [organizationId, lng, lat],
  );
  return rows[0]?.covers ?? false;
}

test('a feature collection becomes one district covering each of its polygons', async () => {
  await loadBoundary(
    'miraflores',
    {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: {}, geometry: square(-77.05, -12.13, 0.01) },
        { type: 'Feature', properties: {}, geometry: square(-77.0, -12.13, 0.01) },
      ],
    },
    'miraflores.geojson',
  );

  expect(await covers(-77.045, -12.125)).toBe(true);
  expect(await covers(-76.995, -12.125)).toBe(true);
  expect(await covers(-77.02, -12.125)).toBe(false);
});

test('loading again replaces the district and records the new source', async () => {
  await loadBoundary('miraflores', square(-77.05, -12.13, 0.01), 'old.geojson');
  await loadBoundary('miraflores', square(-77.0, -12.13, 0.01), 'new.geojson');

  expect(await covers(-77.045, -12.125)).toBe(false);
  expect(await covers(-76.995, -12.125)).toBe(true);
  const { rows } = await db.query('SELECT source FROM municipality_boundary');
  expect(rows).toEqual([{ source: 'new.geojson' }]);
});

test('rejects a document without polygons and an unknown municipality', async () => {
  await expect(loadBoundary('miraflores', { type: 'Point', coordinates: [-77, -12] }, 'x')).rejects.toThrow(
    'polígonos',
  );
  await expect(loadBoundary('lince', square(-77.05, -12.13, 0.01), 'x')).rejects.toThrow('"lince"');
});

test('loads one district by its ubigeo', async () => {
  await loadBoundary('miraflores', await readDistrict('150101'), limitsSource('150101'));

  // Plaza de Armas is in Cercado de Lima; Parque Kennedy is in Miraflores.
  expect(await covers(-77.0428, -12.0464)).toBe(true);
  expect(await covers(-77.0302, -12.1219)).toBe(false);
  await expect(readDistrict('999999')).rejects.toThrow('"999999"');
});
