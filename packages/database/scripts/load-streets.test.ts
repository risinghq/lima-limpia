import { afterAll, beforeEach, expect, test } from 'bun:test';

import { loadBoundary } from './load-boundary.ts';
import { db, linesOf, loadStreets } from './load-streets.ts';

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

const street = (coordinates: number[][]) =>
  JSON.stringify({
    type: 'Feature',
    properties: { highway: 'residential' },
    geometry: { type: 'LineString', coordinates },
  });

beforeEach(async () => {
  await db.query('TRUNCATE TABLE organization, "user" CASCADE');
  await db.query(
    `INSERT INTO organization (id, name, slug) VALUES
       (gen_random_uuid(), 'Miraflores', 'miraflores'), (gen_random_uuid(), 'Barranco', 'barranco')`,
  );
  await loadBoundary('miraflores', square(-77.05, -12.13, 0.01), 'miraflores.geojson');
  await loadBoundary('barranco', square(-77.04, -12.13, 0.01), 'barranco.geojson');
});

afterAll(async () => {
  await db.end();
});

const kmOf = async (slug: string) =>
  (
    await db.query<{ km: number }>(
      `SELECT l.km FROM district_street_length l JOIN organization o ON o.id = l.organization_id WHERE o.slug = $1`,
      [slug],
    )
  ).rows[0]?.km;

test('a street counts in each district for the part inside it, and none outside both', async () => {
  const lines = linesOf(
    [
      street([
        [-77.048, -12.125],
        [-77.042, -12.125],
      ]),
      // Crosses the shared edge at -77.04: half of it lies in each district.
      street([
        [-77.042, -12.122],
        [-77.038, -12.122],
      ]),
      street([
        [-76.9, -12.0],
        [-76.8, -12.0],
      ]),
    ].join('\n') + '\n',
  );

  expect(await loadStreets(lines, 'peru.osm.pbf')).toBe(2);

  // 0.006° of longitude at this latitude is about 0.65 km, and 0.002° about 0.22 km.
  expect(await kmOf('miraflores')).toBeCloseTo(0.65 + 0.22, 1);
  expect(await kmOf('barranco')).toBeCloseTo(0.22, 1);
});

test('loading again replaces the lengths, and a district without streets has none', async () => {
  await loadStreets(
    linesOf(
      street([
        [-77.048, -12.125],
        [-77.042, -12.125],
      ]),
    ),
    'old.geojsonl',
  );
  await loadStreets([], 'new.geojsonl');

  expect(await kmOf('miraflores')).toBe(0);
  const { rows } = await db.query<{ source: string }>('SELECT DISTINCT source FROM district_street_length');
  expect(rows).toEqual([{ source: 'new.geojsonl' }]);
});
