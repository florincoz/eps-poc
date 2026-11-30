// Adds about eight weeks of clearly synthetic analytics activity for the demo events created by
// scripts/seed-demo-events.mjs, so the dashboard and office analytics have something to chart.
//
// It writes directly to the database (like apps/office-api/src/scripts/seed-analytics-demo.ts), backdates
// tracking, adds ten past "Jazz in the Attic" editions as forecast comparables, inactive
// "Demo visitor" guests, browsing sessions, searches, reservations and likes. Use it only on a local
// demo database.
//
// Usage: ANALYTICS_DEMO=1 node --env-file=.env scripts/seed-demo-analytics.mjs
import pg from 'pg';

if (process.env.ANALYTICS_DEMO !== '1') {
  console.error('Set ANALYTICS_DEMO=1 to add synthetic analytics to this database.');
  process.exit(1);
}

const merchantApi = process.env.SEED_MERCHANT_API ?? 'http://localhost:3001';
const demoMerchantEmail = 'organizer@nibiru.test';
const organizerPassword = 'nibiru-demo-organizer';
const festivalOrganizers = [
  { email: 'nibiru-organizer@nibiru.test', displayName: 'Nibiru Festival (demo)', event: 'Nibiru Festival 2027' },
  { email: 'beach-organizer@nibiru.test', displayName: 'Beach, Please! (demo)', event: 'Beach, Please! Festival 2027' },
];
const jazzPhoto =
  'https://images.unsplash.com/photo-1415201364774-f6f0bb35f28f?w=1600&q=80&auto=format&fit=crop';

const categories = [
  ['Jazz in the Attic', 'Music'],
  ['Cluj Indie Night', 'Music'],
  ['Rooftop Sunset Sessions', 'Music'],
  ['Warehouse Techno Night', 'Music'],
  ["Valentine's Candlelight Quartet", 'Music'],
  ['Nibiru Festival 2027', 'Festival'],
  ['Beach, Please! Festival 2027', 'Festival'],
  ['Little Ears Family Concert', 'Family'],
  ['Builders & Models: AI Meetup', 'Tech'],
  ['Startup Pitch Night', 'Tech'],
  ['Slow Food Market & Wine Tasting', 'Food & Drink'],
  ['Chef’s Table: Seven Courses', 'Food & Drink'],
  ['Watercolor Basics, Live Online', 'Arts'],
  ['Shadows: Contemporary Dance Premiere', 'Arts'],
  ['Gallery Late: New Romanian Painters', 'Arts'],
  ['Indie Film Night & Director Q&A', 'Arts'],
  ['Speculative Fiction Book Club', 'Arts'],
  ['Stargazing in the Carpathians', 'Outdoors'],
  ['Apuseni Hiking Weekend', 'Outdoors'],
  ['Sunrise Yoga by the Bega', 'Outdoors'],
];

// Event name, extra reservations, "can't go" replies, browsing sessions per reservation.
const activityPlan = [
  ['Jazz in the Attic', 18, 2, 12],
  ['Little Ears Family Concert', 120, 9, 11],
  ['Builders & Models: AI Meetup', 64, 6, 10],
  ['Rooftop Sunset Sessions', 95, 7, 13],
  ['Watercolor Basics, Live Online', 14, 2, 26],
  ['Cluj Indie Night', 140, 10, 9],
  ['Slow Food Market & Wine Tasting', 70, 5, 12],
  ['Sunrise Yoga by the Bega', 11, 1, 14],
  ['Shadows: Contemporary Dance Premiere', 58, 4, 12],
  ['Speculative Fiction Book Club', 9, 1, 15],
  ['Apuseni Hiking Weekend', 8, 1, 28],
  ['Indie Film Night & Director Q&A', 33, 3, 12],
  ['Startup Pitch Night', 52, 4, 10],
  ['Chef’s Table: Seven Courses', 14, 2, 18],
  ['Warehouse Techno Night', 210, 15, 24],
  ["Valentine's Candlelight Quartet", 6, 1, 14],
  ['Nibiru Festival 2027', 180, 12, 14],
  ['Beach, Please! Festival 2027', 220, 14, 13],
  ['Gallery Late: New Romanian Painters', 30, 3, 11],
];

