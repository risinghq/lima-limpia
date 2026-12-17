import { customType } from 'drizzle-orm/pg-core';

type GeometryKind = 'LineString' | 'MultiLineString' | 'MultiPolygon';

/**
 * A PostGIS geometry in WGS 84 (SRID 4326), stored longitude first. Queries build and read it
 * with ST_ functions, so the driver value stays the raw EWKB hex Postgres returns.
 */
export function geometry(name: string, kind: GeometryKind) {
  return customType<{ data: string; driverData: string }>({
    dataType: () => `geometry(${kind},4326)`,
  })(name);
}
