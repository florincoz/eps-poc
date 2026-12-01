FROM node:24-bookworm-slim AS build
WORKDIR /workspace

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY nest-cli.json tsconfig.json ./
COPY apps/api ./apps/api
COPY libs ./libs
RUN npm exec -- nest build api && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /workspace/package.json ./
COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/dist/apps/api ./dist
COPY deploy/runtime-env.cjs ./

USER node
EXPOSE 3000
CMD ["node", "--require", "./runtime-env.cjs", "dist/apps/api/src/main.js"]
