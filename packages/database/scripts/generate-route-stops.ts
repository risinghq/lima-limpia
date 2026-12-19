import { readFile, writeFile } from 'node:fs/promises';
import process from 'node:process';

import { routeAnchors } from './route-anchors.ts';
import { type Street, sweepStreets } from './street-sweep.js';

const RADIUS_M = 1500;
const TARGET_M = 10_000;
const SPACING_M = 200;

/** One GeoJSON feature per line, as `ogr2ogr -f GeoJSONSeq` writes them. */
function readStreets(text: string): Street[] {
  const streets: Street[] = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    const feature = JSON.parse(line) as {
      properties: { name?: string; highway?: string; other_tags?: string | null };
      geometry: { type: string; coordinates: [number, number][] };
    };
    if (feature.geometry.type !== 'LineString') continue;
    const oneway = /"oneway"=>"(-1|yes)"/.exec(feature.properties.other_tags ?? '')?.[1];
    const coordinates = oneway === '-1' ? feature.geometry.coordinates.toReversed() : feature.geometry.coordinates;
    streets.push({ name: feature.properties.name ?? 'Calle sin nombre', oneWay: oneway !== undefined, coordinates });
  }
  return streets;
}

async function main() {
  const [streetsFile, outFile] = process.argv.slice(2);
  if (!streetsFile || !outFile) {
    console.error('Uso: bun scripts/generate-route-stops.ts <calles.geojsonl> <route-stops.json>');
    process.exit(1);
  }
  const streets = readStreets(await readFile(streetsFile, 'utf8'));
  const result: Record<string, { stops: unknown; collectedMeters: number }> = {};
  for (const route of routeAnchors) {
    const lat = route.stops.reduce((sum, [y]) => sum + y, 0) / route.stops.length;
    const lng = route.stops.reduce((sum, [, x]) => sum + x, 0) / route.stops.length;
    const sweep = sweepStreets(
      streets,
      { lat, lng },
      { radiusM: RADIUS_M, targetMeters: TARGET_M, spacingM: SPACING_M },
    );
    result[route.name] = sweep;
    console.error(route.name, sweep.stops.length, 'stops', sweep.collectedMeters, 'm');
  }
  await writeFile(outFile, `${JSON.stringify(result, null, 1)}\n`);
}

main();
