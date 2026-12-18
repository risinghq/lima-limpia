import { sql } from 'kysely';

/** Six decimal degrees is about 0.1 m, finer than any GPS fix or map can show. */
const COORDINATE_DECIMALS = 6;

/**
 * A line or point set as {lat, lng} points in order, from the geometry expression `geom`.
 * `geom` is spliced into the statement as SQL, so it must be a literal from source, never user input.
 */
export const points = (geom: string) =>
  sql.raw(`(SELECT json_agg(json_build_object(
      'lat', round(ST_Y(dp.geom)::numeric, ${COORDINATE_DECIMALS}),
      'lng', round(ST_X(dp.geom)::numeric, ${COORDINATE_DECIMALS})) ORDER BY dp.path)
    FROM ST_DumpPoints(${geom}) dp)`);
