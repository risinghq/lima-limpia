import { expect, test } from 'bun:test';

import { collectionPointsAlong } from './collection-points.ts';

// About 1.1 km due north along one meridian.
const path = {
  type: 'LineString' as const,
  coordinates: [
    [-77, -12],
    [-77, -11.99],
  ] as [number, number][],
};
const streets = [
  [-12, -77, 'Av. Sur'],
  [-11.99, -77, 'Av. Norte'],
] as const;

test('points run along the path in time order and take the nearest street name', () => {
  const points = collectionPointsAlong(path, streets, 60, 300);
  expect(points.length).toBe(4);
  expect(points[0]).toMatchObject({ name: 'Av. Sur', arrivalOffsetMinutes: 0 });
  expect(points.at(-1)).toMatchObject({ name: 'Av. Norte', arrivalOffsetMinutes: 60 });
  const offsets = points.map((p) => p.arrivalOffsetMinutes);
  expect(offsets).toEqual(offsets.toSorted((a, b) => a - b));
});

test('a path with one point still yields a start and an end point', () => {
  const single = { type: 'LineString' as const, coordinates: [[-77, -12]] as [number, number][] };
  expect(collectionPointsAlong(single, streets, 30)).toHaveLength(2);
});
