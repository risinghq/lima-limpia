import type { Point } from '@/internal/domains/findings/models';

export type ProposalStatus = 'pending' | 'approved' | 'rejected';

/** A route's start point, its depot when it has one, and its waypoints in their current order. */
export interface RouteStops {
  route_id: string;
  start: Point;
  depot: Point | null;
  waypoints: (Point & { id: string })[];
}

export interface ProposalSummary {
  id: string;
  route_id: string;
  route_name: string;
  status: ProposalStatus;
  current_distance_m: number;
  current_duration_s: number;
  proposed_distance_m: number;
  proposed_duration_s: number;
  created_by: string;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface ProposalStop {
  id: string;
  lat: number;
  lng: number;
  street_name: string | null;
  current_order: number;
  /** Null when the stop was added to the route after the proposal was made. */
  proposed_order: number | null;
  proposed_arrival_offset_minutes: number | null;
}

export interface ProposalDetail extends ProposalSummary {
  current_path: Point[];
  proposed_path: Point[];
  stops: ProposalStop[];
}

export interface NewProposal {
  routeId: string;
  waypointIds: string[];
  arrivalOffsetsMinutes: number[];
  currentPath: string;
  proposedPath: string;
  currentDistanceM: number;
  currentDurationS: number;
  proposedDistanceM: number;
  proposedDurationS: number;
  createdBy: string;
}

export interface ProposalFilter {
  route_id?: string;
  status?: ProposalStatus;
}

/** Why an approval did not apply, or that it did. */
export type ApprovalOutcome = 'approved' | 'not_found' | 'decided' | 'route_active' | 'stale';
