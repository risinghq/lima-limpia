import type { CoverageAssumptions, CoverageDistrict, CoveragePlan, CoverageScenario } from './models';

/** What one district needs from the repository before any arithmetic. */
export interface DistrictCoverageInput {
  id: string;
  name: string;
  slug: string;
  /** Null when no street length has been loaded for the district. */
  streetKm: number | null;
  /** Kilometres of active routes inside the district, summed over every scheduled day of the week. */
  weeklyRouteKm: number;
  trucks: number;
}

/** The visit counts the scenario table compares. */
export const SCENARIO_VISITS = [1, 2, 3, 7] as const;

/** Kilometres of street a district's trucks must drive each week to pass every street `visits` times. */
export function weeklyDemandKm(streetKm: number, visitsPerWeek: number): number {
  return streetKm * visitsPerWeek;
}

/**
 * Whole trucks that can drive the weekly demand, one route per shift. Null when the length of a
 * shift is unknown, because no route exists to observe it.
 */
export function trucksNeeded(streetKm: number, assumptions: CoverageAssumptions): number | null {
  const { visitsPerWeek, shiftsPerTruckPerWeek, kmPerShift } = assumptions;
  if (kmPerShift === null) {
    return null;
  }
  return Math.ceil(weeklyDemandKm(streetKm, visitsPerWeek) / (kmPerShift * shiftsPerTruckPerWeek));
}

export function planDistrict(input: DistrictCoverageInput, assumptions: CoverageAssumptions): CoverageDistrict {
  const { id, name, slug, streetKm, weeklyRouteKm, trucks } = input;
  const needed = streetKm === null ? null : trucksNeeded(streetKm, assumptions);
  return {
    id,
    name,
    slug,
    street_km: streetKm,
    weekly_route_km: weeklyRouteKm,
    covered_share:
      streetKm === null || streetKm === 0
        ? null
        : Math.min(1, weeklyRouteKm / weeklyDemandKm(streetKm, assumptions.visitsPerWeek)),
    trucks,
    trucks_needed: needed,
    truck_gap: needed === null ? null : needed - trucks,
  };
}

/** The trucks the whole city needs: districts do not share trucks, so each rounds up on its own. */
function citySum(districts: CoverageDistrict[]): number | null {
  const planned = districts.filter((district) => district.trucks_needed !== null);
  if (planned.length === 0) {
    return null;
  }
  return planned.reduce((sum, district) => sum + (district.trucks_needed ?? 0), 0);
}

export function planCoverage(inputs: DistrictCoverageInput[], assumptions: CoverageAssumptions): CoveragePlan {
  const districts = inputs
    .map((input) => planDistrict(input, assumptions))
    .toSorted(
      (a, b) =>
        (b.truck_gap ?? Number.NEGATIVE_INFINITY) - (a.truck_gap ?? Number.NEGATIVE_INFINITY) ||
        a.name.localeCompare(b.name, 'es'),
    );
  const scenarios: CoverageScenario[] = SCENARIO_VISITS.map((visitsPerWeek) => ({
    visits_per_week: visitsPerWeek,
    trucks_needed: citySum(inputs.map((input) => planDistrict(input, { ...assumptions, visitsPerWeek }))),
  }));
  const withStreets = inputs.filter((input) => input.streetKm !== null);
  return {
    assumptions: {
      visits_per_week: assumptions.visitsPerWeek,
      shifts_per_truck_per_week: assumptions.shiftsPerTruckPerWeek,
      km_per_shift: assumptions.kmPerShift,
    },
    totals: {
      street_km: withStreets.reduce((sum, input) => sum + (input.streetKm ?? 0), 0),
      weekly_route_km: inputs.reduce((sum, input) => sum + input.weeklyRouteKm, 0),
      trucks: inputs.reduce((sum, input) => sum + input.trucks, 0),
      trucks_needed: citySum(districts),
      districts_without_streets: inputs.length - withStreets.length,
    },
    scenarios,
    districts,
  };
}
