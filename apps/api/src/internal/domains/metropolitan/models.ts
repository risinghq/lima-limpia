import type { DayWindow, Hotspot, ScorecardTotals } from '../findings/models';

export interface District {
  id: string;
  name: string;
  slug: string;
}

export interface DistrictScore extends District, ScorecardTotals {
  /** Routes that had a planned or completed run in the window. */
  routes: number;
}

export interface MetropolitanScorecard extends DayWindow {
  totals: ScorecardTotals;
  districts: DistrictScore[];
  hotspots: Hotspot[];
}

/** The knobs of the coverage model. `kmPerShift` is observed from active routes unless the caller sets it. */
export interface CoverageAssumptions {
  /** How many times a week every street should be passed. */
  visitsPerWeek: number;
  /** How many routes one truck drives in a week. */
  shiftsPerTruckPerWeek: number;
  /** Kilometres one shift covers. Null when the district set has no active route to measure. */
  kmPerShift: number | null;
}

export interface CoverageDistrict extends District {
  street_km: number | null;
  weekly_route_km: number;
  /** Share of the weekly street demand the current routes drive, 0 to 1. Null without street length. */
  covered_share: number | null;
  trucks: number;
  trucks_needed: number | null;
  /** Trucks needed minus trucks held; negative means a surplus. */
  truck_gap: number | null;
}

export interface CoverageScenario {
  visits_per_week: number;
  trucks_needed: number | null;
}

export interface CoveragePlan {
  assumptions: { visits_per_week: number; shifts_per_truck_per_week: number; km_per_shift: number | null };
  totals: {
    street_km: number;
    weekly_route_km: number;
    trucks: number;
    trucks_needed: number | null;
    districts_without_streets: number;
  };
  scenarios: CoverageScenario[];
  /** Largest truck gap first. */
  districts: CoverageDistrict[];
}
