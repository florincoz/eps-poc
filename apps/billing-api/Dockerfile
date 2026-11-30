FROM node:24-bookworm-slim AS build
WORKDIR /workspace

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY nest-cli.json tsconfig.json ./
COPY apps/billing-api ./apps/billing-api
COPY libs ./libs
RUN npm exec -- nest build billing-api && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /workspace/package.json ./
COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/dist/apps/billing-api ./dist

USER node
EXPOSE 3003
CMD ["node", "dist/apps/billing-api/src/main.js"]
