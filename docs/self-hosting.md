# Self-hosting

A municipality can run its own deployment with Docker Compose. `compose.yaml`
starts PostGIS, runs the migrations, and serves the API and the web dashboard.
The citizen and driver apps are built separately; see their readmes.

## Configure

Create `.env` next to `compose.yaml`. Compose reads it on its own.

| Variable              | Required | Purpose                                                                              |
| --------------------- | -------- | ------------------------------------------------------------------------------------ |
| `BETTER_AUTH_SECRET`  | yes      | Signs sessions. Generate one with `openssl rand -base64 32`.                         |
| `RESEND_API_KEY`      | yes      | Sends sign-in and invitation email through Resend.                                   |
| `POSTGRES_PASSWORD`   | no       | Database password. Defaults to `postgres`; set it on a shared machine.               |
| `PUBLIC_URL`          | no       | Where users open the dashboard. Defaults to `http://localhost:3000`.                 |
| `API_URL`             | no       | Where the phone apps reach the API. Defaults to `http://localhost:4000`.             |
| `WEB_PORT`            | no       | Host port for the dashboard. Defaults to 3000.                                       |
| `API_PORT`            | no       | Host port for the API. Defaults to 4000.                                             |
| `EMAIL_FROM`          | no       | Sender address for email.                                                            |
| `EMAIL_FROM_NAME`     | no       | Sender name for email.                                                               |
| `HOSTED_DATABASE_URL` | no       | A managed database in place of the local one. See below.                             |
| `OSRM_URL`            | no       | The routing server for route proposals. See below.                                   |
| `OSRM_HEADERS`        | no       | Headers for a routing server behind an access proxy. See below.                      |
| `FCM_SERVICE_ACCOUNT` | no       | Firebase credentials for push alerts to citizens. See [Push alerts](push-alerts.md). |

Next.js writes `PUBLIC_URL` into the dashboard when the image is built. Rebuild
the web image after changing it.

## Start

```sh
docker compose up -d --build
```

The `migrate` service applies the migrations and exits before the API starts.
The database lives in the `db-data` volume, so it survives a restart. Check the
API at `http://localhost:4000/api/health` and sign in at
`http://localhost:3000/signin`.

To update, pull the new code and run the same command again.

## Create the first municipality

The scripts from [Database](database.md) run in the `setup` service, which uses
the API image and the same database:

```sh
docker compose run --rm setup bun run setup:municipality
docker compose run --rm setup bun run setup:boundary miraflores --district 150122
docker compose run --rm setup bun run setup:support
```

A metropolitan deployment creates each municipality, then links the districts:

```sh
docker compose run --rm setup bun run setup:metropolitan lima-metropolitana miraflores surco
```

## Use a hosted database

To use a managed Postgres with PostGIS instead of the `db` service, set
`HOSTED_DATABASE_URL` in `.env`. It has its own name because the development
`DATABASE_URL` points at localhost, which a container cannot reach. The API and
the `migrate` and `setup` services use it in place of the local database. TLS
follows the URL's `sslmode`, so a hosted database needs `sslmode=require` in it.

## Route proposals

Route proposals reorder a route's stops by driving time. They need an OSRM
server built from a road extract. Without `OSRM_URL`, the dashboard says that
routing is not configured, and everything else works.

A route with a depot (`depot_lat`, `depot_lng`) ends there. A proposal keeps
the depot as the last point and reorders only the stops before it.

The `osrm` service runs under the `routing` profile and serves `./osrm`. Prepare
the files once from the Peru extract on Geofabrik. The extract is about 250 MB.
Preparing it takes about five minutes, and the extract step needs about 7 GB of
memory:

```sh
mkdir -p osrm
curl -L -o osrm/region.osm.pbf https://download.geofabrik.de/south-america/peru-latest.osm.pbf
docker compose run --rm osrm osrm-extract -p /opt/car.lua /data/region.osm.pbf
docker compose run --rm osrm osrm-partition /data/region.osrm
docker compose run --rm osrm osrm-customize /data/region.osrm
```

Then set `OSRM_URL=http://osrm:5000` in `.env` and start with the profile:

```sh
docker compose --profile routing up -d
```

An OSRM server on another machine can sit behind an access proxy. Put the
headers the proxy expects in `OSRM_HEADERS` as one line of JSON, and the API
sends them with every request. A Cloudflare Access service token looks like
this:

```sh
OSRM_HEADERS='{"CF-Access-Client-Id":"<id>.access","CF-Access-Client-Secret":"<secret>"}'
```

Repeat the preparation to pick up newer roads. A planner approves each proposal
before it changes a route.

## Push alerts

Set `FCM_SERVICE_ACCOUNT` in `.env` as [Push alerts](push-alerts.md) describes.

## Photos

Photos that citizens attach to reports are stored in the database, so a
deployment needs no object store.
