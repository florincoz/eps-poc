FROM node:24-bookworm-slim AS build
WORKDIR /workspace

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY tsconfig.frontend.json ./
COPY apps/office-app ./apps/office-app
COPY libs ./libs
ARG VITE_OFFICE_API_URL=/api
ARG VITE_APP_URL=http://localhost:5173
RUN npm run build:office-app

FROM nginx/nginx-unprivileged:stable-alpine
COPY --from=build /workspace/apps/office-app/dist/ /usr/share/nginx/html/
COPY apps/office-app/nginx.conf /etc/nginx/conf.d/default.conf
