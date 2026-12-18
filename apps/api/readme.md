# API

`apps/api` is the Hono application that owns authentication, business rules, and
database writes. The routes are in the [API reference](../../docs/api.md). The
code layout is in [Architecture](../../ARCHITECTURE.md#api-structure).

## Run

Set up the environment as described in [Setup](../../docs/setup.md), then:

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
suite clears every table when it starts.
[Setup](../../docs/setup.md#run-the-tests) says where the database comes from.

## Deploy

The Vercel project `waste-api` deploys the API from its Git integration:
`master` goes to production at `https://lima-api.vercel.app`. Other branches get
no deployment: each one, even a skipped build, counts toward the team's 100
deployments a day, and CI already tests the API. [`vercel.json`](vercel.json)
skips a master build when nothing under `apps/api`, `packages/database`,
`packages/email` or `bun.lock` changed, and runs the functions in São Paulo
(`gru1`), next to the database.

The database is a Neon project in São Paulo, attached through the Vercel
Marketplace. The integration sets `DATABASE_URL`, which goes through Neon's
pooler, and `DATABASE_URL_UNPOOLED`, a direct connection. Run migrations against
production with the direct one:

```sh
vercel env pull .env.production --environment production
# copy the DATABASE_URL_UNPOOLED value into DATABASE_URL, then:
bun --env-file=.env.production --filter @lima-garbage/database db:migrate
```

Set `BETTER_AUTH_SECRET` and `RESEND_API_KEY` in the Vercel project's
environment variables. Route proposals also need `OSRM_URL`, the address of an
OSRM server prepared as in
[Self-hosting](../../docs/self-hosting.md#route-proposals).
