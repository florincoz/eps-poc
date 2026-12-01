FROM node:24-bookworm-slim AS build
WORKDIR /workspace

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY nest-cli.json tsconfig.json ./
COPY apps/dashboard-api ./apps/dashboard-api
COPY libs ./libs
RUN npm exec -- nest build dashboard-api && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /workspace/package.json ./
COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/dist/apps/dashboard-api ./dist
COPY deploy/runtime-env.cjs ./

USER node
EXPOSE 3001
CMD ["node", "--require", "./runtime-env.cjs", "dist/apps/dashboard-api/src/main.js"]
