# Coverage planning

Coverage planning estimates how many trucks a district, and the whole city,
needs to pass every street a set number of times a week. Staff read it at
`/metropolitan/cobertura`. The API serves it at
`GET /api/admin/metropolitan/coverage`.

```sh
curl -H "Authorization: Bearer $TOKEN" \
  "$API/api/admin/metropolitan/coverage?visits_per_week=3&shifts_per_truck_per_week=6"
```

The caller must be staff of a metropolitan municipality. A municipality that
oversees no district gets 404. A driver gets 403.

## Query

| Parameter                   | Default                        | Meaning                              |
| --------------------------- | ------------------------------ | ------------------------------------ |
| `visits_per_week`           | 3 (1 to 7)                     | Times a week every street is passed. |
| `shifts_per_truck_per_week` | 6 (1 to 7)                     | Routes one truck drives in a week.   |
| `km_per_shift`              | Mean active scheduled route km | Kilometres one shift covers.         |

## Model

For each district:

```
trucks_needed = ceil(street_km * visits_per_week / (km_per_shift * shifts_per_truck_per_week))
truck_gap     = trucks_needed - trucks
covered_share = min(1, weekly_route_km / (street_km * visits_per_week))
```

- `street_km` is the length of the district's streets, from
  `district_street_length`.
- `weekly_route_km` is the length of active route paths inside the district,
  times the number of days each route is scheduled in a week.
- `trucks` is the number of trucks the district holds.
- One pass over a street serves it. The model does not count both sides of a
  road or turns.
- Districts do not share trucks. The city total is the sum of the district
  values, each rounded up.
- A district with no street data has `null` street values. It is left out of the
  total and counted in `totals.districts_without_streets`.
- `scenarios` repeats the city total for 1, 2, 3 and 7 visits a week.

The rules are in
[`coverage.ts`](../apps/api/src/internal/domains/metropolitan/coverage.ts).

## Street data

Street length comes from OpenStreetMap. Geofabrik publishes a Peru extract. Cut
Lima's streets out of it with GDAL, then load the file.

```sh
curl -sSL -o peru.osm.pbf https://download.geofabrik.de/south-america/peru-latest.osm.pbf
ogr2ogr -f GeoJSONSeq lima-streets.geojsonl peru.osm.pbf lines \
  -spat -77.20 -12.30 -76.70 -11.75 \
  -where "highway IN ('motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link')" \
  -select highway,name,other_tags
bun --filter @lima-garbage/database setup:streets lima-streets.geojsonl
```

[`load-streets.ts`](../packages/database/scripts/load-streets.ts) measures each
street inside each district that has a boundary. Loading again replaces every
row. The file name is stored as the source. Only districts with a loaded
boundary get a row. Load boundaries first, as
[Load a district](database.md#load-a-district) shows.
