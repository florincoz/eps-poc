FROM node:24-bookworm-slim AS build
WORKDIR /workspace

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY nest-cli.json tsconfig.json ./
COPY libs ./libs
RUN npm run build:db && npm exec -- nest build common && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/dist/libs ./dist/libs
COPY deploy/bootstrap.mjs deploy/seed-showcase.mjs deploy/showcase.sql deploy/showcase-search-events.sql ./deploy/
ENTRYPOINT ["node", "deploy/bootstrap.mjs"]
