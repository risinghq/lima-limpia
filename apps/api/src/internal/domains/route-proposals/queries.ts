import { points } from '@/internal/shared/database/points';
import { tenantQuery } from '@/internal/shared/tenancy/tenant-query';

const SUMMARY_COLUMNS = `p.id, p.route_id, r.name AS route_name, p.status,
  p.current_distance_m, p.current_duration_s, p.proposed_distance_m, p.proposed_duration_s,
  p.created_by, p.decided_by, p.decided_at, p.created_at`;

const geoJsonLine = (param: string) => `ST_SetSRID(ST_GeomFromGeoJSON(${param}), 4326)`;

export const RouteProposalQueries = {
  findRouteStops: tenantQuery(`
    SELECT r.id AS route_id,
      json_build_object('lat', r.start_lat, 'lng', r.start_lng) AS start,
      COALESCE((
        SELECT json_agg(json_build_object('id', rw.id, 'lat', rw.lat, 'lng', rw.lng) ORDER BY rw.sequence_order)
        FROM route_waypoint rw
        WHERE rw.route_id = r.id AND {{scope:rw}}
      ), '[]'::json) AS waypoints
    FROM route r
    WHERE r.id = $1 AND {{scope:r}}
  `),
  insert: tenantQuery(`
    INSERT INTO route_proposal (
      id, organization_id, route_id, waypoint_ids, arrival_offsets_minutes, current_path, proposed_path,
      current_distance_m, current_duration_s, proposed_distance_m, proposed_duration_s, created_by
    )
    VALUES (
      gen_random_uuid(), {{organization_id}}, $1, $2::text[], $3::int[], ${geoJsonLine('$4')}, ${geoJsonLine('$5')},
      $6, $7, $8, $9, $10
    )
    RETURNING id
  `),
  list: tenantQuery(`
    SELECT ${SUMMARY_COLUMNS}
    FROM route_proposal p
    JOIN route r ON r.id = p.route_id AND r.organization_id = p.organization_id
    WHERE {{scope:p}}
      AND ($1::text IS NULL OR p.route_id = $1)
      AND ($2::route_proposal_status IS NULL OR p.status = $2)
    ORDER BY p.created_at DESC
    LIMIT 100
  `),
  /**
   * The proposal with both lines and the route's stops in the proposed order. A stop added to the
   * route after the proposal has no proposed order.
   */
  findById: tenantQuery(`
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
        WHERE rw.route_id = p.route_id AND {{scope:rw}}
      ), '[]'::json) AS stops
    FROM route_proposal p
    JOIN route r ON r.id = p.route_id AND r.organization_id = p.organization_id
    WHERE p.id = $1 AND {{scope:p}}
  `),
  lockProposal: tenantQuery(`
    SELECT p.id, p.route_id, p.status, p.waypoint_ids
    FROM route_proposal p
    WHERE p.id = $1 AND {{scope:p}}
    FOR UPDATE
  `),
  /** Locks the route and returns its waypoint ids, so no stop changes while the order is rewritten. */
  lockRouteWaypoints: tenantQuery(`
    SELECT r.id,
      ARRAY(SELECT rw.id FROM route_waypoint rw WHERE rw.route_id = r.id AND {{scope:rw}}) AS waypoint_ids,
      EXISTS (
        SELECT 1 FROM route_assignment a WHERE a.route_id = r.id AND a.status = 'active' AND {{scope:a}}
      ) AS has_active_run
    FROM route r
    WHERE r.id = $1 AND {{scope:r}}
    FOR UPDATE OF r
  `),
  reorderWaypoints: tenantQuery(`
    UPDATE route_waypoint rw
    SET sequence_order = n.ord, estimated_arrival_offset_minutes = n.offset_minutes
    FROM route_proposal p,
      unnest(p.waypoint_ids, p.arrival_offsets_minutes) WITH ORDINALITY AS n(id, offset_minutes, ord)
    WHERE p.id = $1 AND {{scope:p}} AND rw.route_id = p.route_id AND rw.id = n.id AND {{scope:rw}}
  `),
  /**
   * The route takes the proposed line, and its duration drops by the driving time saved, which keeps
   * whatever time the municipality allowed for each stop.
   */
  applyPath: tenantQuery(`
    UPDATE route r
    SET path = p.proposed_path,
      estimated_duration_minutes = GREATEST(
        1, r.estimated_duration_minutes - round((p.current_duration_s - p.proposed_duration_s) / 60)::int
      ),
      approved_by = $2, approved_at = now(), updated_at = now()
    FROM route_proposal p
    WHERE p.id = $1 AND {{scope:p}} AND r.id = p.route_id AND {{scope:r}}
  `),
  decide: tenantQuery(`
    UPDATE route_proposal p
    SET status = $2::route_proposal_status, decided_by = $3, decided_at = now()
    WHERE p.id = $1 AND {{scope:p}}
  `),
  /** An approved order makes every other pending proposal for the route out of date. */
  rejectOtherPending: tenantQuery(`
    UPDATE route_proposal p
    SET status = 'rejected', decided_by = $3, decided_at = now()
    WHERE p.route_id = $1 AND p.id <> $2 AND p.status = 'pending' AND {{scope:p}}
  `),
} as const;
