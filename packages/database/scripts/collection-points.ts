import type { LatLng, StreetPath } from './street-path.ts';

export type CollectionPoint = LatLng & { name: string; arrivalOffsetMinutes: number };

type Street = readonly [lat: number, lng: number, street: string];

const EARTH_RADIUS_M = 6_371_000;

function distanceMeters(a: LatLng, b: LatLng) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function nearestStreet(point: LatLng, streets: readonly Street[]) {
  let best = streets[0];
  let bestDistance = Infinity;
  for (const street of streets) {
    const d = distanceMeters(point, { lat: street[0], lng: street[1] });
    if (d < bestDistance) {
      best = street;
      bestDistance = d;
    }
  }
  return best?.[2] ?? '';
}

/**
 * Places a collection point every `spacingMeters` along the path. The arrival time of each point is
 * its share of the path length applied to the route's duration, so points keep the truck's order.
 */
export function collectionPointsAlong(
  path: StreetPath,
  streets: readonly Street[],
  durationMinutes: number,
  spacingMeters = 300,
): CollectionPoint[] {
  const line = path.coordinates.map(([lng, lat]) => ({ lat, lng }));
  const [first] = line;
  if (!first) {
    return [];
  }
  const cumulative = [0];
  for (let i = 1; i < line.length; i++) {
    // oxlint-disable-next-line typescript/no-non-null-assertion -- i is inside the array.
    cumulative.push((cumulative[i - 1] ?? 0) + distanceMeters(line[i - 1]!, line[i]!));
  }
  const total = cumulative.at(-1) ?? 0;
  const count = Math.max(2, Math.round(total / spacingMeters));
  const points: CollectionPoint[] = [];
  let segment = 1;
  for (let k = 0; k < count; k++) {
    const target = total === 0 ? 0 : (total * k) / (count - 1);
    while (segment < line.length - 1 && (cumulative[segment] ?? 0) < target) {
      segment++;
    }
    const a = line[segment - 1] ?? first;
    const b = line[segment] ?? a;
    const span = (cumulative[segment] ?? 0) - (cumulative[segment - 1] ?? 0);
    const t = span === 0 ? 0 : Math.min(1, Math.max(0, (target - (cumulative[segment - 1] ?? 0)) / span));
    const point = { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
    points.push({
      ...point,
      name: nearestStreet(point, streets),
      arrivalOffsetMinutes: total === 0 ? 0 : Math.round((durationMinutes * target) / total),
    });
  }
  return points;
}
