# API

`apps/api` is the Hono application that owns authentication, business rules, and
database writes. The routes are in the [API reference](../../docs/api.md). The
code layout is in [Architecture](../../docs/architecture.md#api-structure).

## Run

Set up the environment as [Setup](../../docs/setup.md) describes, then:

```sh
bun --filter @lima-garbage/api dev
```

The server listens on `http://localhost:4000`. `dev` reloads on change and reads
the root `.env`. `start` runs the server once without reloading.

## Test

```sh
bun --filter @lima-garbage/api test
```

[`test-runner.ts`](test-runner.ts) starts the test database and the server
against it, waits for the server, then runs the test files in sequence. Each
suite clears every table when it starts. [Tests](../../docs/tests.md) says where
the database comes from.

## Deploy

[Deploy](../../docs/deploy.md) covers the Vercel project, the Neon database and
production migrations.
