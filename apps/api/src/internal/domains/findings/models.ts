export interface Point {
  lat: number;
  lng: number;
}

/** The first and last Lima day of a scorecard, both as YYYY-MM-DD and both included. */
export interface DayWindow {
  from: string;
  to: string;
}

export interface RouteScore {
  route_id: string;
  organization_id: string;
  name: string;
  planned_runs: number;
  completed_runs: number;
  served_runs: number;
  mean_coverage: number | null;
  median_minutes_late: number | null;
  missed_stops: number;
}

export interface Hotspot {
  reports: number;
  lat: number;
  lng: number;
  top_type: string;
}

export interface ScorecardTotals {
  planned_runs: number;
  completed_runs: number;
  served_runs: number;
  mean_coverage: number | null;
  missed_stops: number;
}

export interface Scorecard extends DayWindow {
  totals: ScorecardTotals;
  routes: RouteScore[];
  hotspots: Hotspot[];
}

export interface RouteRun {
  assignment_id: string;
  date: string;
  coverage: number;
  missed_path: Point[][];
}

export interface RouteRuns extends DayWindow {
  id: string;
  name: string;
  path: Point[];
  runs: RouteRun[];
}
