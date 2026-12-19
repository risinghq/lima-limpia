# Database

Commands run from the repository root. Each one reads `DATABASE_URL` from
`.env`. [Configuration](configuration.md) lists the values.

## Migrate

```sh
bun --filter @lima-garbage/database db:migrate
```

A migration runs `CREATE EXTENSION postgis`, so the database must offer it. Neon
does. A local container needs an image that bundles it, such as
`postgis/postgis`.

## Create a municipality

A municipality is an organization with one first owner. No HTTP route creates
one.

```sh
bun --filter @lima-garbage/database setup:municipality
```

The script asks for the municipality's name and slug, and the owner's name,
email and password. The owner can sign in to the dashboard at once.

## Load a district

A citizen report goes to the municipality whose district contains it. Without a
district, the municipality receives no reports. The repository holds the
district limits in `datasets/src/public/geojson/lima-districts.geojson`.

```sh
bun --filter @lima-garbage/database setup:boundary miraflores --district 150122
```

The first argument is the municipality's slug. `--district` takes an ubigeo. To
load every polygon of a GeoJSON file instead, pass the file:

```sh
bun --filter @lima-garbage/database setup:boundary miraflores ./miraflores.geojson
```

`--district` also accepts a file after the slug. Loading again replaces the
district. The file name, with the ubigeo when given, is recorded as its source.

## Load street lengths

`setup:streets` fills `district_street_length` from an OpenStreetMap extract.
[Coverage planning](coverage.md#street-data) shows how to make the file.

```sh
bun --filter @lima-garbage/database setup:streets lima-streets.geojsonl
```

## Link districts to a metropolitan municipality

A metropolitan municipality reads the scorecards and service findings of the
districts under it. Create it like any municipality, then link each district by
slug:

```sh
bun --filter @lima-garbage/database setup:metropolitan lima-metropolitana miraflores surco
```

Linking a district already under the same metropolitan municipality changes
nothing. A district answers to one metropolitan municipality, so a district
linked to another is refused. Nothing is linked unless every slug exists.

## Create a support account

The support team reads every municipality and changes data only by impersonating
a user. [Support access](support.md) describes the role.

```sh
bun --filter @lima-garbage/database setup:support
bun --filter @lima-garbage/database setup:support --revoke support@example.com
```

The account must be new. `--revoke` demotes the account to `citizen` and deletes
its sessions.
