import { sql } from 'kysely';

import { points } from '@/internal/shared/database/points';
import type { Tenant } from '@/internal/shared/tenancy/tenant';

import type { ProposalDetail, ProposalStatus, ProposalSummary, RouteStops } from './models';

export interface LockedProposal {
  id: string;
  route_id: string;
  status: ProposalStatus;
  waypoint_ids: string[];
}

export interface LockedRoute {
  id: string;
  waypoint_ids: string[];
  has_active_run: boolean;
}

export interface InsertProposal {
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

const SUMMARY_COLUMNS = sql.raw(`p.id, p.route_id, r.name AS route_name, p.status,
  p.current_distance_m, p.current_duration_s, p.proposed_distance_m, p.proposed_duration_s,
  p.created_by, p.decided_by, p.decided_at, p.created_at`);

const geoJsonLine = (geoJson: string) => sql`ST_SetSRID(ST_GeomFromGeoJSON(${geoJson}::text), 4326)`;

export const RouteProposalQueries = {
  findRouteStops: (t: Tenant, routeId: string) => sql<RouteStops>`
    SELECT r.id AS route_id,
      json_build_object('lat', r.start_lat, 'lng', r.start_lng) AS start,
      CASE WHEN r.depot_lat IS NULL THEN NULL
        ELSE json_build_object('lat', r.depot_lat, 'lng', r.depot_lng) END AS depot,
      COALESCE((
        SELECT json_agg(json_build_object('id', rw.id, 'lat', rw.lat, 'lng', rw.lng) ORDER BY rw.sequence_order)
        FROM route_waypoint rw
        WHERE rw.route_id = r.id AND ${t.filter('rw')}
      ), '[]'::json) AS waypoints
    FROM route r
    WHERE r.id = ${routeId} AND ${t.filter('r')}
  `,
  insert: (t: Tenant, p: InsertProposal) => sql<{ id: string }>`
    INSERT INTO route_proposal (
      id, organization_id, route_id, waypoint_ids, arrival_offsets_minutes, current_path, proposed_path,
      current_distance_m, current_duration_s, proposed_distance_m, proposed_duration_s, created_by
    )
    VALUES (
      gen_random_uuid(), ${t.organizationId()}, ${p.routeId}, ${p.waypointIds}::text[], ${p.arrivalOffsetsMinutes}::int[],
      ${geoJsonLine(p.currentPath)}, ${geoJsonLine(p.proposedPath)},
      ${p.currentDistanceM}, ${p.currentDurationS}, ${p.proposedDistanceM}, ${p.proposedDurationS}, ${p.createdBy}
    )
    RETURNING id
  `,
  list: (t: Tenant, routeId: string | null, status: ProposalStatus | null) => sql<ProposalSummary>`
    SELECT ${SUMMARY_COLUMNS}
    FROM route_proposal p
    JOIN route r ON r.id = p.route_id AND r.organization_id = p.organization_id
    WHERE ${t.filter('p')}
      AND (${routeId}::text IS NULL OR p.route_id = ${routeId}::text)
      AND (${status}::route_proposal_status IS NULL OR p.status = ${status}::route_proposal_status)
    ORDER BY p.created_at DESC
    LIMIT 100
  `,
  /**
   * The proposal with both lines and the route's stops in the proposed order. A stop added to the
   * route after the proposal has no proposed order.
   */
  findById: (t: Tenant, id: string) => sql<ProposalDetail>`
    SELECT ${SUMMARY_COLUMNS},
      ${points('p.current_path')} AS current_path,
      ${points('p.proposed_path')} AS proposed_path,
      COALESCE((
        SELECT json_agg(json_build_object(
          'id', rw.id, 'lat', rw.lat, 'lng', rw.lng, 'street_name', rw.street_name,
          'current_order', rw.sequence_order,
          'proposed_order', array_position(p.waypoint_ids, rw.id),
          'proposed_arrival_offset_minutes', p.arrival_offsets_minutes[array_position(p.waypoint_ids, rw.id)]
        ) ORDER BY array_position(p.waypoint_ids, rw.id) NULLS LAST, rw.sequence_order)
        FROM route_waypoint rw
        WHERE rw.route_id = p.route_id AND ${t.filter('rw')}
      ), '[]'::json) AS stops
    FROM route_proposal p
    JOIN route r ON r.id = p.route_id AND r.organization_id = p.organization_id
    WHERE p.id = ${id} AND ${t.filter('p')}
  `,
  lockProposal: (t: Tenant, id: string) => sql<LockedProposal>`
    SELECT p.id, p.route_id, p.status, p.waypoint_ids
    FROM route_proposal p
    WHERE p.id = ${id} AND ${t.filter('p')}
    FOR UPDATE
  `,
  /** Locks the route and returns its waypoint ids, so no stop changes while the order is rewritten. */
  lockRouteWaypoints: (t: Tenant, routeId: string) => sql<LockedRoute>`
    SELECT r.id,
      ARRAY(SELECT rw.id FROM route_waypoint rw WHERE rw.route_id = r.id AND ${t.filter('rw')}) AS waypoint_ids,
      EXISTS (
        SELECT 1 FROM route_assignment a WHERE a.route_id = r.id AND a.status = 'active' AND ${t.filter('a')}
      ) AS has_active_run
    FROM route r
    WHERE r.id = ${routeId} AND ${t.filter('r')}
    FOR UPDATE OF r
  `,
  reorderWaypoints: (t: Tenant, id: string) => sql`
    UPDATE route_waypoint rw
    SET sequence_order = n.ord, estimated_arrival_offset_minutes = n.offset_minutes
    FROM route_proposal p,
      unnest(p.waypoint_ids, p.arrival_offsets_minutes) WITH ORDINALITY AS n(id, offset_minutes, ord)
    WHERE p.id = ${id} AND ${t.filter('p')} AND rw.route_id = p.route_id AND rw.id = n.id AND ${t.filter('rw')}
  `,
  /**
   * The route takes the proposed line, and its duration drops by the driving time saved, which keeps
   * whatever time the municipality allowed for each stop.
   */
  applyPath: (t: Tenant, id: string, userId: string) => sql`
    UPDATE route r
    SET path = p.proposed_path,
      estimated_duration_minutes = GREATEST(
        1, r.estimated_duration_minutes - round((p.current_duration_s - p.proposed_duration_s) / 60)::int
      ),
      approved_by = ${userId}, approved_at = now(), updated_at = now()
    FROM route_proposal p
    WHERE p.id = ${id} AND ${t.filter('p')} AND r.id = p.route_id AND ${t.filter('r')}
  `,
  decide: (t: Tenant, id: string, status: 'approved' | 'rejected', userId: string) => sql`
    UPDATE route_proposal p
    SET status = ${status}::route_proposal_status, decided_by = ${userId}, decided_at = now()
    WHERE p.id = ${id} AND ${t.filter('p')}
  `,
  /** An approved order makes every other pending proposal for the route out of date. */
  rejectOtherPending: (t: Tenant, routeId: string, approvedId: string, userId: string) => sql`
    UPDATE route_proposal p
    SET status = 'rejected', decided_by = ${userId}, decided_at = now()
    WHERE p.route_id = ${routeId} AND p.id <> ${approvedId} AND p.status = 'pending' AND ${t.filter('p')}
  `,
} as const;
