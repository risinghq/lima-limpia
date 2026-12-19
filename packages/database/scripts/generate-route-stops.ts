import { readFile, writeFile } from 'node:fs/promises';
import process from 'node:process';

import { readStreets } from './read-streets.ts';
import { routeAnchors } from './route-anchors.ts';
import { sweepStreets } from './street-sweep.js';

const RADIUS_M = 1500;
const TARGET_M = 10_000;
const SPACING_M = 200;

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
