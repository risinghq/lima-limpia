export type RouteStatus = 'active' | 'inactive' | 'draft';

export interface Route {
  id: string;
  name: string;
  description?: string;
  start_lat: number;
  start_lng: number;
  depot_lat: number | null;
  depot_lng: number | null;
  estimated_duration_minutes: number;
  status: RouteStatus;
  created_by: string;
}

export interface RouteWaypoint {
  id: string;
  route_id: string;
  sequence_order: number;
  lat: number;
  lng: number;
}

export interface RouteWithDetails extends Route {
  created_by_name?: string;
  waypoint_count: number;
  path: { lat: number; lng: number }[];
}

export interface Waypoint {
  lat: number;
  lng: number;
  sequence_order: number;
}

/** A weekly pass: 0 is Sunday, and the start time is Lima local time as HH:MM. */
export interface RouteScheduleInput {
  day_of_week: number;
  start_time: string;
}

export interface CreateRouteRequest {
  name: string;
  description?: string;
  start_lat: number;
  start_lng: number;
  depot_lat?: number;
  depot_lng?: number;
  estimated_duration_minutes: number;
  waypoints: Waypoint[];
  schedules?: RouteScheduleInput[];
}
