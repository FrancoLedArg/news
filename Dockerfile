# The production app image (ADR 0001), shaped like Next.js's with-docker example (output: 'standalone').
# Node must match .nvmrc: pnpm refuses other versions (engineStrict in pnpm-workspace.yaml).
ARG NODE_VERSION=24.22.3-slim

FROM node:${NODE_VERSION} AS dependencies
WORKDIR /app
# pnpm-workspace.yaml lets sharp run its install step (allowBuilds).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
  corepack enable pnpm && pnpm install --frozen-lockfile

FROM node:${NODE_VERSION} AS builder
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
# The image is built without .env (.dockerignore): src/config/env.ts skips its checks here; the running app checks them.
ENV NODE_ENV=production SKIP_ENV_VALIDATION=1
RUN corepack enable pnpm && pnpm build

FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
# The page cache and uploaded images (the media volume) must be writable by the node user.
RUN mkdir .next media && chown node:node .next media
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
# The app applies these at start (src/lib/db/migrate.ts reads them from here).
COPY --from=builder --chown=node:node /app/src/lib/db/migrations ./src/lib/db/migrations
USER node
EXPOSE 3000
CMD ["node", "server.js"]
