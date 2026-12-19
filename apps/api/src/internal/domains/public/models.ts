export interface Schedule {
  day_of_week: number;
  start_time: string;
}

export interface PublicRoute {
  id: string;
  name: string;
  estimated_duration_minutes: number;
  municipality_id: string;
  municipality_name: string;
  schedules: Schedule[];
}

export interface PublicRouteDetail extends PublicRoute {
  stops: {
    sequence_order: number;
    lat: number;
    lng: number;
    name: string;
    arrival_offset_minutes: number;
    window_minutes: number;
  }[];
}

export interface PublicDistrict {
  municipality_id: string;
  municipality_name: string;
  area: { type: 'MultiPolygon'; coordinates: unknown[] };
}

export interface PublicPosition {
  route_id: string;
  truck_id: string;
  truck_name: string;
  lat: number;
  lng: number;
  heading: number | null;
  speed: number | null;
  recorded_at: Date;
  progress: number;
  expected_lat: number;
  expected_lng: number;
  minutes_behind: number;
}

export interface SilentTruck {
  route_id: string;
  truck_id: string;
  truck_name: string;
  last_seen_at: Date | null;
}

export interface RoutePassingPoint {
  route_id: string;
  route_name: string;
  municipality_name: string;
  estimated_duration_minutes: number;
  distance_m: number;
  point_fraction: number;
  schedules: Schedule[];
  truck_id: string | null;
  truck_name: string | null;
  truck_fraction: number | null;
}

/**
 * `approaching`: a live truck is on its way and `eta_minutes` counts from now.
 * `passed`: every live truck on the route has already gone by today.
 * `scheduled`: no truck is out; `next_pass_at` is the next planned pass.
 * `unscheduled`: no truck is out and the route has no schedule.
 */
export type Arrival = {
  route_id: string;
  route_name: string;
  municipality_name: string;
  distance_m: number;
} & (
  | { status: 'approaching'; truck_id: string; truck_name: string; eta_minutes: number }
  | { status: 'passed' }
  | { status: 'scheduled'; next_pass_at: string }
  | { status: 'unscheduled' }
);
