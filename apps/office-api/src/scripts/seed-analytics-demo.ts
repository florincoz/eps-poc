import { hashPassword } from '@eps-nibiru/common';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';

const merchantEmail = 'analytics-merchant@example.invalid';
const officeEmail = 'analytics-office@example.invalid';
const demoPassword = 'nibiru-analytics-demo';

async function seed(): Promise<void> {
  if (process.env.ANALYTICS_DEMO !== '1' || process.env.SQL_DATABASE_DATABASE !== 'eps_analytics_demo') {
    throw new Error('Set ANALYTICS_DEMO=1 and use a dedicated migrated database named eps_analytics_demo.');
  }
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false, abortOnError: false });
  try {
    const passwordHash = await hashPassword(demoPassword);
    const created = await app.get(DataSource).transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(718143, 2)');
      const [state]: { seeded: boolean; hasData: boolean }[] = await manager.query(`
        SELECT EXISTS (SELECT 1 FROM merchants WHERE email = $1) AS seeded,
          (EXISTS (SELECT 1 FROM events) OR EXISTS (SELECT 1 FROM customers)
            OR EXISTS (SELECT 1 FROM merchants) OR EXISTS (SELECT 1 FROM users)
            OR EXISTS (SELECT 1 FROM analytics_activity)) AS "hasData"
      `, [merchantEmail]);
      if (state.seeded) {
        return false;
      }
      if (state.hasData) {
        throw new Error('Start with an empty eps_analytics_demo database after applying migrations.');
      }
      await manager.query(`
        INSERT INTO merchants (email, display_name, password_hash) VALUES
          ($1, '[DEMO] Discovery Lab', $2), ('analytics-music@example.invalid', '[DEMO] Sound Room', $2)
      `, [merchantEmail, passwordHash]);
      await manager.query(`
        WITH account AS (
          INSERT INTO users (email, display_name, password_hash)
          VALUES ($1, '[DEMO] Office analytics', $2) RETURNING id
        )
        INSERT INTO user_roles (user_id, role_id)
        SELECT account.id, roles.id FROM account CROSS JOIN roles WHERE roles.code = 'office-admin'
      `, [officeEmail, passwordHash]);
      await manager.query(`
        UPDATE analytics_refresh_state SET tracking_started_at = now() - interval '120 days', refreshed_at = NULL;

        CREATE TEMP TABLE demo_events ON COMMIT DROP AS
        WITH lab AS (SELECT id FROM merchants WHERE email = 'analytics-merchant@example.invalid'),
        music AS (SELECT id FROM merchants WHERE email = 'analytics-music@example.invalid'),
        inserted AS (
          INSERT INTO events (merchant_id, name, city, category, venue_name, capacity, status,
            starts_at, created_at, updated_at)
          SELECT lab.id, '[DEMO] Bucharest family science lab', 'Bucharest', 'Family', 'Discovery Lab',
            40, 'published'::event_status, now() + interval '3 days', now() - interval '35 days',
            now() - interval '35 days' FROM lab
          UNION ALL
          SELECT lab.id, '[DEMO] Past family lab ' || index, 'Bucharest', 'Family', 'Discovery Lab',
            24, 'published'::event_status, now() - index * interval '8 days',
            now() - index * interval '8 days' - interval '22 days',
            now() - index * interval '8 days' - interval '22 days'
          FROM lab CROSS JOIN generate_series(1, 7) AS index
          UNION ALL
          SELECT music.id, '[DEMO] Bucharest evening concert', 'Bucharest', 'Music', 'Sound Room',
            60, 'published'::event_status, now() + interval '5 days', now() - interval '28 days',
            now() - interval '28 days' FROM music
          RETURNING id, merchant_id, name, starts_at
        )
        SELECT *, name = '[DEMO] Bucharest family science lab' AS main FROM inserted;

        CREATE TEMP TABLE demo_visitors ON COMMIT DROP AS
        SELECT index, gen_random_uuid() AS customer_id, gen_random_uuid() AS session_id
        FROM generate_series(1, 160) AS index;
        INSERT INTO customers (id, email, display_name, password_hash, is_active)
        SELECT customer_id, 'demo-visitor-' || index || '@example.invalid',
          '[DEMO] Visitor ' || index, 'disabled', false FROM demo_visitors WHERE index <= 14;

        CREATE TEMP TABLE demo_rsvps ON COMMIT DROP AS
        SELECT demo_events.id AS event_id, merchant_id, customer_id, session_id,
          CASE WHEN main AND index <= 7 THEN now() - interval '11 days' + index * interval '1 minute'
            WHEN main THEN now() - interval '2 days' + index * interval '1 minute'
            WHEN index <= 7 THEN starts_at - interval '10 days' + index * interval '1 minute'
            ELSE starts_at - interval '2 days' + index * interval '1 hour'
          END AS occurred_at
        FROM demo_events CROSS JOIN demo_visitors
        WHERE (main AND index <= 12)
          OR (starts_at < now() AND index <= 10 + extract(day FROM starts_at)::int % 4);

        INSERT INTO customer_events (customer_id, event_id, created_at)
        SELECT customer_id, event_id, occurred_at FROM demo_rsvps;
        -- Historical demo state and its matching ledger entries are seeded together.
        ALTER TABLE event_attendees DISABLE TRIGGER analytics_attendance_changes;
        INSERT INTO event_attendees (event_id, customer_id, status, created_at, updated_at)
        SELECT event_id, customer_id, 'attending', occurred_at, occurred_at FROM demo_rsvps;
        ALTER TABLE event_attendees ENABLE TRIGGER analytics_attendance_changes;
        INSERT INTO analytics_activity (kind, event_id, merchant_id, session_id, next_rsvp, occurred_at)
        SELECT 'rsvp_change', event_id, merchant_id, session_id, 'attending', occurred_at FROM demo_rsvps;
        INSERT INTO event_likes (event_id, customer_id)
        SELECT event_id, customer_id FROM demo_rsvps JOIN demo_events ON demo_events.id = demo_rsvps.event_id
        WHERE main ORDER BY occurred_at LIMIT 4;

        INSERT INTO analytics_activity (kind, event_id, merchant_id, session_id, occurred_at)
        SELECT step.kind, event.id, event.merchant_id, visitor.session_id,
          coalesce(rsvp.occurred_at, now() - interval '3 days' + visitor.index * interval '1 minute') - step.lead_time
        FROM demo_events AS event CROSS JOIN demo_visitors AS visitor
        CROSS JOIN (VALUES ('impression', interval '3 hours', 160), ('click', interval '2 hours', 90),
          ('detail_view', interval '1 hour', 90)) AS step(kind, lead_time, max_visitors)
        LEFT JOIN demo_rsvps AS rsvp ON rsvp.event_id = event.id AND rsvp.session_id = visitor.session_id
        WHERE (event.main AND visitor.index <= step.max_visitors)
          OR (event.name = '[DEMO] Bucharest evening concert' AND visitor.index <= 16);

        WITH searched AS (
          INSERT INTO analytics_activity
            (kind, session_id, query_text, search_city, search_category, result_count, occurred_at)
          SELECT 'search', session_id, CASE WHEN index % 3 = 0 THEN 'science workshops for kids'
              ELSE 'family science activities' END,
            'bucharest', 'family', CASE WHEN index % 3 = 0 THEN 0 ELSE 1 END,
            date_trunc('day', now(), 'UTC') - (week.recent * 7 + 2) * interval '24 hours'
              + index * interval '1 minute'
          FROM (VALUES (0, 48), (1, 28), (2, 20), (3, 12)) AS week(recent, searches)
          JOIN demo_visitors ON index <= week.searches
          RETURNING id, result_count
        )
        INSERT INTO analytics_search_matches (search_id, event_id, merchant_id)
        SELECT searched.id, event.id, event.merchant_id FROM searched CROSS JOIN demo_events AS event
        WHERE event.main AND searched.result_count > 0;
      `);
      return true;
    });
    console.log(created ? 'Analytics demo data created.' : 'Analytics demo data already exists.');
  } finally {
    await app.close();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
