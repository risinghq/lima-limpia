# Deploy

The API runs on Vercel and the database on Neon. The web dashboard is a second
Vercel project.

## API

The Vercel project `waste-api` deploys from its Git integration. The `deploy`
branch goes to production at `https://lima-api.vercel.app`. Other branches get
no deployment.

Every build counts toward the Hobby plan's 100 a day, including a build that
`ignoreCommand` skips, so master does not deploy on each merge. The
[`Deploy` workflow](../.github/workflows/deploy.yml) fast-forwards `deploy` to
master every three hours, and after each `Migrate` run, when `apps/api`,
`apps/web`, `packages` or `bun.lock` changed. Run it from the Actions tab to
deploy at once. Both Vercel projects use `deploy` as their production branch.

[`vercel.json`](../apps/api/vercel.json) skips a `deploy` build when nothing
under `apps/api`, `packages/database`, `packages/email` or `bun.lock` changed.
It runs the functions in São Paulo (`gru1`), next to the database.

Set these in the project's environment variables:

- `BETTER_AUTH_SECRET` and `RESEND_API_KEY`.
- `BETTER_AUTH_URL`, `CORS_ORIGINS` and `TRUSTED_ORIGINS` for the public
  origins.
- `OSRM_URL` for route proposals, as
  [Self-hosting](self-hosting.md#route-proposals) shows.
- `FCM_SERVICE_ACCOUNT` for [push alerts](push-alerts.md).

[Configuration](configuration.md) lists every value.

## Database

The database is a Neon project in São Paulo, attached through the Vercel
Marketplace. The integration sets two values:

| Variable                | Connection              |
| ----------------------- | ----------------------- |
| `DATABASE_URL`          | Through Neon's pooler.  |
| `DATABASE_URL_UNPOOLED` | Direct to the database. |

The API uses `DATABASE_URL`. `db:migrate` uses `DATABASE_URL_UNPOOLED` when it
is set, since a migration needs a session connection.

The hosted deployment migrates itself: the `Migrate` workflow runs `db:migrate`
when a push to master changes `packages/database/migrations`, with the
repository secret `DATABASE_URL_UNPOOLED`. Run it by hand from the Actions tab
when needed.

To migrate another deployment, use a file that holds its production values:

```sh
vercel env pull .env.production --environment production
bun --env-file=.env.production --filter @lima-garbage/database db:migrate
rm .env.production
```

The file holds secrets. Keep it out of git and delete it after the migration.

## Web dashboard

The Vercel project `waste` deploys the dashboard from `apps/web` to
`https://limalimpia.vercel.app`. Set `API_BASE_URL` to the API's origin.
