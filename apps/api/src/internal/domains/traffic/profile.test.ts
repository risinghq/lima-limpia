import { describe, expect, test } from 'bun:test';

import { bestDeparture, buildProfile, driveSeconds } from './profile';

const monday = 24 * 3600;
const at = (day: number, hour: number) => day * 86_400 + hour * 3600;

describe('buildProfile', () => {
  test('an hour with no runs keeps the default, and the week has 168 hours', () => {
    const profile = buildProfile([]);
    expect(profile).toHaveLength(168);
    expect(profile[24 + 18]?.factor).toBe(1.8);
    expect(profile[24 + 3]?.factor).toBe(1);
  });

  test('runs pull an hour toward what the trucks drove, never below free flow', () => {
    const slow = buildProfile([{ hourOfWeek: 24 + 3, runs: 5, meanRatio: 2 }])[24 + 3];
    expect(slow?.factor).toBe(1.5);
    const fast = buildProfile([{ hourOfWeek: 24 + 3, runs: 50, meanRatio: 0.6 }])[24 + 3];
    expect(fast?.factor).toBe(1);
  });
});

describe('driveSeconds', () => {
  const profile = buildProfile([]);

  test.each([
    { case: 'night, free flow', start: at(1, 2), freeFlow: 3600, real: 3600 },
    { case: 'evening peak', start: at(1, 18), freeFlow: 1800, real: 3240 },
    { case: 'a drive into the peak slows when it reaches it', start: at(1, 16.5), freeFlow: 3600, real: 5476.24 },
  ])('$case', ({ start, freeFlow, real }) => {
    expect(driveSeconds(profile, start, freeFlow)).toBeCloseTo(real, 0);
  });
});

describe('bestDeparture', () => {
  test('moves a drive out of the peak to the cheapest start in the window', () => {
    const profile = buildProfile([]);
    const best = bestDeparture(profile, 1, { fromHour: 5, toHour: 20 }, 7200);
    const scheduled = driveSeconds(profile, monday + 17 * 3600, 7200);
    expect(best.startSeconds).toBe(monday + 5 * 3600);
    expect(best.driveSeconds).toBeLessThan(scheduled);
  });
});
