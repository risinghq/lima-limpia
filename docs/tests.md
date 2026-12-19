# Tests

```sh
mise run test
```

The suite needs no PostgreSQL, no `.env` and no environment variables.

To run one package:

```sh
bun --filter @lima-garbage/api test
bun --filter @lima-garbage/database test
```

The API runner passes extra arguments to `bun test`, so a file name runs one
file:

```sh
bun --filter @lima-garbage/api test support.test.ts
```

## Test database

Each run starts an in-memory [PGlite](https://pglite.dev) database, applies
every migration in
[`packages/database/migrations`](../packages/database/migrations), serves it on
a free local port and discards it at the end. Nothing is written to disk, and
runs share no data.

The API runner also starts the API on a free local port and waits for
`/api/health` before it runs the files in sequence. Each suite clears every
table when it starts. The runner and the database package's Bun preload set
`DATABASE_URL`, `PORT`, `API_BASE_URL` and the other variables the API needs,
replacing any value in your environment. A development API on port 4000 does not
interfere.

The code is in [`packages/database/testing`](../packages/database/testing) and
[`apps/api/test-runner.ts`](../apps/api/test-runner.ts).
