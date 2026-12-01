# Nibiru EPS

Proof-of-concept monorepo with NestJS APIs and React frontends built with Vite.

For the hosted showcase, see [Docker deployment](#docker).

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

`libs/common` holds shared HTTP and authentication code. `libs/eps-db/src` holds the entities, migrations, and repositories. `libs/analytics/src` holds reporting, forecasts, and insights shared by the merchant and office APIs.

## Getting started

Use Node.js 24 and run `npm ci` from the repository root. Start an application with its development command above, or run `npm run build` to build all seven.

Each API accepts a `PORT` environment variable to override its default port.

## Frontends

| App | What it does | API setting |
| --- | --- | --- |
| `apps/app` | EventCore guest site: landing page with smart search by description and a featured event, event pages where guests reserve a spot and like events, sign in, registration, and an account area with assigned events, profile, and password settings. | `VITE_API_URL`, default `http://localhost:3000` |
| `apps/dashboard-app` | Organizer dashboard to create and edit events, manage ordered photos, view guest lists, and read analytics for all events or one event: ticket revenue, activity, funnel, search demand, forecasts, and recommended actions. | `VITE_DASHBOARD_API_URL`, default `http://localhost:3001` |
| `apps/office-app` | Office review queue to approve pending organizer events and remove events, plus platform analytics with revenue and activity by organizer, search health, and supply gaps. It uses a cool colour theme so it is not mistaken for the organizer dashboard. | `VITE_OFFICE_API_URL`, default `http://localhost:3002` |

The platform name, the festivals it credits, and the featured event live in each app's `src/brand.ts`. The landing page spotlights the first upcoming published event whose name contains the featured name. Set `VITE_APP_URL` and `VITE_DASHBOARD_URL` to change the cross-links in local builds. Compose sets the links from `NIBIRU_DOMAIN` and serves each frontend and its API on the same origin. The Docker images fall back to `index.html` for direct links such as `/events/:eventId`.

To fill an empty database with demo events, start the three APIs, create an office administrator, and run `node --env-file=.env scripts/seed-demo-events.mjs`. The script creates an organizer, 19 events with photos, approves them through the office API, and adds guests with reserved spots and likes. The Nibiru and Beach, Please! listings use placeholder dates, venues and copy. It prints the demo guest account it creates; the passwords are in the script. Search retrieves keyword matches by default. `OPENAI_API_KEY` adds candidates found through embeddings, and `VOYAGE_API_KEY` ranks the candidates by relevance.

### 3D event experiences

Organizers can add a 3D render link or request an EPS quote when creating or editing an event. The office **3D quote requests** tab shows requests and their optional briefs, with a link to email the organizer. Published events with a render link show **See in 3D** on the guest site.

The demo seed links **Nibiru Festival 2027** to `/3d/nibiru`. The guest app also serves that route directly. Its source is in `apps/3d/nibiru`. Walk with WASD or the touch arrows, drag to look, and select a destination to see the route or start a guided walk. The scene is an illustrative reconstruction based on the [official Nibiru map](https://nibiru.net/en/map).

The analytics pages chart with Recharts. To give them history on a local demo database, run `ANALYTICS_DEMO=1 node --env-file=.env scripts/seed-demo-analytics.mjs` after the event seed. It backdates tracking and adds about eight weeks of synthetic browsing, searches, reservations and likes, ten past "Jazz in the Attic" editions so forecasts have comparable events, and two festival organizer accounts. Then run `ANALYTICS_DEMO=1 node --env-file=.env scripts/seed-demo-revenue.mjs` to record synthetic ticket sales and refunds through the office billing API. Both scripts refuse to run without `ANALYTICS_DEMO=1`.

## Unit tests

Run `npm test` for the Vitest unit suite. It needs no database, API keys or running servers. Frontend tests sit next to the code they cover as `*.test.ts(x)` files and run in jsdom with Testing Library. Backend tests live in `test/unit/backend` and construct services with mocked repositories. They cover shared authentication, accounts, the smart search ranking, reservations and likes, event management, moderation, and the analytics and forecast calculations. Use `npm run test:watch` while developing and `npm run test:coverage` for a coverage report in `coverage/`.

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

The customer API runs on port 3000. `GET /events` lists published events that are upcoming or in progress. For events without an end time, the feed treats the event as in progress for three hours after it starts. Search with `GET /events?q=family-friendly+live+music+in+Bucharest&limit=20&offset=0` or load a published event with `GET /events/:eventId`. The detail response includes images and counts for attendance and likes.

### Smart event search

Set `OPENAI_API_KEY` and `VOYAGE_API_KEY` in `.env`. The customer API uses `OPENAI_EMBEDDING_MODEL` to embed event text and search queries. It uses `VOYAGE_RERANK_MODEL` to rerank the combined keyword and vector matches. Before pagination, search keeps candidates within 0.2 of the highest score that also meet `VOYAGE_RERANK_MIN_SCORE` (0.3 by default). For single-topic searches, candidates inside that score range can also qualify through a complete keyword match, a catalog category match, or embedding similarity. For example, keyword search finds events in Technology for “tech.” The API considers up to 100 candidates. Query text can be up to 500 characters. Provider calls use up to 2,000 characters of event text. Reranking receives the category, name, location, and dates near the start.

The migration queues existing events. The customer API's background worker embeds new events and changes to searchable fields every few seconds. Only published events enter the search results. Keyword search works while embeddings are pending or OpenAI is unavailable. If Voyage is unavailable, the API keeps complete topic matches and vector matches with a cosine similarity of at least 0.35, in combined retrieval order.

The embedding text includes the venue, street address, city, postal code, and country code when supplied. Explicit searches for a single catalog city scope candidates to that city before reranking. City matching ignores accents and accepts an unambiguous shortened name from the catalog, such as Cluj for Cluj-Napoca. Keyword and vector retrieval use the remaining topic terms. Translated place names can still match through hybrid retrieval. A city-only query lists published events in that city.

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
| POST | `/analytics/track` | Public, rate-limited batch of event card impressions and clicks. |

### Frontend analytics tracking

Reuse a random UUID v4 as the pseudonymous session ID throughout a browsing session. Send it as `X-Analytics-Session` on searches, event detail requests, RSVP updates, and like changes. Send a fresh UUID v4 as `X-Analytics-Request-Id` for each logical request and reuse it on retries. Existing clients can omit both headers. RSVP and like writes record transitions only when the stored state changes. Reusing a mutation ID for a different state on the same event and operation returns `409`.

`GET /events?q=...` records the first results page of a search and the total number of ranked published matches before pagination, up to 100. Include `searchCity` and `searchCategory` when the frontend knows the search intent, especially for searches that return zero results. These fields annotate analytics. If omitted, analytics can infer a city or category from the matches when the known values agree.

Send 1–50 interactions to `POST /analytics/track` and give each interaction its own UUID v4 `id`. The body contains only `sessionId` and `interactions`. Each interaction accepts `eventId`, `kind` (`impression` or `click`), and optional ISO timestamp `occurredAt`. The API accepts timestamps within the preceding 24 hours and clamps out-of-window timestamps to that interval. Use the actual impression time when batching reports after a detail page opens. The response is `200 { "recorded": number }` and counts new rows for published events. Retries keep the original interaction IDs. Invalid payloads return `400`.

```js
const customerApi = 'http://localhost:3000'
const sessionId = sessionStorage.getItem('analyticsSession') ?? crypto.randomUUID()
sessionStorage.setItem('analyticsSession', sessionId)

function trackedFetch(path, requestId, options = {}) {
  const headers = new Headers(options.headers)
  headers.set('X-Analytics-Session', sessionId)
  headers.set('X-Analytics-Request-Id', requestId)
  return fetch(customerApi + path, { ...options, headers, cache: 'no-store' })
}

const searchId = crypto.randomUUID()
await trackedFetch('/events?q=family+science&searchCity=Bucharest&searchCategory=Family', searchId)

// Call this when an event card becomes visible or a user clicks it.
const interactions = [{ id: crypto.randomUUID(), eventId, kind: 'impression',
  occurredAt: new Date().toISOString() }]
await fetch(customerApi + '/analytics/track', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ sessionId, interactions }),
})

await trackedFetch(`/events/${eventId}`, crypto.randomUUID())
const rsvpRequestId = crypto.randomUUID()
await trackedFetch(`/events/${eventId}/attendance`, rsvpRequestId, {
  method: 'PUT',
  headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ status: 'attending' }),
})
```

## Merchant API

The merchant API runs on port 3001. The merchant's token determines event ownership for every management operation. New events and edits to event details or images go to `pending`. Customers can see the event once office approves it.

| Method | Route | Access and request |
| --- | --- | --- |
| POST | `/auth/register` | Public. Send `email`, `displayName`, and `password`. |
| POST | `/auth/login` | Public. Send a merchant's `email` and `password`. |
| GET, PATCH | `/auth/profile` | Merchant token. The patch accepts `displayName`. |
| POST | `/auth/logout` | Merchant token. |
| GET | `/events`, `/events/:eventId`, `/events/:eventId/attendees` | Merchant token. Lists or reads the merchant's own events and attendees. |
| POST | `/events` | Merchant token. Send `name`, `startsAt`, and optional event details, including `category`. The event starts as `pending`. |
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

## Analytics reports

Reports are available on the merchant API (3001) and office API (3002). The merchant session scopes both the visible events and attributed activity. Office requires `analytics.read` for activity reports and `billing.revenue.read` for revenue. The migrations grant both permissions to `office-admin`. Missing credentials return `401`, insufficient office permissions return `403`, and inaccessible event IDs return `404`.

| Method | Route | Response |
| --- | --- | --- |
| GET | `/analytics/overview` | Live `currentTotals`, `current` and `previous` activity volumes, rates, and ordered session funnels, plus `search.topInterests` and `demand` by event, city, venue, and category. Office also sees `office.byMerchant`, low-result terms, and totals for zero-result searches and searches with one to three results. |
| GET | `/analytics/trends` | `weeks` beginning on Monday UTC. Each entry compares the selected slice of the week with the same weekdays of the preceding week and includes activity volumes, rates, ordered session funnels, and searches. |
| GET | `/analytics/events/:eventId` | Event metadata, live and historical metrics, top matched interests, and an RSVP `forecast` for that event. |
| GET | `/analytics/insights` | Up to 12 upcoming published event `forecasts`, seven-day `demandOutlook`, `interestGroups`, and `actionCards`. Office also sees `office.supplyGaps` and `office.supplyWindow`. |
| GET | `/analytics/revenue` | Paid and refunded ticket counts, gross sales, refunds, net ticket revenue, and office fees. Office also sees revenue by organizer. |

For example, request `GET /analytics/overview?from=2026-11-02&to=2026-11-30&city=Bucharest&category=Family`. `from` is inclusive and `to` is exclusive. Both are UTC dates in `YYYY-MM-DD` format. The default window is 28 days through the current UTC day and the maximum is 180 days. City and category filters use case-insensitive exact matches. An optional `eventId` restricts reports to one event. Office-wide search diagnostics use recorded search intent. Event-filtered and merchant reports use distinct searches matched to the scoped events. Exact search terms appear after at least two matching searches in the window.

Historical activity comes from shared PostgreSQL snapshots refreshed hourly. Responses include `refreshedAt` and `trackingStartedAt`. Current RSVP, decline, and like totals come from their live state tables and apply to non-deleted events in scope regardless of the selected dates. Historical activity starts at rollout and can include soft-deleted events. Volume counts actions and can include repeated changes. Volume ratios can exceed one. The ordered funnel counts a session once per event at each stage and requires an impression, a subsequent detail view, and then an attending RSVP in the same window. A zero denominator produces a null ratio.

RSVP forecasts use current confirmed counts, the preceding seven days of net RSVP pace, time to start, capacity, and completed comparable events. A forecast requires at least two observed days, five comparable events, and two historical cutoffs with eligible prior comparables. Comparable events must have been observed since creation, match a city or category, and have stable event metadata by the historical cutoff. Validation compares mean absolute error for the pace-only and blended estimates at the same lead time and uses the method with lower error. Estimated forecasts include low, central, and high RSVP counts and a capacity signal. Sparse history gives `insufficient_history`. Past and unpublished events give `not_upcoming`.

The demand outlook uses four completed seven-day windows before the current UTC day. A segment needs at least 20 searches across at least three of those windows. Office supply gaps highlight city and category pairs with at least five searches in the selected range and either zero upcoming published events or at least five searches per upcoming event over the next seven days. These are signals for review.

Each action card keeps its figures, date range, and event or location on the server. OpenAI can group interests and refine the recommended action. Validated suggestions are cached by scope, filters, and reporting window. Provider errors and invalid responses fall back to rule-based cards and ungrouped interests.

### Opt-in analytics demo

Create an empty PostgreSQL database named `eps_analytics_demo`. Point `SQL_DATABASE_DATABASE` at it, run `npm run migration:run`, and run `npm run analytics:demo` with `ANALYTICS_DEMO=1`. The seed adds clearly labeled synthetic data and can be rerun safely. Start the APIs with the same database settings and their usual session secrets.

Sign in to office as `analytics-office@example.invalid` and to the merchant API as `analytics-merchant@example.invalid`. Both demo accounts use `nibiru-analytics-demo`. Query `/analytics/insights?city=Bucharest&category=Family` on each API. The office report shows rising search interest and few upcoming offerings. The merchant report shows a family science lab with many views and a forecast that falls short of capacity.

To run integration checks, apply the migrations to a disposable PostgreSQL database named `eps_analytics_verify`, point `SQL_DATABASE_*` at it, and run `npm run test:analytics`. The checks start the three APIs on temporary ports and mock OpenAI.

## Ticket revenue and office fees

The organizer API returns revenue for the authenticated organizer. The office API can report across organizers with `billing.revenue.read`. Both use the analytics date, event, city, and category filters. For example, request `GET /analytics/revenue?from=2026-11-01&to=2026-12-01&eventId=<event-id>` for one event's November activity.

Revenue is available as soon as records are saved. Reports group `totals` and `byEvent` by currency, and the office report also groups `byOrganizer` by currency. Monetary totals are integer strings in minor units. For example, `"150"` EUR is €1.50. Currencies are reported separately. Sales count on their payment date and refunds count on their refund date, so a window can show a negative net total when it includes refunds for earlier sales. Ticket counts represent tickets sold and refunded.

The office event review page lets authorized staff set a fee for the event or its organizer. An event fee overrides the organizer default. Set an event rate to zero to exempt that event or clear the override to use the organizer default. Changes apply to payments completed from the revision's effective time. Refunds reverse the original fee for each refunded ticket. A partial money refund with zero refunded tickets leaves the fee in place. Office revenue represents fees accrued on paid tickets after reversals. Cash collection and organizer payouts require a payment integration.

**Office → Resale fees** sets the marketplace-wide seller percentage, which starts at 5%. An edit applies to listings published afterward. Each existing listing keeps its quoted fee. **Office → Analytics → Ticket revenue** shows primary ticket fees net of reversals, resale fees on completed transfers, and total platform fees. Sale prices on the marketplace stay separate from primary ticket revenue. The organizer analytics API continues to report primary ticket revenue and fees.

| Method | Office API route | Permission and payload |
| --- | --- | --- |
| POST | `/billing/ticket-payments` | `billing.payments.write`. Send `eventId`, `source`, `externalPaymentId`, `currency`, `ticketCount`, `amountMinor`, and `paidAt`. The event determines the organizer. |
| POST | `/billing/ticket-payments/:paymentId/refunds` | `billing.payments.write`. Send `externalRefundId`, `refundedTickets`, `amountMinor`, and `refundedAt`. |
| GET, PUT, DELETE | `/billing/organizers/:merchantId/fee` | `billing.fees.manage`. PUT accepts `{ "currency": "RON", "perTicketMinor": 150 }`. DELETE clears the default. |
| GET, PUT, DELETE | `/billing/events/:eventId/fee` | `billing.fees.manage`. PUT accepts the same fee fields. DELETE clears the override. |
| GET, PUT | `/billing/resale-fee` | `billing.fees.manage`. PUT accepts `{ "rateBasisPoints": 500 }` for a 5% seller fee. |

The migration grants these permissions to `office-admin`. An authorized importer or office user submits completed sales and refunds from an external ticketing source. Use the upstream payment and refund IDs on retries. An identical retry returns the original record. A reused reference with different data, or refunds exceeding the payment amount or ticket count, returns `409`. Dates are ISO timestamps with a UTC offset. Send monetary amounts as integer minor units and use an uppercase three-letter currency code.

## Paid ticket inventory

Start PostgreSQL and Redis with `docker compose up -d --wait postgres redis` and run `npm run migration:run`. In the organizer dashboard, open an event and add tiers under **Paid tickets**. Set a capacity, a price in minor units, and a sale window in the event's time zone. Save the tiers, publish the event through office review, and select **Enable paid sales**. Enabling sales seeds Redis and locks the tier settings. Each paid event uses one currency and has a separate allocation from the RSVP guest list.

The guest event page shows ticket availability and lets signed-in customers hold or release tickets. The first hold starts a 10-minute window per account and event. New carts share that deadline, including after a release. When the window ends, the account waits two minutes before starting another. An expiry worker restores stock, and Redis tracks the default limit of four tickets per account across active holds and committed stock. Set `TICKETING_ACCOUNT_LIMIT` to change that limit. **Pay** runs a mocked payment through the billing service and returns a confirmation when tickets are issued.

See the [ticket hold and cooldown rules](docs/ticket-hold-policy.md) for what guests see and how the API enforces the deadlines.

| API | Route | Use |
| --- | --- | --- |
| Organizer | `GET /events/:eventId/ticketing` | Read a setup owned by the organizer. |
| Organizer | `PUT /events/:eventId/ticketing/tiers` | Replace draft tiers with a `tiers` array before enabling sales. |
| Organizer | `POST /events/:eventId/ticketing/open` | Enable sales for a published event. Safe to retry. |
| Customer | `GET /events/:eventId/ticket-tiers` | Read public tiers, live availability, and the account limit. |
| Customer | `GET /events/:eventId/ticket-hold-window` | Read the signed-in customer's hold deadline and earliest retry time. |
| Customer | `PUT /events/:eventId/ticket-holds/:holdId` | Reserve with a client-generated UUID v4 and `items` containing `tierId` and `quantity`. Reuse the same ID and items on retry. |
| Customer | `GET` or `DELETE /events/:eventId/ticket-holds/:holdId` | Read or release a hold owned by the signed-in customer. |
| Customer | `POST /events/:eventId/ticket-holds/:holdId/payment` | Start a mock payment with a client-generated UUID v4 in `requestId`. Reuse it for retries of the same request. |
| Customer | `GET /events/:eventId/ticket-holds/:holdId/payment` | Poll the signed-in guest's latest payment status and receipt for the hold. |

When running the APIs on the host, `REDIS_URL` overrides the default loopback connection configured by `REDIS_PORT`. Missing or inconsistent live inventory pauses paid checkout with `503`. Keep the persistent Redis volume when restarting the stack. A lost inventory requires reconciliation before sales resume.

Run `npm run test:ticketing` with a disposable migrated PostgreSQL database named `eps_ticketing_verify` and `REDIS_URL` pointing to a disposable Redis instance. The suite exercises both HTTP APIs and drives 100,000 attempts through the Redis inventory service with up to 500 requests in flight.

## Mock payment routing

Run the billing API alongside the customer and office APIs after applying the database migrations. In Office, open **Payment providers** to set each provider's simulated response, response delay, failure threshold, sample window, minimum outcomes, cooldown, and after-capture verification delay. The office API exposes `GET /billing/payment-providers` and `PUT /billing/payment-providers/:code` to accounts with `billing.providers.manage`. The migration grants this permission to `office-admin`. **Analytics → Payment providers** and `GET /analytics/payment-providers` show the live samples, last 24 hours of outcomes, failure breakdown, backup attempts, and recent circuit transitions.

Processor A is primary and B is the backup. A confirmed pre-charge technical failure falls back to the next healthy provider on the same hold. A timeout after capture is verified against the original mock receipt after the configured delay. Ordinary declines leave the hold available until its original deadline. By default a provider with more than 5% technical failures among at least 20 eligible outcomes in the previous 30 seconds stops receiving traffic for 30 seconds, then gets a single probe. To demonstrate failover, set A to **Unavailable** and keep B **Healthy**, then click **Pay** on an active hold.

The billing worker processes a durable PostgreSQL queue. On a confirmed mock capture it commits the Redis hold, issues one ticket per admission, and writes the existing revenue ledger. Guest status polling uses real backend responses and uses no payment credentials.

### Payment webhooks

The billing API accepts `POST /payments/webhooks/:provider` with a JSON body containing `attemptId` (the billing attempt UUID) and `outcome` (`succeeded`, `failed` for a confirmed decline, or `unavailable` for a confirmed technical failure before charge). An uncertain charge stays with the original processor until reconciliation confirms an outcome.

Send a stable `Idempotency-Key` for each event and set `X-Payment-Signature` to `sha256=<hex digest>`. Compute the HMAC-SHA256 with the provider's secret over the UTF-8 bytes of `<provider>.<idempotency key>.` followed by the exact JSON request bytes. Set `BILLING_WEBHOOK_SECRET_PROCESSOR_A` or `BILLING_WEBHOOK_SECRET_PROCESSOR_B` to enable external deliveries for that processor. The first accepted delivery returns `200` with `{"duplicate":false}`. Identical retries return `{"duplicate":true}`, and an accepted key reused for a different payment event returns `409`. The mock worker records simulated outcomes automatically using keys prefixed with `mock:`.

## EPS Mission Control Center

After applying the database migrations, sign in to Office as an administrator and open **Mission Control**. The simulation schedules 100,000 visitors over 10 simulated minutes for a festival with 30,000 tickets. The clock runs at 10× speed and continues after the arrival window until the queue and pending payments clear. Inject bot traffic, a traffic surge, or a primary payment provider outage during a run. In a paused run, injections queue and start when you resume.

The Office API hosts a shared in-memory simulation per API instance. Restarting the process resets the run. The waiting room shuffles eligible arrivals from the first 10 simulated seconds before admitting anyone. Later arrivals are shuffled in one-second batches and join behind the existing queue. The waiting room admits up to 125 visitors per simulated second into a maximum of 2,500 simultaneous checkouts. The dashboard shows simulated traffic, resource health, reservations, cumulative payment declines by processor, and recovery events. The scenario models its own inventory and providers independently of live customer orders and office provider settings.

Use the **Launch timeline** time slider to inspect the waiting room, available, held, and sold tickets, and confirmed successes and failures for each processor at the same simulated time. The ticket counts reflect units of inventory, and each successful payment can cover multiple tickets. In-flight payments appear as reconciling until an outcome is confirmed.

## Ticket wallet, official resale, and venue check-in

Guests can open **My tickets** for a rotating admission code or list eligible tickets for sale. The wallet automatically saves tickets on the device for offline use. Buyers use the **Official resale marketplace** and go through the same mocked payment flow. In Office, open a published paid event and find **Venue check-in** to prepare the venue roster and import admissions.

See the [resale and venue check-in guide](docs/ticket-resale-and-venue-checkin.md) for signing keys, venue setup, and the offline rehearsal.

## OpenAI

Copy `.env.example` to `.env` and set `OPENAI_API_KEY` to make OpenAI requests. The local development commands and Docker Compose load these settings for the customer, merchant, and office APIs. Set `OPENAI_INFERENCE_MODEL` or `OPENAI_EMBEDDING_MODEL` to override the defaults in the example file.

Import `OpenAiModule` from `@eps-nibiru/openai` into the Nest module that needs it. Inject `OpenAiInferenceService` to call `generateText(prompt, options)` with an optional model, system instruction, and output token limit. Inject `OpenAiEmbeddingsService` to call `embed(query)` or `embedMany(documents)`. Both embedding methods use the same configured model so query vectors can be compared with indexed vectors.

## Docker

On the deployment server, point the DNS records for all three hostnames below at the server and allow inbound TCP ports 80 and 443. Publish AAAA records only if the server is reachable over IPv6. Nginx needs both ports available. From the repository root, run:

```sh
docker compose up -d
```

Compose starts PostgreSQL and Redis, applies migrations, and seeds an empty database before starting the APIs. Certbot obtains one Let's Encrypt certificate for the three names over HTTP, checks for renewal every 12 hours, and Nginx reloads when the certificate changes. Follow startup with `docker compose logs -f bootstrap nginx certbot`. You can optionally set `NIBIRU_CERTBOT_EMAIL` in `.env` for the ACME account. [Certbot webroot documentation](https://eff-certbot.readthedocs.io/en/stable/using.html#webroot)

| Site | Demo account |
| --- | --- |
| [Guest](https://nibiru.pixelatus.ro) | `guest@nibiru.test` |
| [Organizer Dashboard](https://dashboard.nibiru.pixelatus.ro) | `organizer@nibiru.test` |
| [Office](https://office.nibiru.pixelatus.ro) | `office@nibiru.test` |

The three passwords are unique to the deployment. Retrieve them from the host once the bootstrap service exits successfully:

```sh
docker compose run --rm --no-deps bootstrap credentials
```

1. In **Guest**, try “Something outdoors with young kids in Bucharest,” “Meet founders working on AI in Cluj,” or “A hands-on art class I can join from home.” Set `OPENAI_API_KEY` and `VOYAGE_API_KEY` in `.env` for hybrid retrieval and reranking. The customer API indexes the catalog in the background. Open **Jazz in the Attic** for a free RSVP or **Nibiru Festival — Showcase** for the 3D tour and mock checkout.
2. In **Dashboard**, open **Events** to see the organizer's published and pending events. Open **Analytics** for activity, search demand, and revenue.
3. In **Office**, review **Rooftop Sunset Sessions** and its 3D quote request. Under **Payment providers**, set **Processor A** to **Unavailable** and leave **Processor B** **Healthy**, then buy a ticket as the guest to see failover. Check **Analytics → Payment providers** for the backup attempt and set Processor A back to **Healthy** afterward. The processors are simulated and require no payment credentials.

The first startup creates the showcase on an empty database. A fresh showcase has 27 upcoming published events across several Romanian cities and online, plus historical and pending events. To add the expanded catalog to an existing showcase, run `docker compose up -d --build`. Repeat starts add only missing seed entries and preserve edited or removed listings. Set `SHOWCASE_SEED=0` before the first start for a clean installation. The showcase also includes sample traffic, searches, reservations, sales, refunds, and recent provider outcomes. The provider outcomes roll out of the 24-hour report as they age, and new mock purchases supply fresh activity.

Public traffic enters on ports 80 and 443. The application services stay on the Compose network. PostgreSQL and Redis also bind to the server's loopback interface for local development. Use `docker compose down` to stop the stack. Keep the Compose volumes to retain the database, ticket inventory, generated credentials, signing keys, and certificates. After editing deployment code or changing the hostnames, apply the changes with `docker compose up -d --build`.

For local development with Docker and the ports in the applications table, run the app services directly:

```sh
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --build app dashboard-app office-app
```

Start Redis on its own with `docker compose up -d --wait redis` and check it with `docker compose exec -T redis redis-cli ping`. Redis is available at `redis:6379` inside Compose and `127.0.0.1:6379` from the host by default. Set `REDIS_PORT` in `.env` to change the host port.

See the [paid ticketing implementation plan](docs/ticketing-implementation-plan.md) for checkout, mocked payments, resale, and offline check-in.

See [AGENTS.md](AGENTS.md) for code organization conventions.
