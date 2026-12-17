# Lima Limpia

Lima Limpia is a waste-collection system for Peruvian municipalities. Municipal
staff manage trucks, routes, and drivers from a web dashboard. Citizens follow
active trucks and report missed collections from a mobile app. Several
municipalities run on one deployment and each sees only its own data.

An HTTP API in `apps/api` owns authentication, business rules, and every write
to PostgreSQL. The web and mobile apps are clients of that API.

## Install

You need [Bun](https://bun.sh) 1.4 and a PostgreSQL database.

```sh
git clone https://github.com/empiricalhq/lima-limpia.git
cd lima-limpia
cp .env.example .env
bun install
```

Open `.env` and set three values. The template leaves them empty or as
placeholders, and the scripts and the API stop without them:

- `DATABASE_URL`: your PostgreSQL connection string.
- `BETTER_AUTH_SECRET`: a random string. `openssl rand -base64 32` prints one.
- `RESEND_API_KEY`: a [Resend](https://resend.com/api-keys) API key. The API
  sends the password-reset email with it.

Then create the schema, a municipality, and sample data, and start the API:

```sh
bun --filter @lima-garbage/database db:migrate
bun --filter @lima-garbage/database setup:municipality
bun --filter @lima-garbage/database db:seed
bun --filter @lima-garbage/api dev
```

`setup:municipality` creates a municipality and its first owner. `db:seed` adds
sample trucks, a route, and users to the oldest municipality.
[Setup](docs/setup.md) covers the web dashboard, the Android apps, and the
support account.

## Try it

With the API running, check that it is up:

```sh
curl http://localhost:4000/api/health
```

```json
{ "status": "ok", "timestamp": "2026-10-06T17:21:29.825Z" }
```

List the routes of every municipality. The public routes need no sign-in:

```sh
curl http://localhost:4000/api/public/routes
```

The seeded route runs Monday to Saturday at 08:00, Lima time. Its first two
schedules are:

```json
{
  "data": [
    {
      "id": "l5vfb0i14g34k2x5t6qlktwz",
      "name": "Ruta Centro Lima",
      "estimated_duration_minutes": 180,
      "municipality_id": "org1",
      "municipality_name": "Miraflores",
      "schedules": [
        { "day_of_week": 1, "start_time": "08:00" },
        { "day_of_week": 2, "start_time": "08:00" }
      ]
    }
  ]
}
```

`/api/public/positions` lists the trucks on that route while a driver reports
locations. The full route list is in the [API reference](docs/api.md).

## Features

- Multi-municipality tenancy. Every staff query is scoped to one municipality,
  and the database rejects rows that mix two.
- Staff roles `owner`, `admin`, `supervisor`, and `driver`, with permissions per
  route.
- Routes with ordered waypoints and weekly schedules, and assignments that pair
  a route, a truck, and a driver.
- Live truck locations from the driver's active assignment.
- A public, sign-in-free read of routes, live trucks, and arrival times at a
  point, for the map.
- Citizen reports of missed collections and illegal dumping, routed to the
  municipality whose district contains them.
- A support role that reads every municipality and acts only by impersonating a
  user, with an audit trail.
- Password-reset email rendered from React Email templates.

## Repository

| Path                                     | Contents                                                        |
| ---------------------------------------- | --------------------------------------------------------------- |
| [`apps/api`](apps/api)                   | Hono API: authentication, business rules, database writes.      |
| [`apps/web`](apps/web)                   | Next.js dashboard for municipal staff and the public map.       |
| [`apps/android`](apps/android)           | Native Android apps: the driver's route and the residents' map. |
| [`apps/ios`](apps/ios)                   | Native iPhone app for residents, in SwiftUI.                    |
| [`packages/database`](packages/database) | Drizzle schema, migrations, setup and seed scripts.             |
| [`packages/email`](packages/email)       | React Email templates.                                          |
| [`datasets`](datasets)                   | Marimo notebooks on public waste and population data.           |

## Documentation

- [Manual](docs/readme.md): setup, API reference, authentication, tenancy,
  support access, and assignments.
- [Architecture](ARCHITECTURE.md): the code map.
- [Contributing](CONTRIBUTING.md): checks and pull requests.

## License

[MIT](LICENSE)

## Maintainers

- [David Duran](https://github.com/totallynotdavid)
- [Pedro Rojas F](https://github.com/PedroRojasF)
