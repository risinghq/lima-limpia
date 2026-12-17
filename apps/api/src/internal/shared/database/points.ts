/** A line or point set as {lat, lng} points in order, from the geometry expression `geom`. */
export const points = (geom: string) =>
  `(SELECT json_agg(json_build_object('lat', ST_Y(dp.geom), 'lng', ST_X(dp.geom)) ORDER BY dp.path)
    FROM ST_DumpPoints(${geom}) dp)`;
