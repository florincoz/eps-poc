FROM node:24-bookworm-slim AS build
WORKDIR /workspace

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY tsconfig.frontend.json ./
COPY apps/dashboard-app ./apps/dashboard-app
COPY libs ./libs
ARG VITE_DASHBOARD_API_URL=/api
ARG VITE_APP_URL=http://localhost:5173
RUN npm run build:dashboard-app

FROM nginx/nginx-unprivileged:stable-alpine
COPY --from=build /workspace/apps/dashboard-app/dist/ /usr/share/nginx/html/
COPY apps/dashboard-app/nginx.conf /etc/nginx/conf.d/default.conf
