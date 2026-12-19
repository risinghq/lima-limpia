import { describe, expect, test } from 'bun:test';

import { meters, type Street, sweepStreets } from './street-sweep.ts';

const ANCHOR = { lat: -12, lng: -77 } as const;
const STEP = 0.001;

/** A straight street of `length` steps heading east from the anchor, shifted `row` steps north. */
const eastStreet = (name: string, row: number, length: number, oneWay = false): Street => ({
  name,
  oneWay,
  coordinates: Array.from({ length: length + 1 }, (_, i) => [ANCHOR.lng + i * STEP, ANCHOR.lat + row * STEP]),
});

const options = { radiusM: 2000, targetMeters: 100_000, spacingM: 100 };

describe('sweeping streets', () => {
  test('drives each street once, in order, with a stop every spacing', () => {
    const { stops, collectedMeters } = sweepStreets([eastStreet('Av. Uno', 0, 5)], ANCHOR, options);

    const lengthM = meters(ANCHOR, { lat: ANCHOR.lat, lng: ANCHOR.lng + 5 * STEP });
    expect(collectedMeters).toBeCloseTo(lengthM, -1);
    expect(stops.every(([, , street]) => street === 'Av. Uno')).toBe(true);
    const lngs = stops.map(([, lng]) => lng);
    expect(lngs).toEqual(lngs.toSorted((a, b) => a - b));
    for (const [i, stop] of stops.slice(1).entries()) {
      const before = stops[i] as (typeof stops)[number];
      expect(meters({ lat: before[0], lng: before[1] }, { lat: stop[0], lng: stop[1] })).toBeCloseTo(
        options.spacingM,
        -1,
      );
    }
  });

  test('stops once the target length is collected', () => {
    const { collectedMeters } = sweepStreets([eastStreet('Av. Uno', 0, 10)], ANCHOR, {
      ...options,
      targetMeters: 300,
    });

    expect(collectedMeters).toBeGreaterThanOrEqual(300);
    expect(collectedMeters).toBeLessThan(500);
  });

  test('never drives a one-way street against its direction', () => {
    const westbound: Street = {
      name: 'Jr. Oeste',
      oneWay: true,
      coordinates: [
        [ANCHOR.lng + 3 * STEP, ANCHOR.lat],
        [ANCHOR.lng, ANCHOR.lat],
      ],
    };
    const { stops } = sweepStreets([westbound], { lat: ANCHOR.lat, lng: ANCHOR.lng + 3 * STEP }, options);

    expect(stops.length).toBeGreaterThan(0);
    const lngs = stops.map(([, lng]) => lng);
    expect(lngs).toEqual(lngs.toSorted((a, b) => b - a));
  });

  test('ignores streets outside the radius', () => {
    const far = eastStreet('Av. Lejos', 100, 5);

    expect(sweepStreets([far], ANCHOR, { ...options, radiusM: 500 })).toEqual({ stops: [], collectedMeters: 0 });
  });

  test('does not turn back on a street it has just driven', () => {
    const grid = [eastStreet('Av. A', 0, 4), eastStreet('Av. B', 1, 4)];
    const { stops } = sweepStreets(grid, ANCHOR, { ...options, spacingM: 50 });

    const seen = new Set(stops.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`));
    expect(seen.size).toBe(stops.length);
  });

  test('sweeps that share a taken set collect no segment twice', () => {
    const streets = [eastStreet('Av. Uno', 0, 10)];
    const taken = new Set<string>();
    const first = sweepStreets(streets, ANCHOR, { ...options, targetMeters: 500, taken });
    const second = sweepStreets(streets, ANCHOR, { ...options, targetMeters: 100_000, taken });
    const whole = sweepStreets(streets, ANCHOR, options);

    expect(first.collectedMeters).toBeGreaterThan(0);
    expect(first.collectedMeters + second.collectedMeters).toBeCloseTo(whole.collectedMeters, -1);
    expect(sweepStreets(streets, ANCHOR, { ...options, taken }).collectedMeters).toBe(0);
  });
});
