# One image per server process, built from the whole workspace. `compose.yaml` builds both.
# Node runs Next.js and Bun runs the API and the database scripts, matching mise.toml.

FROM node:26.15.0-slim AS base
COPY --from=oven/bun:1.4.5 /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app

FROM base AS deps
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/api-types/package.json packages/api-types/
COPY packages/database/package.json packages/database/
COPY packages/email/package.json packages/email/
RUN bun install --frozen-lockfile

FROM deps AS source
COPY . .

# The API also carries the database package, so migrations and setup scripts run from this image.
FROM source AS api
ENV NODE_ENV=production
WORKDIR /app/apps/api
EXPOSE 4000
CMD ["bun", "src/cmd/server.ts"]

FROM source AS web
# Next.js inlines NEXT_PUBLIC_* values at build time, so the public origin is a build argument.
ARG PUBLIC_URL=http://localhost:3000
ENV NEXT_PUBLIC_BASE_URL=$PUBLIC_URL \
    NEXT_PUBLIC_APP_URL=$PUBLIC_URL \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /app/apps/web
RUN API_BASE_URL=http://api:4000 bun run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["bun", "run", "start"]
