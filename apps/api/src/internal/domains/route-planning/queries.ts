import { sql } from 'kysely';

import type { Tenant } from '@/internal/shared/tenancy/tenant';

import type { ReachCounts, UncoveredArea } from './models';

/** A resident is served when the truck passes this close to home. */
export const REACH_METERS = 150;

/** About 330 m at Lima's latitude: the size of one suggested area. */
const AREA_GRID_DEGREES = 0.003;

export const RoutePlanningQueries = {
  // Residents count only inside the scope's municipalities: a citizen belongs to no organization.
  countReach: (t: Tenant, geojson: string) => sql<ReachCounts>`
    WITH line AS (SELECT ST_SetSRID(ST_GeomFromGeoJSON(${geojson}), 4326)::geography AS geog),
    home AS (
      SELECT ST_SetSRID(ST_MakePoint(cp.lng, cp.lat), 4326) AS geom
      FROM citizen_profile cp
      WHERE cp.lat IS NOT NULL AND cp.lng IS NOT NULL
    ),
    inside AS (
      SELECT h.geom FROM home h
      WHERE EXISTS (SELECT 1 FROM municipality_boundary mb WHERE ST_Covers(mb.area, h.geom) AND ${t.filter('mb')})
    ),
    reached AS (
      SELECT i.geom FROM inside i, line WHERE ST_DWithin(line.geog, i.geom::geography, ${REACH_METERS}::float8)
    )
    SELECT count(*)::int AS residents,
      count(*) FILTER (WHERE NOT EXISTS (
        SELECT 1 FROM route r
        WHERE r.status = 'active' AND r.path IS NOT NULL AND ${t.filter('r')}
          AND ST_DWithin(r.path::geography, reached.geom::geography, ${REACH_METERS}::float8)
      ))::int AS uncovered_residents
    FROM reached
  `,
  uncoveredAreas: (t: Tenant, limit: number) => sql<UncoveredArea>`
    WITH uncovered AS (
      SELECT ST_SetSRID(ST_MakePoint(cp.lng, cp.lat), 4326) AS geom
      FROM citizen_profile cp
      WHERE cp.lat IS NOT NULL AND cp.lng IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM municipality_boundary mb
          WHERE ST_Covers(mb.area, ST_SetSRID(ST_MakePoint(cp.lng, cp.lat), 4326)) AND ${t.filter('mb')}
        )
        AND NOT EXISTS (
          SELECT 1 FROM route r
          WHERE r.status = 'active' AND r.path IS NOT NULL AND ${t.filter('r')}
            AND ST_DWithin(r.path::geography, ST_SetSRID(ST_MakePoint(cp.lng, cp.lat), 4326)::geography, ${REACH_METERS}::float8)
        )
    )
    SELECT ST_Y(ST_Centroid(ST_Collect(geom))) AS lat, ST_X(ST_Centroid(ST_Collect(geom))) AS lng,
      count(*)::int AS residents
    FROM uncovered
    GROUP BY ST_SnapToGrid(geom, ${AREA_GRID_DEGREES}::float8)
    ORDER BY residents DESC
    LIMIT ${limit}
  `,
} as const;
