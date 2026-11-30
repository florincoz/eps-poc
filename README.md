# Nibiru EPS

Proof-of-concept monorepo with NestJS APIs and React frontends built with Vite.

## Applications

| Directory | Role | Default port | Development command |
| --- | --- | --- | --- |
| `apps/api` | Main API | 3000 | `npm run dev:api` |
| `apps/app` | Main frontend | 5173 | `npm run dev:app` |
| `apps/dashboard-api` | Dashboard API | 3001 | `npm run dev:dashboard-api` |
| `apps/dashboard-app` | Dashboard frontend | 5174 | `npm run dev:dashboard-app` |
| `apps/office-api` | Office API | 3002 | `npm run dev:office-api` |
| `apps/office-app` | Office frontend | 5175 | `npm run dev:office-app` |
| `apps/billing-api` | Billing API | 3003 | `npm run dev:billing-api` |

`libs/common` is reserved for shared code. `libs/eps-db/src` holds the directories for entities, migrations, and repositories.

## Getting started

Use Node.js 24 and run `npm ci` from the repository root. Start an application with its development command above, or run `npm run build` to build all seven.

The frontends render empty pages and the APIs return HTTP 404. Each API accepts a `PORT` environment variable to override its default port.

See [AGENTS.md](AGENTS.md) for code organization conventions.
