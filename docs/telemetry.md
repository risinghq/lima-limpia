# Request timing

Every API response carries a `Server-Timing` header that shows where the request
spent its time:

```sh
curl -sI https://lima-api.vercel.app/api/public/routes | rg -i server-timing
```

```
server-timing: total;dur=2010.1, boot;dur=3942.1
```

A request that queries the database adds `conn` and `db`, each with the number
of checkouts as `desc`.

| Metric  | Meaning                                                                                          |
| ------- | ------------------------------------------------------------------------------------------------ |
| `total` | The whole request, in milliseconds.                                                              |
| `conn`  | Time waiting for a pool client. `desc` is the number of checkouts.                               |
| `db`    | Time a client was held, which covers the queries. `desc` is the count.                           |
| `auth`  | The session and role lookup.                                                                     |
| `boot`  | Process uptime. It appears on the first request an instance serves, so it measures a cold start. |

`conn` plus `db` is the database cost of the request. A large `conn` means the
pool is exhausted.

## How it is collected

[`server-timing.ts`](../apps/api/src/internal/shared/telemetry/server-timing.ts)
keeps each request's timings in an `AsyncLocalStorage`. `instrumentPool` wraps
`pool.connect`, which `pool.query` and Better Auth's Kysely dialect both call,
so every query is counted.

`pg` runs its callbacks in the async context of the socket, which belongs to
whichever request opened the connection. The wrapper therefore captures the
request's timings when `connect` is called and charges the checkout to it, and
does not read them when the client returns.
