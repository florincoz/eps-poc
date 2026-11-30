# Nibiru EPS

Proof-of-concept monorepo with NestJS APIs and React frontends built with Vite.

## Applications

| Directory | Role | Default port | Development command |
| --- | --- | --- | --- |
| `apps/api` | Customer API | 3000 | `npm run dev:api` |
| `apps/app` | Main frontend | 5173 | `npm run dev:app` |
| `apps/dashboard-api` | Merchant API | 3001 | `npm run dev:dashboard-api` |
| `apps/dashboard-app` | Dashboard frontend | 5174 | `npm run dev:dashboard-app` |
| `apps/office-api` | Office administration API | 3002 | `npm run dev:office-api` |
| `apps/office-app` | Office frontend | 5175 | `npm run dev:office-app` |
| `apps/billing-api` | Billing API | 3003 | `npm run dev:billing-api` |

`libs/common` holds shared HTTP and authentication code. `libs/eps-db/src` holds the entities, migrations, and repositories.

## Getting started

Use Node.js 24 and run `npm ci` from the repository root. Start an application with its development command above, or run `npm run build` to build all seven.

The frontends render empty pages. Each API accepts a `PORT` environment variable to override its default port.

## Database

The customer, merchant, and office APIs share PostgreSQL. Start it and apply the migrations before starting these APIs.

```sh
docker compose up -d --wait postgres
npm run migration:run
```

The connection uses the `SQL_DATABASE_*` settings in `.env.example`. The migrations create the event, customer, merchant, login history, and office access tables. Existing events keep their publication status and stay unowned until ownership is assigned separately. Compose runs PostgreSQL 16 with pgvector. A separately managed PostgreSQL instance needs the `vector` extension available before applying the search migration.

Events support physical and online locations, a time zone, an optional capacity, and ordered images. The first image is the cover. Assigned customers can RSVP to and like published events. Removing an assignment removes its RSVP and like while preserving the assignment history.

Nest feature modules can register injectable repositories with `EpsSqlDatabaseModule.forFeature()` from `@eps-nibiru/eps-db`. The customer repository writes event assignments and their history in one transaction and prevents removal of a customer's last assignment.

## API sessions

Set a different base64-encoded secret of at least 32 random bytes for each API. Use `API_SESSION_SECRET` for customers, `DASHBOARD_SESSION_SECRET` for merchants, and `OFFICE_SESSION_SECRET` for office users. Run `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"` once per secret to generate them.

Send the returned access token as `Authorization: Bearer <token>` on protected requests. Tokens are scoped to the issuing API. Logout and customer password changes revoke all active tokens for that account.

## Customer API

The customer API runs on port 3000. Anyone can browse published events with `GET /events`, search with `GET /events?q=family-friendly+live+music+in+Bucharest&limit=20&offset=0`, or load one with `GET /events/:eventId`. The detail response includes images and counts for attendance and likes.

### Smart event search

Set `OPENAI_API_KEY` and `VOYAGE_API_KEY` in `.env`. The customer API uses `OPENAI_EMBEDDING_MODEL` to embed event text and search queries. It uses `VOYAGE_RERANK_MODEL` to rerank the combined keyword and vector matches. The defaults are listed in `.env.example`. Search responses use the existing event array and support pagination across up to 100 ranked candidates. Query text can be up to 500 characters. Provider calls use up to 2,000 characters of event text, with the event name, location, and dates first.

The migration queues existing events. The customer API's background worker embeds new events and changes to searchable fields every few seconds. Only published events enter the search results. Keyword search works while embeddings are pending or OpenAI is unavailable. If Voyage is unavailable, the API returns candidates in their combined retrieval order.

| Method | Route | Access and request |
| --- | --- | --- |
| POST | `/auth/register` | Public. Send `email`, `displayName`, `password`, and an initial published `eventId`. Registration assigns the event and returns a token. |
| POST | `/auth/login` | Public. Send `email` and `password`. |
| GET, PATCH | `/auth/profile` | Customer token. The patch accepts `displayName`. |
| GET | `/auth/profile/events` | Customer token. Lists assigned published events. |
| PATCH | `/auth/password` | Customer token. Send `currentPassword` and `newPassword`. |
| POST | `/auth/logout` | Customer token. |
| GET, PUT | `/events/:eventId/attendance` | Customer token. Send `status` of `attending` or `declined` with PUT. A new response also assigns the event. |
| PUT, DELETE | `/events/:eventId/like` | Customer token. Adding a like requires an event assignment. |

## Merchant API

The merchant API runs on port 3001. The merchant's token determines event ownership for every management operation. New events and edits to event details or images go to `pending`. Customers can see the event once office approves it.

| Method | Route | Access and request |
| --- | --- | --- |
| POST | `/auth/register` | Public. Send `email`, `displayName`, and `password`. |
| POST | `/auth/login` | Public. Send a merchant's `email` and `password`. |
| GET, PATCH | `/auth/profile` | Merchant token. The patch accepts `displayName`. |
| POST | `/auth/logout` | Merchant token. |
| GET | `/events`, `/events/:eventId`, `/events/:eventId/attendees` | Merchant token. Lists or reads the merchant's own events and attendees. |
| POST | `/events` | Merchant token. Send `name`, `startsAt`, and optional event details. The event starts as `pending`. |
| PATCH, DELETE | `/events/:eventId` | Merchant token. Patch sends the event for review. Delete hides it and preserves its history. |
| POST | `/events/:eventId/images` | Merchant token. Send `url` and optionally `altText` and `sortOrder`. |
| PATCH, DELETE | `/events/:eventId/images/:imageId` | Merchant token. |

## Office API

The office API runs on port 3002. Office users can view events across merchants with `events.read`. The `office-admin` role receives `events.approve` and `events.remove` for moderation.

| Method | Route | Access and request |
| --- | --- | --- |
| POST | `/auth/login` | Public. Send an office user's `email` and `password`. |
| GET | `/auth/profile` | Office token. |
| POST | `/auth/logout` | Office token. |
| GET | `/events`, `/events/:eventId` | Office token with `events.read`. |
| GET | `/events?status=pending` | Office token with `events.read`. Lists events waiting for approval. |
| POST | `/events/:eventId/approve` | Office token with `events.approve`. Publishes a pending merchant event. |
| DELETE | `/events/:eventId` | Office token with `events.remove`. Hides the event and preserves its history. |

To create the first office administrator, set `OFFICE_ADMIN_EMAIL` and `OFFICE_ADMIN_PASSWORD` in the shell or local `.env`, then run `npm run office:create-admin` after applying the database migrations.

## OpenAI

Copy `.env.example` to `.env` and set `OPENAI_API_KEY` to make OpenAI requests. Both `npm run dev:api` and Docker Compose load these settings for the main API. Set `OPENAI_INFERENCE_MODEL` or `OPENAI_EMBEDDING_MODEL` to override the defaults in the example file.

Import `OpenAiModule` from `@eps-nibiru/openai` into the Nest module that needs it. Inject `OpenAiInferenceService` to call `generateText(prompt, options)` with an optional model, system instruction, and output token limit. Inject `OpenAiEmbeddingsService` to call `embed(query)` or `embedMany(documents)`. Both embedding methods use the same configured model so query vectors can be compared with indexed vectors.

## Docker

After applying the database migrations, run `docker compose up --build` from the repository root to build and start all seven apps. Compose publishes the ports in the table on `127.0.0.1`. Use `docker compose down` to stop the stack. The PostgreSQL volume persists between runs.

See [AGENTS.md](AGENTS.md) for code organization conventions.
