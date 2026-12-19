import { sql } from 'kysely';

import type { DatabaseInterface } from '@/internal/shared/database/database';

import type { DistrictCoverageInput } from './coverage';
import type { District } from './models';

/**
 * Reads the link between a metropolitan municipality and its districts. The link table belongs to
 * no single tenant, so this is not a tenant repository; district rows are read through the tenant
 * repositories under a districts scope.
 */
export class MetropolitanRepository {
  constructor(private readonly db: DatabaseInterface) {}

  async findDistricts(metropolitanOrganizationId: string): Promise<District[]> {
    const { rows } = await sql<District>`
      SELECT o.id, o.name, o.slug
      FROM metropolitan_district md
      JOIN organization o ON o.id = md.district_organization_id
      WHERE md.metropolitan_organization_id = ${metropolitanOrganizationId}
      ORDER BY o.name, o.id
    `.execute(this.db.kysely);
    return rows;
  }

  /**
   * One row per district: its street length, the kilometres its active routes drive inside its
   * limits across every scheduled day of a week, and its active trucks. A route with no schedule
   * drives on no day, so it adds nothing.
   */
  async findCoverageInputs(metropolitanOrganizationId: string): Promise<DistrictCoverageInput[]> {
    const { rows } = await sql<{
      id: string;
      name: string;
      slug: string;
      street_km: number | null;
      weekly_route_km: number;
      trucks: number;
    }>`
      SELECT o.id, o.name, o.slug,
        sl.km AS street_km,
        COALESCE(rk.weekly_km, 0)::float8 AS weekly_route_km,
        COALESCE(tc.n, 0)::int AS trucks
      FROM metropolitan_district md
      JOIN organization o ON o.id = md.district_organization_id
      LEFT JOIN district_street_length sl ON sl.organization_id = o.id
      LEFT JOIN LATERAL (
        SELECT SUM(ST_Length(ST_Intersection(r.path, mb.area)::geography) / 1000 * days.n) AS weekly_km
        FROM route r
        JOIN municipality_boundary mb ON mb.organization_id = r.organization_id
        CROSS JOIN LATERAL (SELECT COUNT(*) AS n FROM route_schedule rs WHERE rs.route_id = r.id) days
        WHERE r.organization_id = o.id AND r.status = 'active'
      ) rk ON true
      LEFT JOIN LATERAL (
        SELECT COUNT(*) AS n FROM truck t WHERE t.organization_id = o.id AND t.is_active
      ) tc ON true
      WHERE md.metropolitan_organization_id = ${metropolitanOrganizationId}
      ORDER BY o.name, o.id
    `.execute(this.db.kysely);
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      streetKm: row.street_km,
      weeklyRouteKm: row.weekly_route_km,
      trucks: row.trucks,
    }));
  }

  /** The mean length in kilometres of the active, scheduled routes of the overseen districts. Null when there are none. */
  async findMeanRouteKm(metropolitanOrganizationId: string): Promise<number | null> {
    const { rows } = await sql<{ km: number | null }>`
      SELECT AVG(ST_Length(r.path::geography) / 1000)::float8 AS km
      FROM route r
      JOIN metropolitan_district md ON md.district_organization_id = r.organization_id
      WHERE md.metropolitan_organization_id = ${metropolitanOrganizationId}
        AND r.status = 'active'
        AND EXISTS (SELECT 1 FROM route_schedule rs WHERE rs.route_id = r.id)
    `.execute(this.db.kysely);
    return rows[0]?.km ?? null;
  }
}
