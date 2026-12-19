# Manual

1. [Setup](setup.md): install, configure and run the API.
2. [Configuration](configuration.md): every environment value.
3. [Database](database.md): migrate, create a municipality, load a district,
   link districts and create a support account.
4. [Sample data](sample-data.md): seed a development database and drive a truck
   without a phone.
5. [Tests](tests.md): run the suites.
6. [Deploy](deploy.md): Vercel, Neon and production migrations.
7. [Self-hosting](self-hosting.md): run a whole deployment with Docker Compose.
8. [API reference](api.md): every route, with request fields and sample
   responses.
9. [Authentication](authentication.md): sessions, roles, and which Better Auth
   routes are mounted.
10. [Tenancy](tenancy.md): how one deployment keeps municipalities apart.
11. [Support access](support.md): the support role, impersonation, and its audit
    log.
12. [Assignments and locations](assignments.md): the assignment lifecycle and
    when a truck location counts as live.
13. [Push alerts](push-alerts.md): enable arrival alerts for citizens.
14. [Route tracking](route-tracking.md): the planned position, delays and the
    staff view.
15. [Request timing](telemetry.md): the `Server-Timing` header.
16. [Coverage planning](coverage.md): trucks needed per district and city.
17. [Traffic](traffic.md): hour-of-week factors and the best start for a route.

Each workspace has its own readme for running and building it:
[`apps/api`](../apps/api/readme.md), [`apps/web`](../apps/web/readme.md),
[`apps/android`](../apps/android/readme.md),
[`apps/ios`](../apps/ios/readme.md),
[`packages/database`](../packages/database/readme.md),
[`packages/email`](../packages/email/readme.md), and
[`datasets`](../datasets/readme.md).

The code map is in [Architecture](architecture.md). Checks and pull requests are
in [Contributing](../.github/contributing.md).
