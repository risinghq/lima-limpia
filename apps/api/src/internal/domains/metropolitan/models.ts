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
