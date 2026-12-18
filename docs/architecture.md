# Architecture

Lima Limpia has one data owner: `apps/api`. The clients render screens and send
HTTP requests. They do not write to the database.

## Runtime flow

```mermaid
flowchart LR
    citizen[Citizen app] --> api[apps/api]
    driver[Driver app] --> api
    web[Web dashboard] --> api
    api --> postgres[(PostgreSQL + PostGIS<br/>Neon in production)]
    api --> osrm[OSRM]
    api --> fcm[FCM]
    api --> email[packages/email]
    database[packages/database<br/>schema and migrations] -. applied by tooling .-> postgres
```

| Path                | Responsibility                                                                                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api`          | The Hono application: authentication, authorization, validation, business rules, and persistence.                                                                     |
| `apps/web`          | Next.js dashboard and the public map at `/mapa`. Server components and server actions call the API and pass the session cookie through. `src/proxy.ts` guards routes. |
| `apps/android`      | Kotlin and Compose apps. `core` holds the API client, with models generated from `apps/api/openapi.json`; `driver` and `citizen` are the apps.                        |
| `apps/ios`          | The SwiftUI citizen app. The `LimaKit` package holds the API client, generated from `apps/api/openapi.json`, and the logic, tested on Linux and macOS.                |
| `packages/database` | Drizzle schema, migrations, the shared Better Auth setup, and the `setup:*` and `db:seed` scripts.                                                                    |
| `packages/email`    | React Email templates and the `renderPasswordReset` renderer the API calls.                                                                                           |
| `datasets`          | Marimo notebooks. They share no code with the rest.                                                                                                                   |

Only `apps/api` imports `@lima-garbage/database`. The web, citizen and Android
apps reach data through the API.

## API structure

Code lives under [`apps/api/src/internal`](../apps/api/src/internal):

```text
cmd/server.ts            entry point
container/container.ts   composition root
domains/<name>/
  handler.ts             HTTP routes and request parsing
  service.ts             business rules and failure decisions
  repository.ts          database access
  queries.ts             Kysely queries
  schemas.ts             Zod request schemas
  models.ts              TypeScript types
shared/
  config/                environment loading
  database/              the Kysely client, the pg pool, PostGIS helpers
  middleware/            authentication, permission, and CORS middleware
  services/              email, push and OSRM clients
  telemetry/             Server-Timing metrics
  tenancy/               scopes and scoped queries
  utils/                 errors, response helpers, validation
```

A domain has only the files it needs. `admin`, `auth`, `citizen`, `driver`,
`findings`, `health`, `metropolitan`, `public`, `route-proposals`, and `support`
expose handlers, and [`app.ts`](../apps/api/src/app.ts) mounts them under
`/api`. `trucks`, `routes`, `assignments`, `issues`, `locations`,
`municipalities`, `users`, and `alerts` provide repositories and services that
those handlers use.

`public` serves the map without a session. Its geometry runs in PostGIS: each
route stores its `path` as a line, and arrival times come from where a point and
a truck fall along that line.

[`container.ts`](../apps/api/src/internal/container/container.ts) creates the
database, repositories, services, middleware, and handlers. Register each new
dependency there.

Repositories run Kysely queries on the `pg` pool. PostGIS and JSON fragments use
the `sql` tag, and
[`points.ts`](../apps/api/src/internal/shared/database/points.ts) turns a line
into coordinate pairs. Drizzle defines the schema and migrations and builds no
API queries. `Database.transaction` runs related writes together.

Services throw `AppError` subclasses from
[`errors.ts`](../apps/api/src/internal/shared/utils/errors.ts). `app.ts` turns
them into `{ "error": "..." }` responses.

## A protected request

```mermaid
flowchart TD
    request[Protected request] --> apiAuth[API auth middleware]
    apiAuth --> impersonated{Impersonated session?}
    impersonated -->|"older than 15 minutes, or impersonator no longer support"| refused[401]
    impersonated -->|"yes, otherwise"| audit[Audit row before every write]
    impersonated -->|no| organization
    audit --> organization{Active organization?}
    organization -->|yes| staff[Staff route<br/>member.role check]
    organization -->|no| citizen[Citizen route]
    staff --> scope[OrganizationScope of the active organization]
    citizen --> global[allOrganizations for trucks<br/>the containing district's municipality for reports]
    apiAuth --> supportRoute[Support route<br/>own session, user.role support]
    supportRoute --> supportScope[OrganizationScope named in the URL<br/>or the unassigned scope, reads only]
    scope --> rules[Business rules and database]
    global --> rules
    supportScope --> rules
```

The pieces are described in [Authentication](authentication.md),
[Tenancy](tenancy.md), and [Support access](support.md).

## Database

Change the schema in
[`packages/database/src/schema`](../packages/database/src/schema), generate a
migration, review the SQL, and apply it to the intended database. Each migration
SQL file has a matching entry in
[`migrations/meta/_journal.json`](../packages/database/migrations/meta/_journal.json).
The [database readme](../packages/database/readme.md) covers the commands.

The schema holds tables for authentication, organizations, district boundaries,
routes and their schedules, assignments, trucks, locations, issues, messages,
push tokens, citizen profiles, and the support audit log.
