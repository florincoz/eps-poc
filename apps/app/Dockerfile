FROM node:24-bookworm-slim AS build
WORKDIR /workspace

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY tsconfig.frontend.json ./
COPY apps/app ./apps/app
COPY apps/3d/nibiru ./apps/3d/nibiru
COPY libs ./libs
ARG VITE_API_URL=/api
ARG VITE_DASHBOARD_URL=http://localhost:5174
RUN npm run build:app

FROM nginx/nginx-unprivileged:stable-alpine
COPY --from=build /workspace/apps/app/dist/ /usr/share/nginx/html/
COPY apps/app/nginx.conf /etc/nginx/conf.d/default.conf
