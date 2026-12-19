# Sample data

```sh
bun --filter @lima-garbage/database db:seed
```

Run it only against a development database. It needs a municipality, so run
`setup:municipality` first ([Database](database.md#create-a-municipality)).

## What it adds

The seed fills the oldest municipality:

- Trucks, a Centro route and more routes with weekly schedules, and run history
  for the reports and the scorecard.
- A district boundary, Cercado de Lima (150101), when the municipality has none.
- The other 42 district municipalities of Lima province, with their districts,
  linked under the oldest municipality.
- The users below.

Routes follow streets when `OSRM_URL` is set. Without it, they are straight
lines between waypoints.

## Rebuild the district limits

`datasets/src/public/geojson/lima-districts.geojson` holds the 43 districts of
Lima province. They are OpenStreetMap boundaries (`admin_level=8`, keyed by
`pe:ubigeo`) clipped to the OpenStreetMap coastline, so no district reaches into
the sea. Data: © OpenStreetMap contributors, ODbL 1.0.

To rebuild, extract both layers from the Geofabrik Peru file, then run the
script:

```sh
ogr2ogr -f GeoJSON adm8.geojson peru.pbf multipolygons -spat -77.30 -12.50 -76.40 -11.60 \
  -where "boundary='administrative' AND admin_level='8'" -select name,other_tags,osm_id,osm_way_id
ogr2ogr -f GeoJSON coast.geojson peru.pbf lines -spat -77.30 -12.50 -76.40 -11.60 \
  -where "other_tags LIKE '%\"natural\"=>\"coastline\"%'" -select other_tags
uvx --with shapely python -I datasets/src/build-lima-districts.py \
  adm8.geojson coast.geojson datasets/src/public/geojson/lima-districts.geojson
```

## Users

All users share the password `password123`.

| Email                                                     | Role       | Scope                      |
| --------------------------------------------------------- | ---------- | -------------------------- |
| `supervisor@example.com`                                  | supervisor | The oldest municipality.   |
| `driver@example.com`, `driver2@` to `driver5@example.com` | driver     | The oldest municipality.   |
| `citizen@example.com`                                     | citizen    | No municipality; sees all. |

## Drive a truck without a phone

`simulate` signs in as a driver and drives today's assignment along its
waypoints through the endpoints the driver app calls. It starts a scheduled
assignment first. Run it while the API is up:

```sh
bun --filter @lima-garbage/api simulate
```

It sends one fix every 10 seconds at 20 km/h, so the dashboard map moves as it
would with a real truck.

| Flag                    | Effect                                                         |
| ----------------------- | -------------------------------------------------------------- |
| `--replay`              | Sends the whole trip at once, dated to end now. Fills history. |
| `--complete`            | Completes the assignment at the end.                           |
| `--speed-kmh`           | Truck speed.                                                   |
| `--interval`            | Seconds between fixes.                                         |
| `--email`, `--password` | The driver to sign in as. Defaults to the seeded driver.       |
| `--base-url`            | API address. Defaults to `http://localhost:4000/api`.          |
