# Web image. Build from the repo root: docker build -f apps/web/Dockerfile --build-arg API_URL=... .
FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable
# Lockfile and manifests first, so code changes don't redo the install layer.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter @omega/web...
COPY packages/shared packages/shared
COPY apps/web apps/web
# next.config.ts writes API_URL into the /api rewrite at build time, so it is a build arg.
ARG API_URL
ENV API_URL=${API_URL} NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @omega/web build

FROM node:24-alpine
# HOSTNAME: Docker sets it to the container id, and the standalone server listens on
# HOSTNAME, so without this it would not answer on 127.0.0.1 (healthcheck) or other containers.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
# outputFileTracingRoot is the repo root, so the standalone tree keeps apps/web/ inside it.
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
# favicon: answered by Next alone, so the web stays "healthy" while the api is down (the pages
# then show their own error + retry instead of the container being restarted).
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/favicon.ico" > /dev/null || exit 1
CMD ["node", "apps/web/server.js"]
