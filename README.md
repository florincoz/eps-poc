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

## Database

The main and office APIs share PostgreSQL. Start it and apply the migrations before starting either API.

```sh
docker compose up -d --wait postgres
npm run migration:run
```

The connection uses the `SQL_DATABASE_*` settings in `.env.example`. The migration creates the event, customer, login history, and office access tables. It also creates the `office-admin` and `event-manager` roles and their permissions.

Events support physical and online locations, a time zone, an optional capacity, and ordered images. The first image is the cover. Assigned customers can RSVP to and like published events. Removing an assignment removes its RSVP and like while preserving the assignment history.

Nest feature modules can register injectable repositories with `EpsSqlDatabaseModule.forFeature()` from `@eps-nibiru/eps-db`. The customer repository writes event assignments and their history in one transaction and prevents removal of a customer's last assignment.

## OpenAI

Copy `.env.example` to `.env` and set `OPENAI_API_KEY` to make OpenAI requests. Both `npm run dev:api` and Docker Compose load these settings for the main API. Set `OPENAI_INFERENCE_MODEL` or `OPENAI_EMBEDDING_MODEL` to override the defaults in the example file.

Import `OpenAiModule` from `@eps-nibiru/openai` into the Nest module that needs it. Inject `OpenAiInferenceService` to call `generateText(prompt, options)` with an optional model, system instruction, and output token limit. Inject `OpenAiEmbeddingsService` to call `embed(query)` or `embedMany(documents)`. Both embedding methods use the same configured model so query vectors can be compared with indexed vectors.

## Docker

After applying the database migrations, run `docker compose up --build` from the repository root to build and start all seven apps. Compose publishes the ports in the table on `127.0.0.1`. Use `docker compose down` to stop the stack. The PostgreSQL volume persists between runs.

See [AGENTS.md](AGENTS.md) for code organization conventions.
