import type { Street } from './street-sweep.ts';

/** One GeoJSON feature per line, as `ogr2ogr -f GeoJSONSeq` writes them. */
export function readStreets(text: string): Street[] {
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