// Search phrase, city, category, relative weight, result count, matching events.
const searchCatalog = [
  ['jazz evening in bucharest', 'bucharest', 'music', 14, 3, ['Jazz in the Attic']],
  ['live music this weekend', null, 'music', 18, 8, ['Jazz in the Attic', 'Cluj Indie Night', 'Rooftop Sunset Sessions']],
  ['family friendly concert bucharest', 'bucharest', 'family', 12, 2, ['Little Ears Family Concert']],
  ['things to do with kids', null, 'family', 10, 3, ['Little Ears Family Concert', 'Sunrise Yoga by the Bega']],
  ['ai meetup bucharest', 'bucharest', 'tech', 9, 2, ['Builders & Models: AI Meetup', 'Startup Pitch Night']],
  ['startup events', 'bucharest', 'tech', 6, 2, ['Startup Pitch Night', 'Builders & Models: AI Meetup']],
  ['rooftop party with a view', 'bucharest', 'music', 8, 1, ['Rooftop Sunset Sessions']],
  ['techno party timisoara', 'timișoara', 'music', 7, 1, ['Warehouse Techno Night']],
  ['summer festival tickets', null, 'festival', 16, 2, ['Nibiru Festival 2027', 'Beach, Please! Festival 2027']],
  ['beach festival romania', 'costinești', 'festival', 11, 1, ['Beach, Please! Festival 2027']],
  ['nibiru festival', null, 'festival', 9, 1, ['Nibiru Festival 2027']],
  ['wine tasting brasov', 'brașov', 'food & drink', 6, 1, ['Slow Food Market & Wine Tasting']],
  ['romantic dinner for two', 'bucharest', 'food & drink', 7, 2, ['Chef’s Table: Seven Courses', "Valentine's Candlelight Quartet"]],
  ['stargazing night', null, 'outdoors', 5, 1, ['Stargazing in the Carpathians']],
  ['hiking weekend in the mountains', null, 'outdoors', 5, 1, ['Apuseni Hiking Weekend']],
  ['contemporary dance show', 'bucharest', 'arts', 4, 1, ['Shadows: Contemporary Dance Premiere']],
  ['painting workshop online', null, 'arts', 4, 1, ['Watercolor Basics, Live Online']],
  ['quiet book club', 'bucharest', 'arts', 3, 1, ['Speculative Fiction Book Club']],
  ['open air cinema', 'bucharest', 'arts', 4, 1, ['Indie Film Night & Director Q&A']],
  ['stand up comedy bucharest', 'bucharest', 'comedy', 8, 0, []],
  ['comedy show cluj', 'cluj-napoca', 'comedy', 6, 0, []],
  ['kids workshop timisoara', 'timișoara', 'family', 6, 0, []],
  ['board games night', 'cluj-napoca', 'community', 4, 0, []],
];

