# Setup

This page takes a clean checkout to a running API, web dashboard, and database
with sample data.

## Requirements

- [Bun](https://bun.sh) 1.4. [`mise.toml`](../mise.toml) pins the version, and
  `mise install` provides it.
- A PostgreSQL database with PostGIS to run the API: a local `postgis/postgis`
  container or a Neon branch. The tests do not need one.

## Configure

```sh
cp .env.example .env
bun install
```

The template leaves `BETTER_AUTH_SECRET` and `RESEND_API_KEY` empty and
`DATABASE_URL` as a placeholder. Set these values in `.env` before you run a
script or the API. `openssl rand -base64 32` prints a random secret.

| Variable             | Required | Default                                       | Use                                        |
| -------------------- | -------- | --------------------------------------------- | ------------------------------------------ |
| `DATABASE_URL`       | yes      |                                               | PostgreSQL connection string.              |
| `BETTER_AUTH_SECRET` | yes      |                                               | Signs sessions. Use a random value.        |
| `RESEND_API_KEY`     | yes      |                                               | Sends the password-reset email.            |
| `BETTER_AUTH_URL`    | no       | `http://localhost:4000`                       | Public origin of the API.                  |
| `EMAIL_FROM`         | no       | `onboarding@resend.dev`                       | Sender address.                            |
| `EMAIL_FROM_NAME`    | no       | `Lima Limpia`                                 | Sender name.                               |
| `RESEND_BASE_URL`    | no       | `https://api.resend.com`                      | Resend endpoint. Tests point it at a fake. |
| `PORT`               | no       | `4000`                                        | API port.                                  |
| `CORS_ORIGINS`       | no       | `http://localhost:3000,http://localhost:4000` | Origins the API answers with CORS headers. |
| `TRUSTED_ORIGINS`    | no       | `http://localhost:3000,http://localhost:4000` | Origins Better Auth accepts requests from. |

The API reads [`config.ts`](../apps/api/src/internal/shared/config/config.ts)
and exits at startup when a required value is missing.

## Create the database

```sh
bun --filter @lima-garbage/database db:migrate
```

The database needs the PostGIS extension available: a migration runs
`CREATE EXTENSION postgis`. Neon provides it, and a local container needs an
image that bundles it, such as `postgis/postgis`.

## Create a municipality

A municipality is an organization with one first owner. No HTTP route creates
one, so the operator runs the interactive script once per municipality:

```sh
bun --filter @lima-garbage/database setup:municipality
```

It asks for the municipality's name and slug, and the owner's name, email, and
password. The owner can sign in to the dashboard at once.

## Load the district

A citizen report goes to the municipality whose district contains it, so each
municipality needs its district boundary. The repository holds INEI's district
limits in `datasets/src/public/geojson/distrital.geojson`. Load one district by
its ubigeo, here Miraflores:

```sh
bun --filter @lima-garbage/database setup:boundary miraflores --district 150122
```

To load every polygon in a GeoJSON file of your own, pass the file instead:

```sh
bun --filter @lima-garbage/database setup:boundary miraflores ./miraflores.geojson
```

The first argument is the municipality's slug. `--district` also takes a file
after the slug, read the same way. Loading again replaces the district, and the
file name, with the ubigeo when given, is recorded as its source. Without a
district, the municipality receives no citizen reports.

## Link districts to a metropolitan municipality

A metropolitan municipality reads the scorecards and service findings of the
district municipalities under it. Create it like any municipality, then link
each district by slug:

```sh
bun --filter @lima-garbage/database setup:metropolitan lima-metropolitana miraflores surco
```

Running it again with a district already under the same metropolitan
municipality changes nothing. A district answers to one metropolitan
municipality at most, so a district linked to another is refused, and nothing is
linked unless every slug exists.

## Create a support account

The platform support team reads every municipality and changes data only by
impersonating a user. See [Support access](support.md). The account must be new:

```sh
bun --filter @lima-garbage/database setup:support
bun --filter @lima-garbage/database setup:support --revoke support@example.com
```

The second command demotes the account to `citizen` and deletes its sessions.

## Add sample data

`db:seed` adds trucks, a route with its weekly schedule, an assignment, and
users to the oldest municipality. When that municipality has no district, it
loads Cercado de Lima (150101). It also creates the other 42 district
municipalities of Lima province with their INEI districts and links them under
the oldest municipality. Santa Anita gets no district: INEI's file has no shape
for it. Run it only against a development database.

```sh
bun --filter @lima-garbage/database db:seed
```

The seeded users share the password `password123`:

| Email                    | Role       | Scope                      |
| ------------------------ | ---------- | -------------------------- |
| `supervisor@example.com` | supervisor | The oldest municipality.   |
| `driver@example.com`     | driver     | The oldest municipality.   |
| `citizen@example.com`    | citizen    | No municipality; sees all. |

## Run the API

```sh
bun --filter @lima-garbage/api dev
```

```sh
curl http://localhost:4000/api/health
```

```json
{ "status": "ok", "timestamp": "2026-10-06T17:21:29.825Z" }
```

## Drive a truck without a phone

`simulate` signs in as a driver and drives today's assignment along its
waypoints through the same endpoints the driver app calls. It starts a scheduled
assignment first. Run it while the API is up:

```sh
bun --filter @lima-garbage/api simulate
```

By default it sends one fix every 10 seconds at 20 km/h, so the dashboard map
moves as it would with a real truck. `--replay` sends the whole trip at once,
dated so it ends now, which fills the location history for the dashboard and the
reports. `--complete` completes the assignment at the end. `--speed-kmh`,
`--interval`, `--email`, `--password` and `--base-url` override the defaults,
which match the seeded driver on `http://localhost:4000/api`.

## Run the web dashboard

The dashboard reads its own environment file. Copy the template and start it in
a second terminal:

```sh
cp apps/web/env.example apps/web/.env.local
bun --filter @lima-garbage/web dev
```

`API_BASE_URL` in that file must point at the API. The dashboard listens on
`http://localhost:3000`. Sign in with the owner from `setup:municipality`.
Owners, admins, and supervisors can sign in. See
[`apps/web`](../apps/web/readme.md).

## Run the Android apps

The driver and citizen apps are native Android builds that talk to the API on
port 4000. See [`apps/android`](../apps/android/readme.md).

## Run the iOS app

The citizen app for iPhone builds on macOS with Xcode and XcodeGen. Its
`LimaKit` tests also run on Linux. See [`apps/ios`](../apps/ios/readme.md).

## Run the tests

`mise run test`, and therefore `mise run check`, needs no PostgreSQL, no `.env`
and no environment variables. Each test run starts an in-memory
[PGlite](https://pglite.dev) database, applies every migration in
[`packages/database/migrations`](../packages/database/migrations) to it, serves
it on a free local port, and discards it when the run ends. Nothing is written
to disk, so no run leaves a database behind, and runs do not share data.

The API runner also starts the API server on a free local port and waits for
`/api/health` before it runs the tests. It sets `PORT`, `API_BASE_URL` and the
other origin variables for that port. Both the API runner and the database
package's Bun preload set `DATABASE_URL` and the other variables the API needs,
replacing any value of those variables in your environment. Two runs started at
the same time share nothing, and a development API on port 4000 does not
interfere. The code is in
[`packages/database/testing`](../packages/database/testing).

To run the test suites alone:

```sh
bun --filter @lima-garbage/api test
bun --filter @lima-garbage/database test
```
