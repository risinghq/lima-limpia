# Traffic

Traffic decides when a route should start. It does not change the stops or the
path. The API gives each hour of the week a factor, and each scheduled route a
start time that saves driving time.

```sh
curl -H "Authorization: Bearer $TOKEN" "$API/api/admin/traffic/routes/$ROUTE_ID"
```

```json
{
  "route_id": "…",
  "route_name": "Ruta Norte",
  "free_flow_minutes": 90,
  "days": [
    {
      "day_of_week": 1,
      "scheduled_start": "18:00",
      "expected_minutes": 150,
      "best_start": "05:00",
      "best_minutes": 96,
      "saving_minutes": 54
    }
  ]
}
```

## Endpoints

| Method | Path                             | Description                                         |
| ------ | -------------------------------- | --------------------------------------------------- |
| `GET`  | `/api/admin/traffic`             | The factor of each of the 168 hours of the week.    |
| `GET`  | `/api/admin/traffic/routes/{id}` | The run time and best start for each scheduled day. |

Both need the `route:read` permission and read only the caller's district. A
route that is missing, or that belongs to another district, gets 404. So does a
route with no schedule.

## Model

A factor is real driving time over free-flow driving time. A factor of 1.5 turns
a 10 minute drive into 15.

- `route.estimated_duration_minutes` is the free-flow duration. The routing
  engine returns no traffic, so proposals keep it.
- Each hour of the week has a default factor for Lima. Weekday evenings between
  17:00 and 20:00 run slowest, then the 07:00 to 09:00 morning peak, then the
  daytime. Nights are 1. The values are in
  [`profile.ts`](../apps/api/src/internal/domains/traffic/profile.ts).
- Completed assignments of the last 90 days correct the default. A run's ratio
  is its real minutes over the route's estimate, kept between 0.5 and 4. It is
  filed under the Lima hour it started in. Lima is UTC-5 all year.
- An hour with `n` runs weighs the learned mean by `n / (n + 5)` and the default
  by the rest. A learned mean below 1 counts as 1. `source` reads `blended` for
  an hour with at least one run, and `default` otherwise.
- `expected_minutes` walks the drive hour by hour from the scheduled start, so a
  run that crosses into the peak slows down for that part only.
- `best_start` is the start between 05:00 and 20:00, in 15 minute steps, with
  the shortest run. The earliest wins a tie. It stays at the scheduled start
  unless it saves at least a minute.

The model reorders nothing along the path. A road's own congestion is unknown,
so the lever is the time of day, not the stop order. Coverage planning keeps its
own kilometre figures and does not read the factors.
