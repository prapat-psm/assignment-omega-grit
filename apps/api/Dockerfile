# API image. Build from the repo root: docker build -f apps/api/Dockerfile .
FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable
# Lockfile and manifests first, so code changes don't redo the install layer.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter @omega/api...
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @omega/api build \
 && pnpm --filter @omega/api deploy --prod --legacy /out \
 && cp -r apps/api/dist /out/dist

FROM node:24-alpine
ENV NODE_ENV=production PORT=4000
# Same layout as the repo: dist/index.js reads ../drizzle and ../../../package.json (version).
WORKDIR /app/apps/api
COPY --from=build /repo/package.json /app/package.json
COPY --from=build /out ./
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" > /dev/null || exit 1
CMD ["node", "dist/index.js"]
