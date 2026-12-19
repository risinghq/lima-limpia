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

## Rebuild the route stops

Each district route starts as an anchor in
[`route-anchors.ts`](../packages/database/scripts/route-anchors.ts). The stops
come from [`route-stops.json`](../packages/database/scripts/route-stops.json),
which
[`generate-route-stops.ts`](../packages/database/scripts/generate-route-stops.ts)
writes. It walks the street network around each anchor like a collection truck:
it keeps going straight, takes no one-way street the wrong way, never drives an
edge twice, and puts a stop every 200 m along about 10 km. Extract the streets
with the `ogr2ogr` command in [Street data](coverage.md#street-data), adding
`other_tags` to `-select` so one-way streets are known, then run:

```sh
cd packages/database
bun scripts/generate-route-stops.ts lima-streets.geojsonl scripts/route-stops.json
bunx oxfmt scripts/route-stops.json
```

A route lasts 7.5 minutes per collected kilometre.

## Seed the whole city

`seed-scale.ts` sweeps the streets of every district like a collection truck and
writes the routes it finds, with trucks, drivers, schedules and run history. It
also adds 150,000 residents and 25,000 reports. Use it to measure the API at
city size. A full run makes about 2,000 routes and 1,000 trucks.

It refuses any database that is not on a loopback address, and it needs
`ALLOW_SCALE_SEED=1`. Run `db:migrate` and `db:seed` first, then pass the street
file from [Rebuild the route stops](#rebuild-the-route-stops):

```sh
cd packages/database
ALLOW_SCALE_SEED=1 bun scripts/seed-scale.ts lima-streets.geojsonl
```

Routes follow streets when `OSRM_URL` is set.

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
