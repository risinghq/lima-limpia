# API reference

The API is a Hono application in [`apps/api`](../apps/api/readme.md). Every
route is under `/api` on `http://localhost:4000` by default. The route table is
in [`app.ts`](../apps/api/src/app.ts).

## Sessions

Email and password sessions come from
[Better Auth](https://www.better-auth.com/docs). A sign-in sets the
`better-auth.session_token` cookie. Send it with every protected request.

A staff session also needs an active municipality. Sign-in does not set one, so
the client calls `organization/set-active` once:

```sh
curl -c jar -H 'content-type: application/json' \
  -d '{"email":"owner@example.com","password":"password123"}' \
  http://localhost:4000/api/auth/sign-in/email

curl -b jar http://localhost:4000/api/auth/organization/list

curl -b jar -c jar -H 'content-type: application/json' \
  -d '{"organizationId":"kan3pf0zypx7n3bwohug3uss"}' \
  http://localhost:4000/api/auth/organization/set-active

curl -b jar http://localhost:4000/api/auth/organization/get-active-member-role
```

```json
{ "role": "owner" }
```

A native app keeps no cookie jar. Every response that sets the session cookie
also carries a `set-auth-token` header. The app stores that value and sends it
as `Authorization: Bearer <token>`. Only the signed value from that header
works; the bare session id is refused.

```sh
curl -si -H 'content-type: application/json' \
  -d '{"email":"driver@example.com","password":"password123"}' \
  http://localhost:4000/api/auth/sign-in/email | grep -i set-auth-token

curl -H "authorization: Bearer $TOKEN" http://localhost:4000/api/driver/route/current
```

Without an active municipality a staff route answers
`{"error":"No active organization"}`. A citizen never sets one. See
[Authentication](authentication.md) for roles and [Tenancy](tenancy.md) for what
a municipality can see.

## Responses

A successful custom route answers `{ "data": ... }`. A failure answers
`{ "error": "..." }` with the status below. Better Auth routes keep Better
Auth's own shape.

```sh
curl -b jar -H 'content-type: application/json' \
  -d '{"name":"Camión Norte","license_plate":"ABC-123"}' \
  http://localhost:4000/api/admin/trucks
```

```json
{
  "data": {
    "id": "fe869d59-b809-459a-aa43-a8a4779db7d7",
    "name": "Camión Norte",
    "license_plate": "ABC-123",
    "is_active": true,
    "created_at": "2026-10-06T17:21:43.400Z"
  }
}
```

| Status | Meaning                                                             |
| ------ | ------------------------------------------------------------------- |
| `400`  | The body, path parameter, or referenced resource is invalid.        |
| `401`  | The request has no valid session.                                   |
| `403`  | The session has the wrong role or organization state.               |
| `404`  | The resource does not exist or cannot be used in its current state. |
| `409`  | The request conflicts with an existing database record.             |
| `500`  | An unexpected server error occurred.                                |

A body, path parameter or query that fails its Zod schema answers `400` with
`{ "error": "Validation failed", "formErrors": [...], "fieldErrors": { "lat": [...] } }`.

Every response carries a `Server-Timing` header that says where the request
spent its time, in milliseconds.
[`server-timing.ts`](../apps/api/src/internal/shared/telemetry/server-timing.ts)
writes it.

```sh
curl -sI http://localhost:4000/api/health | grep -i server-timing
```

```text
server-timing: total;dur=0.6
```

| Metric  | Time                                                                  |
| ------- | --------------------------------------------------------------------- |
| `total` | The whole request inside the API.                                     |
| `conn`  | Waiting for a database connection from the pool.                      |
| `db`    | Holding a database connection.                                        |
| `auth`  | The session and role lookup.                                          |
| `boot`  | Process uptime, on the first request an instance serves (cold start). |

A metric appears only when the request used it. Its `desc` is how many times.

`GET /api/openapi.json` serves an OpenAPI 3.1 document for the health, driver
and citizen routes, plus the Better Auth calls a native app makes: sign-in,
sign-up, sign-out, organization list and set-active. The native apps generate
their clients from it. Admin and support routes stay out of it because only the
web dashboard calls them.

## Health

| Method | Path          | Auth | Description                                  |
| ------ | ------------- | ---- | -------------------------------------------- |
| `GET`  | `/api/health` | None | Return API status and the current timestamp. |

## Authentication

Only the paths below are mounted under `/api/auth`
([`handler.ts`](../apps/api/src/internal/domains/auth/handler.ts)). Any other
path answers `404`. [Authentication](authentication.md) explains the list.

| Method | Path                                            | Description                                                         |
| ------ | ----------------------------------------------- | ------------------------------------------------------------------- |
| `GET`  | `/api/auth/get-session`                         | Return the current user and session.                                |
| `POST` | `/api/auth/sign-in/email`                       | Sign in with `email` and `password`.                                |
| `POST` | `/api/auth/sign-up/email`                       | Create a citizen with `name`, `email`, and `password`.              |
| `POST` | `/api/auth/sign-out`                            | End the current session.                                            |
| `POST` | `/api/auth/request-password-reset`              | Request a reset email.                                              |
| `POST` | `/api/auth/reset-password`                      | Set a new password with a reset token.                              |
| `GET`  | `/api/auth/reset-password/:token`               | Validate a reset link and redirect; the link the reset email sends. |
| `GET`  | `/api/auth/organization/get-active-member-role` | Return the current member role.                                     |
| `GET`  | `/api/auth/organization/list`                   | List the organizations the user belongs to.                         |
| `POST` | `/api/auth/organization/set-active`             | Set the active organization with `organizationId`.                  |

`organization/set-active` answers `403` to an impersonated session.

## Staff

Every `/api/admin` route needs an active organization and a role that holds the
permission in the last column. The roles are defined in
[`roles.ts`](../packages/database/src/auth/roles.ts).

| Method   | Path                              | Description                                                      | Roles                    |
| -------- | --------------------------------- | ---------------------------------------------------------------- | ------------------------ |
| `GET`    | `/api/admin/drivers`              | List drivers.                                                    | owner, admin, supervisor |
| `POST`   | `/api/admin/drivers`              | Create a driver with `name`, `email`, and `password`.            | owner, admin, supervisor |
| `GET`    | `/api/admin/supervisors`          | List supervisors.                                                | owner, admin, supervisor |
| `POST`   | `/api/admin/users`                | Create a user with `name`, `email`, `password`, and `role`.      | owner, admin, supervisor |
| `PATCH`  | `/api/admin/users/:id`            | Update `name` and `email`, and optionally `password`.            | owner, admin, supervisor |
| `GET`    | `/api/admin/trucks`               | List active trucks and their current assignment data.            | owner, admin, supervisor |
| `POST`   | `/api/admin/trucks`               | Create a truck with `name` and `license_plate`.                  | owner, admin             |
| `DELETE` | `/api/admin/trucks/:id`           | Deactivate a truck.                                              | owner, admin             |
| `GET`    | `/api/admin/routes`               | List active routes, each with its simplified `path`.             | owner, admin, supervisor |
| `POST`   | `/api/admin/routes`               | Create a route with coordinates, duration, and waypoints.        | owner, admin, supervisor |
| `GET`    | `/api/admin/routes/:id/waypoints` | List a route's waypoints.                                        | owner, admin, supervisor |
| `PATCH`  | `/api/admin/routes/:id/depot`     | Place or clear a route's depot and redraw its path.              | owner, admin, supervisor |
| `POST`   | `/api/admin/assignments`          | Assign a route, truck, and driver with start and end timestamps. | owner, admin, supervisor |
| `GET`    | `/api/admin/issues`               | List open citizen and driver issues.                             | owner, admin, supervisor |
| `POST`   | `/api/admin/issues`               | Create an issue with `type`, coordinates, and a description.     | owner, admin             |

`POST /api/admin/users` accepts the roles `admin`, `supervisor`, and `driver`.
An owner or admin may create any of them. A supervisor may create only a driver.
`PATCH /api/admin/users/:id` never changes a role.

Route creation takes `name`, `start_lat`, `start_lng`,
`estimated_duration_minutes`, an optional `description`, an optional depot
(`depot_lat` and `depot_lng`, sent together), and one to fifty waypoints:

```json
{
  "lat": -12.0464,
  "lng": -77.0428,
  "sequence_order": 1
}
```

`PATCH /api/admin/routes/:id/depot` places or clears the depot of an existing
route. Send `depot_lat` and `depot_lng` together, or both as `null` to clear it.
The route's street path is recomputed. It needs the `route:update` permission.

Assignment creation takes `route_id`, `truck_id`, `driver_id`,
`scheduled_start_time`, and `scheduled_end_time`. The server sets
`assigned_date` from the current date. The new assignment starts as `scheduled`;
[Assignments](assignments.md) covers the rest of its life.

## Driver

Every `/api/driver` route needs the `driver` member role.

| Method | Path                                   | Description                                              |
| ------ | -------------------------------------- | -------------------------------------------------------- |
| `GET`  | `/api/driver/route/current`            | Return the driver's next scheduled or active assignment. |
| `POST` | `/api/driver/assignments/:id/start`    | Start a scheduled assignment.                            |
| `POST` | `/api/driver/assignments/:id/complete` | Complete an active assignment.                           |
| `POST` | `/api/driver/location`                 | Save a batch of locations for the active truck.          |
| `POST` | `/api/driver/issues`                   | Report an issue for the active assignment.               |

A location body is `{ "points": [...] }` with 1 to 100 fixes. Each fix needs
`lat`, `lng` and `recorded_at`, the ISO time the phone took it. `speed` and
`heading` are optional. A phone without signal queues its fixes and sends them
together when it reconnects. Every fix goes into the history at its own time.
The truck's current position moves only to a fix newer than the one it holds, so
a late batch cannot move a truck back. A `recorded_at` ahead of the server clock
counts as the server's time. An issue takes `type`, `lat`, `lng`, and optional
`notes`. The types are `mechanical_failure`, `road_blocked`, `truck_full`, and
`other`.

## Citizen

Every `/api/citizen` route needs an authenticated user with no active
organization.

| Method | Path                            | Description                                                  |
| ------ | ------------------------------- | ------------------------------------------------------------ |
| `PUT`  | `/api/citizen/profile/location` | Save the user's `lat` and `lng`.                             |
| `POST` | `/api/citizen/issues`           | Report a missed collection, illegal dumping, or other issue. |
| `GET`  | `/api/citizen/issues`           | List the current user's reports.                             |

A report takes `type`, `lat`, and `lng`, plus an optional `description` and
`photo_url`. The types are `missed_collection`, `illegal_dumping`, and `other`.

A report goes to the municipality whose district contains its coordinates; see
[Load the district](database.md#load-a-district). Outside every district it
stays unassigned: no staff member sees it, and only its author lists it.

## Public

The `/api/public` routes need no session. They read every municipality, for the
public map.

| Method | Path                      | Description                                                                  |
| ------ | ------------------------- | ---------------------------------------------------------------------------- |
| `GET`  | `/api/public/routes`      | List active routes with their municipality and weekly schedule.              |
| `GET`  | `/api/public/routes/{id}` | One active route with its collection points in order, without its path.      |
| `GET`  | `/api/public/positions`   | Trucks with a fix in the last 10 minutes, and their progress along the path. |
| `GET`  | `/api/public/arrivals`    | Arrivals at `lat` and `lng` for each route that passes within 200 m.         |
| `GET`  | `/api/public/districts`   | The limit of each district as a `MultiPolygon`, simplified to about 20 m.    |

`GET /api/admin/metropolitan/scorecard` ranks the districts of a metropolitan
municipality for a `from` to `to` window. Each district carries three more
figures. `open_reports` counts citizen and driver reports not yet resolved.
`median_days_to_resolve` is the median time from creation to resolution of
driver reports resolved in the window, because citizen reports record no
resolution time. `on_time_share` is the share of completed runs whose median
stop arrival was within 15 minutes of plan. It is `null` when no run recorded an
arrival.

`GET /api/admin/metropolitan/coverage` is described in
[Coverage planning](coverage.md). `GET /api/admin/traffic` and
`GET /api/admin/traffic/routes/{id}` are described in [Traffic](traffic.md).

A path runs from the route's start through its waypoints in `sequence_order`.
Only staff read it. The public map shows collection points: named stops about
every 300 m along the path, each with `arrival_offset_minutes` from the start
and a `window_minutes` margin. Creating a route, moving its depot and approving
a proposal rebuild them. `positions` is cached for 5 seconds. Each position
carries `expected_lat`, `expected_lng` and `minutes_behind`, described in
[Route tracking](route-tracking.md).

An arrival has one of four statuses:

- `approaching`: a live truck has not reached the point. `eta_minutes` assumes
  the truck keeps the planned pace: the route's estimated duration spread evenly
  along its path.
- `passed`: every live truck on the route has gone past the point.
- `scheduled`: no truck is out. `next_pass_at` is the next scheduled start, in
  the coming week, plus the planned time to reach the point.
- `unscheduled`: no truck is out and the route has no schedule.

Schedule times are Lima local time. An admin sets them with `schedules` when
creating a route: up to seven `{ day_of_week, start_time }` entries, one per
day, with `0` for Sunday and `start_time` as `HH:MM`.

## Support

[Support access](support.md) describes these routes and the rules around them.
Every route needs the support user's own session, except `stop-impersonating`,
which needs an impersonated one.

| Method | Path                                                | Description                                    |
| ------ | --------------------------------------------------- | ---------------------------------------------- |
| `GET`  | `/api/support/organizations`                        | List the municipalities.                       |
| `GET`  | `/api/support/organizations/:organizationId/trucks` | List a municipality's trucks.                  |
| `GET`  | `/api/support/organizations/:organizationId/routes` | List a municipality's routes.                  |
| `GET`  | `.../routes/:id/waypoints`                          | List a route's waypoints.                      |
| `GET`  | `.../drivers`                                       | List a municipality's drivers.                 |
| `GET`  | `.../supervisors`                                   | List a municipality's supervisors.             |
| `GET`  | `.../members`                                       | List a municipality's members.                 |
| `GET`  | `.../issues`                                        | List a municipality's open issues.             |
| `GET`  | `/api/support/issues/unassigned`                    | List reports no municipality owns.             |
| `GET`  | `/api/support/citizens?email=`                      | Find a user with no membership by exact email. |
| `POST` | `/api/support/impersonate`                          | Start a session as a user.                     |
| `POST` | `/api/support/stop-impersonating`                   | End the impersonated session.                  |
