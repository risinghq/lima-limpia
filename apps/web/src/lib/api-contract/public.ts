/** Shapes of the API's public endpoints under `/api/public`. They need no session. */

export interface PublicSchedule {
  /** 0 is Sunday. */
  day_of_week: number;
  /** "HH:MM" in Lima time. */
  start_time: string;
}

export interface PublicRoute {
  id: string;
  name: string;
  estimated_duration_minutes: number;
  municipality_id: string;
  municipality_name: string;
  schedules: PublicSchedule[];
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface PublicStop extends LatLng {
  sequence_order: number;
  street_name: string | null;
}

export interface PublicRouteDetail extends PublicRoute {
  path: LatLng[];
  stops: PublicStop[];
}

export interface PublicPosition extends LatLng {
  route_id: string;
  truck_id: string;
  truck_name: string;
  heading: number | null;
  speed: number | null;
  recorded_at: string;
  /** Share of the route already covered, 0 to 1. */
  progress: number;
}

interface ArrivalBase {
  route_id: string;
  route_name: string;
  municipality_name: string;
  distance_m: number;
}

export type Arrival =
  | (ArrivalBase & { status: 'approaching'; truck_id: string; truck_name: string; eta_minutes: number })
  | (ArrivalBase & { status: 'passed' })
  | (ArrivalBase & { status: 'scheduled'; next_pass_at: string })
  | (ArrivalBase & { status: 'unscheduled' });
