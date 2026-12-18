# Setup

```sh
cp .env.example .env
bun install
```

[`mise.toml`](../mise.toml) pins Bun, and `mise install` provides it. The API
needs a PostgreSQL database with PostGIS: a local `postgis/postgis` container or
a Neon branch. The tests need none.

Set `DATABASE_URL`, `BETTER_AUTH_SECRET` and `RESEND_API_KEY` in `.env`.
`openssl rand -base64 32` prints a random secret.
[Configuration](configuration.md) lists every value.

## Run the API

```sh
bun --filter @lima-garbage/database db:migrate
bun --filter @lima-garbage/api dev
```

```sh
curl http://localhost:4000/api/health
```

```json
{ "status": "ok", "timestamp": "2026-10-06T17:21:29.825Z" }
```

## Next steps

1. [Create a municipality and load its district](database.md).
2. [Add sample data](sample-data.md) to a development database.
3. Run the web dashboard, [`apps/web`](../apps/web/readme.md).
4. Run the Android apps, [`apps/android`](../apps/android/readme.md), or the iOS
   app, [`apps/ios`](../apps/ios/readme.md).
5. [Run the tests](tests.md).
