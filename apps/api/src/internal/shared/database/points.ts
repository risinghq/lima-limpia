import { sql } from 'kysely';

/**
 * A line or point set as {lat, lng} points in order, from the geometry expression `geom`.
 * `geom` is spliced into the statement as SQL, so it must be a literal from source, never user input.
 */
export const points = (geom: string) =>
  sql.raw(`(SELECT json_agg(json_build_object('lat', ST_Y(dp.geom), 'lng', ST_X(dp.geom)) ORDER BY dp.path)
    FROM ST_DumpPoints(${geom}) dp)`);
