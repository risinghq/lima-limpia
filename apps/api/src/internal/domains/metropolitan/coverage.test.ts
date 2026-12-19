import { describe, expect, test } from 'bun:test';

import { type DistrictCoverageInput, planCoverage } from './coverage';

const district = (name: string, over: Partial<DistrictCoverageInput>): DistrictCoverageInput => ({
  id: name,
  name,
  slug: name.toLowerCase(),
  streetKm: 100,
  weeklyRouteKm: 0,
  trucks: 0,
  ...over,
});

const assumptions = { visitsPerWeek: 3, shiftsPerTruckPerWeek: 6, kmPerShift: 10 };

describe('planCoverage', () => {
  test.each([
    // 100 km x 3 visits = 300 km a week; a truck drives 10 km x 6 shifts = 60 km: 5 trucks.
    { case: 'exact division', streetKm: 100, visits: 3, shifts: 6, km: 10, needed: 5 },
    // 101 km x 3 = 303 km over 60 km a truck is 5.05, so a sixth truck.
    { case: 'rounds up', streetKm: 101, visits: 3, shifts: 6, km: 10, needed: 6 },
    { case: 'daily visits', streetKm: 100, visits: 7, shifts: 6, km: 10, needed: 12 },
    { case: 'a district with no streets needs none', streetKm: 0, visits: 3, shifts: 6, km: 10, needed: 0 },
  ])('$case', ({ streetKm, visits, shifts, km, needed }) => {
    const plan = planCoverage([district('A', { streetKm })], {
      visitsPerWeek: visits,
      shiftsPerTruckPerWeek: shifts,
      kmPerShift: km,
    });
    expect(plan.districts[0]?.trucks_needed).toBe(needed);
  });

  test('covered share is the weekly route km over the weekly demand, capped at one', () => {
    const plan = planCoverage(
      [district('Half', { weeklyRouteKm: 150 }), district('Over', { weeklyRouteKm: 900 })],
      assumptions,
    );
    const share = Object.fromEntries(plan.districts.map((d) => [d.name, d.covered_share]));
    expect(share).toEqual({ Half: 0.5, Over: 1 });
  });

  test('without a measured shift length nothing is planned, and a district without streets is left out of the total', () => {
    const plan = planCoverage([district('A', {}), district('B', { streetKm: null })], {
      ...assumptions,
      kmPerShift: null,
    });
    expect(plan.totals).toMatchObject({ trucks_needed: null, street_km: 100, districts_without_streets: 1 });
    expect(plan.districts.map((d) => d.truck_gap)).toEqual([null, null]);
  });

  test('the city needs the sum of each district rounded up, and districts rank by their gap', () => {
    const plan = planCoverage(
      [
        district('Big', { streetKm: 101, trucks: 2 }),
        district('Small', { streetKm: 10, trucks: 3 }),
        district('Tiny', { streetKm: 1, trucks: 0 }),
      ],
      assumptions,
    );
    // Big 6, Small 1, Tiny 1.
    expect(plan.totals).toMatchObject({ trucks: 5, trucks_needed: 8 });
    expect(plan.districts.map((d) => [d.name, d.truck_gap])).toEqual([
      ['Big', 4],
      ['Tiny', 1],
      ['Small', -2],
    ]);
  });

  test('scenarios change only the visit count', () => {
    const plan = planCoverage([district('A', { streetKm: 100 })], assumptions);
    expect(plan.scenarios).toEqual([
      { visits_per_week: 1, trucks_needed: 2 },
      { visits_per_week: 2, trucks_needed: 4 },
      { visits_per_week: 3, trucks_needed: 5 },
      { visits_per_week: 7, trucks_needed: 12 },
    ]);
  });
});