async function ensureFestivalOrganizers() {
  for (const organizer of festivalOrganizers) {
    const response = await fetch(`${merchantApi}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: organizer.email, displayName: organizer.displayName, password: organizerPassword }),
    });
    if (!response.ok && response.status !== 409) {
      throw new Error(`Could not register ${organizer.email}: ${response.status} ${await response.text()}`);
    }
  }
}

const client = new pg.Client({
  host: process.env.SQL_DATABASE_HOST ?? '127.0.0.1',
  port: Number(process.env.SQL_DATABASE_PORT ?? 5432),
  database: process.env.SQL_DATABASE_DATABASE ?? 'eps',
  user: process.env.SQL_DATABASE_USERNAME ?? 'eps',
  password: process.env.SQL_DATABASE_PASSWORD ?? 'eps_dev',
});

await ensureFestivalOrganizers();
await client.connect();
try {
  await client.query('BEGIN');
  const { rows: alreadySeeded } = await client.query(
    "SELECT 1 FROM customers WHERE email = 'demo-visitor-1@example.invalid'",
  );
  if (alreadySeeded.length > 0) {
    console.log('Synthetic analytics already exist in this database.');
    await client.query('ROLLBACK');
    process.exit(0);
  }
  const { rows: merchants } = await client.query(
    'SELECT id, email FROM merchants WHERE email = ANY($1)',
    [[demoMerchantEmail, ...festivalOrganizers.map((organizer) => organizer.email)]],
  );
  const merchantId = (email) => merchants.find((merchant) => merchant.email === email)?.id;
  const demoMerchantId = merchantId(demoMerchantEmail);
  if (!demoMerchantId) {
    throw new Error('Run scripts/seed-demo-events.mjs first; the demo organizer is missing.');
  }
  const merchantIds = merchants.map((merchant) => merchant.id);

  await client.query(`
    UPDATE analytics_refresh_state
    SET tracking_started_at = least(tracking_started_at, now() - interval '120 days'), refreshed_at = NULL
  `);
  for (const organizer of festivalOrganizers) {
    await client.query('UPDATE events SET merchant_id = $1 WHERE name = $2 AND merchant_id = $3', [
      merchantId(organizer.email),
      organizer.event,
      demoMerchantId,
    ]);
  }
  for (const [name, category] of categories) {
    await client.query(
      'UPDATE events SET category = $2 WHERE name = $1 AND category IS NULL AND merchant_id = ANY($3)',
      [name, category, merchantIds],
    );
  }
  await client.query(
    `UPDATE events SET created_at = now() - interval '50 days'
     WHERE merchant_id = ANY($1) AND created_at > now() - interval '50 days'`,
    [merchantIds],
  );

  await client.query(
    `CREATE TEMP TABLE demo_past ON COMMIT DROP AS
     WITH inserted AS (
       INSERT INTO events (merchant_id, name, description, city, category, venue_name, address, country_code,
         capacity, status, time_zone, starts_at, ends_at, created_at, updated_at)
       SELECT $1, 'Jazz in the Attic · ' || to_char(edition.starts_at AT TIME ZONE 'Europe/Bucharest', 'FMMonth FMDD'),
         'An earlier edition of the candlelit attic jazz night.', 'Bucharest', 'Music', 'Mansarda Club',
         'Strada Covaci 14', 'RO', 40, 'published'::event_status, 'Europe/Bucharest', edition.starts_at,
         edition.starts_at + interval '150 minutes', edition.starts_at - interval '35 days',
         edition.starts_at - interval '35 days'
       FROM (
         SELECT date_trunc('day', now(), 'UTC') - week * interval '7 days' + interval '19 hours' AS starts_at
         FROM generate_series(1, 10) AS week
       ) AS edition
       RETURNING id, merchant_id, starts_at
     )
     SELECT * FROM inserted`,
    [demoMerchantId],
  );
  await client.query(
    `INSERT INTO event_images (event_id, url, alt_text, sort_order)
     SELECT id, $1, 'Saxophone player under warm stage lights', 0 FROM demo_past`,
    [jazzPhoto],
  );

  await client.query(`
    CREATE TEMP TABLE demo_visitors ON COMMIT DROP AS
    SELECT index, gen_random_uuid() AS customer_id FROM generate_series(1, 300) AS index;
    INSERT INTO customers (id, email, display_name, password_hash, is_active, created_at)
    SELECT customer_id, 'demo-visitor-' || index || '@example.invalid', 'Demo visitor ' || index, 'disabled', false,
      now() - interval '60 days'
    FROM demo_visitors;
  `);

  await client.query(
    `CREATE TEMP TABLE demo_plan ON COMMIT DROP AS
     SELECT event.id AS event_id, event.merchant_id, plan.attendees, plan.declines, plan.browse,
       least(event.starts_at, now()) AS window_end,
       CASE WHEN event.starts_at < now() THEN 30 ELSE 42 END AS window_days
     FROM events AS event
     JOIN jsonb_to_recordset($1::jsonb) AS plan(name text, attendees int, declines int, browse int)
       ON plan.name = event.name
     WHERE event.merchant_id = ANY($2) AND event.deleted_at IS NULL
     UNION ALL
     SELECT id, merchant_id, 22 + (row_number() OVER (ORDER BY starts_at) * 7 % 15)::int, 2, 10, starts_at, 30
     FROM demo_past`,
    [
      JSON.stringify(activityPlan.map(([name, attendees, declines, browse]) => ({ name, attendees, declines, browse }))),
      merchantIds,
    ],
  );

  await client.query(`
    CREATE TEMP TABLE demo_responses ON COMMIT DROP AS
    SELECT plan.event_id, plan.merchant_id, picked.customer_id, gen_random_uuid() AS session_id,
      (CASE WHEN picked.position <= plan.attendees THEN 'attending' ELSE 'declined' END)::event_attendance_status AS status,
      plan.window_end - plan.window_days * interval '1 day' * power(random(), 1.8) - interval '5 minutes' AS occurred_at
    FROM demo_plan AS plan
    CROSS JOIN LATERAL (
      SELECT visitor.customer_id,
        row_number() OVER (ORDER BY md5(plan.event_id::text || visitor.index::text)) AS position
      FROM demo_visitors AS visitor
    ) AS picked
    WHERE picked.position <= plan.attendees + plan.declines;

    INSERT INTO customer_events (customer_id, event_id, created_at)
    SELECT customer_id, event_id, occurred_at FROM demo_responses;

    ALTER TABLE event_attendees DISABLE TRIGGER analytics_attendance_changes;
    INSERT INTO event_attendees (event_id, customer_id, status, created_at, updated_at)
    SELECT event_id, customer_id, status, occurred_at, occurred_at FROM demo_responses;
    ALTER TABLE event_attendees ENABLE TRIGGER analytics_attendance_changes;
    INSERT INTO analytics_activity (kind, event_id, merchant_id, session_id, next_rsvp, occurred_at)
    SELECT 'rsvp_change', event_id, merchant_id, session_id, status, occurred_at FROM demo_responses;

    INSERT INTO analytics_activity (kind, event_id, merchant_id, session_id, occurred_at)
    SELECT step.kind, response.event_id, response.merchant_id, response.session_id, response.occurred_at - step.lead_time
    FROM demo_responses AS response
    CROSS JOIN (VALUES ('impression', interval '95 minutes'), ('click', interval '70 minutes'),
      ('detail_view', interval '64 minutes')) AS step(kind, lead_time);

    CREATE TEMP TABLE demo_likes ON COMMIT DROP AS
    SELECT event_id, merchant_id, customer_id, session_id,
      least(occurred_at + interval '40 minutes', now() - interval '2 minutes') AS occurred_at,
      random() < 0.12 AS removed
    FROM demo_responses WHERE status = 'attending' AND random() < 0.38;

    ALTER TABLE event_likes DISABLE TRIGGER analytics_like_changes;
    INSERT INTO event_likes (event_id, customer_id, created_at)
    SELECT event_id, customer_id, occurred_at FROM demo_likes WHERE NOT removed;
    ALTER TABLE event_likes ENABLE TRIGGER analytics_like_changes;
    INSERT INTO analytics_activity (kind, event_id, merchant_id, session_id, occurred_at)
    SELECT 'like', event_id, merchant_id, session_id, occurred_at FROM demo_likes;
    INSERT INTO analytics_activity (kind, event_id, merchant_id, session_id, occurred_at)
    SELECT 'unlike', event_id, merchant_id, session_id, least(occurred_at + interval '2 days', now() - interval '1 minute')
    FROM demo_likes WHERE removed;

    CREATE TEMP TABLE demo_browsers ON COMMIT DROP AS
    SELECT plan.event_id, plan.merchant_id, gen_random_uuid() AS session_id,
      plan.window_end - plan.window_days * interval '1 day' * power(random(), 1.6) - interval '2 minutes' AS occurred_at,
      random() AS engagement
    FROM demo_plan AS plan
    CROSS JOIN LATERAL generate_series(1, greatest(plan.attendees, 4) * plan.browse) AS session_number;

    INSERT INTO analytics_activity (kind, event_id, merchant_id, session_id, occurred_at)
    SELECT 'impression', event_id, merchant_id, session_id, occurred_at FROM demo_browsers
    UNION ALL
    SELECT 'click', event_id, merchant_id, session_id, occurred_at + interval '20 seconds'
    FROM demo_browsers WHERE engagement < 0.3
    UNION ALL
    SELECT 'detail_view', event_id, merchant_id, session_id, occurred_at + interval '40 seconds'
    FROM demo_browsers WHERE engagement < 0.26;
  `);

  await client.query(
    `WITH catalog AS (
       SELECT * FROM jsonb_to_recordset($1::jsonb)
         AS entry(query_text text, city text, category text, weight int, result_count int, matches text[])
     ),
     searched AS (
       INSERT INTO analytics_activity (kind, session_id, query_text, search_city, search_category, result_count, occurred_at)
       SELECT 'search', gen_random_uuid(), catalog.query_text, catalog.city, catalog.category, catalog.result_count,
         now() - interval '56 days' * power(random(), 1.35) - interval '3 minutes'
       FROM catalog CROSS JOIN LATERAL generate_series(1, catalog.weight * 9) AS search_number
       RETURNING id, query_text
     )
     INSERT INTO analytics_search_matches (search_id, event_id, merchant_id)
     SELECT searched.id, event.id, event.merchant_id
     FROM searched
     JOIN catalog ON catalog.query_text = searched.query_text
     JOIN events AS event ON event.name = ANY(catalog.matches)
       AND event.deleted_at IS NULL AND event.status = 'published'`,
    [
      JSON.stringify(
        searchCatalog.map(([queryText, city, category, weight, resultCount, matches]) => ({
          query_text: queryText,
          city,
          category,
          weight,
          result_count: resultCount,
          matches,
        })),
      ),
    ],
  );

  await client.query('UPDATE analytics_refresh_state SET refreshed_at = NULL');
  await client.query('COMMIT');

  const { rows: summary } = await client.query(`
    SELECT kind, count(*)::int AS rows FROM analytics_activity GROUP BY kind ORDER BY kind
  `);
  console.log('Synthetic analytics added:');
  console.table(summary);
} catch (error) {
  await client.query('ROLLBACK').catch(() => undefined);
  throw error;
} finally {
  await client.end();
}
