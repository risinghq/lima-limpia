# Lima Limpia

Lima Limpia is a waste-collection system for Peruvian municipalities. Municipal
staff manage trucks, routes and drivers from a web dashboard. Citizens follow
active trucks and report missed collections from a native Android or iPhone app.
Several municipalities share one deployment and each sees only its own data.

An HTTP API owns authentication, business rules and every database write. The
web and mobile apps are clients of that API.

## Install

You need [Bun](https://bun.sh) and a PostgreSQL database with PostGIS. The
[setup guide](docs/setup.md) lists the environment values to put in `.env`.

```sh
git clone https://github.com/empiricalhq/lima-limpia.git
cd lima-limpia
cp .env.example .env
bun install
bun --filter @lima-garbage/database db:migrate
bun --filter @lima-garbage/database setup:municipality
bun --filter @lima-garbage/database db:seed
bun --filter @lima-garbage/api dev
```

## Example

With the API running, list the routes of every municipality. The public routes
need no sign-in:

```sh
curl http://localhost:4000/api/public/routes
```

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

## Features

- Multi-municipality tenancy. Every staff query is scoped to one municipality,
  and the database rejects rows that mix two.
- Staff roles `owner`, `admin`, `supervisor` and `driver`, with permissions per
  route.
- Routes with ordered waypoints and weekly schedules, and assignments that pair
  a route, a truck and a driver.
- Route proposals that follow the street network, from an OSRM server.
- Live truck locations from the driver's active assignment.
- A public, sign-in-free read of routes, live trucks and arrival times at a
  point, for the map.
- A push alert when a truck is about ten minutes from a citizen's saved place.
- Citizen reports of missed collections and illegal dumping, routed to the
  municipality whose district contains them.
- A scorecard of service findings per route, and a metropolitan view across
  district municipalities.
- A support role that reads every municipality and acts only by impersonating a
  user, with an audit trail.
- Password-reset email rendered from React Email templates.

## Documentation

- [Manual](docs/readme.md): setup, API reference, authentication, tenancy,
  deployment and the rest.
- [Architecture](docs/architecture.md): the code map.
- [Contributing](.github/contributing.md): checks and pull requests.

## License

[MIT](LICENSE)

## Maintainers

- [David Duran](https://github.com/totallynotdavid)
- [Pedro Rojas F](https://github.com/PedroRojasF)
