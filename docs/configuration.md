# Configuration

The API reads its settings from environment variables. Locally they come from
the root `.env`:

```sh
cp .env.example .env
openssl rand -base64 32   # a value for BETTER_AUTH_SECRET
```

The API exits at startup when a required value is missing.
[`config.ts`](../apps/api/src/internal/shared/config/config.ts) loads them.

| Variable                  | Required | Default                                       | Use                                                                      |
| ------------------------- | -------- | --------------------------------------------- | ------------------------------------------------------------------------ |
| `DATABASE_URL`            | yes      |                                               | PostgreSQL connection string. TLS follows its `sslmode`.                 |
| `BETTER_AUTH_SECRET`      | yes      |                                               | Signs sessions. Use a random value.                                      |
| `RESEND_API_KEY`          | yes      |                                               | Sends the password-reset email.                                          |
| `BETTER_AUTH_URL`         | no       | `http://localhost:4000`                       | Public origin of the API.                                                |
| `EMAIL_FROM`              | no       | `onboarding@resend.dev`                       | Sender address.                                                          |
| `EMAIL_FROM_NAME`         | no       | `Lima Limpia`                                 | Sender name.                                                             |
| `RESEND_BASE_URL`         | no       | `https://api.resend.com`                      | Resend endpoint. Tests point it at a fake.                               |
| `PORT`                    | no       | `4000`                                        | API port.                                                                |
| `CORS_ORIGINS`            | no       | `http://localhost:3000,http://localhost:4000` | Origins the API answers with CORS headers.                               |
| `TRUSTED_ORIGINS`         | no       | `http://localhost:3000,http://localhost:4000` | Origins Better Auth accepts requests from.                               |
| `DB_STATEMENT_TIMEOUT_MS` | no       | `10000`                                       | Cancels a query that runs longer.                                        |
| `OSRM_URL`                | no       |                                               | OSRM server for route proposals. Without it they answer 503.             |
| `OSRM_HEADERS`            | no       |                                               | One-line JSON of headers sent to OSRM, such as an access proxy's token.  |
| `FCM_SERVICE_ACCOUNT`     | no       |                                               | Firebase service account JSON on one line. Without it, no alert is sent. |
| `FCM_URL`                 | no       | `https://fcm.googleapis.com`                  | FCM endpoint. Tests point it at a fake.                                  |

Build an OSRM server as [Self-hosting](self-hosting.md#route-proposals) shows.
Push alerts are in [Push alerts](push-alerts.md).

## Web dashboard

The dashboard reads its own file:

```sh
cp apps/web/env.example apps/web/.env.local
```

`API_BASE_URL` in that file must point at the API.
