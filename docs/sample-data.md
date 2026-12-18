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
- The other 42 district municipalities of Lima province, with their INEI
  districts, linked under the oldest municipality. INEI's file has no shape for
  Santa Anita, so its district is an OpenStreetMap boundary.
- The users below.

Routes follow streets when `OSRM_URL` is set. Without it, they are straight
lines between waypoints.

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
