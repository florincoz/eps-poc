CREATE TEMP TABLE showcase_events ON COMMIT DROP AS
WITH catalog(slug, name, description, days_ahead, city, venue, category, capacity, status, photo, render_url, quote_request) AS (
  VALUES
    ('festival', 'Nibiru Festival — Showcase', 'A weekend of live music, late-night sets, and a 3D tour of the festival grounds.',
      120, 'Costinești', 'Nibiru festival grounds', 'Music', 300, 'published', 'photo-1540039155733-5bb30b53aa14', '/3d/nibiru', false),
    ('jazz', 'Jazz in the Attic', 'A candlelit jazz trio in a small club. Reserve a free spot on the guest list.',
      14, 'Bucharest', 'Mansarda Club', 'Music', 40, 'published', 'photo-1415201364774-f6f0bb35f28f', NULL, false),
    ('family', 'Little Ears Family Concert', 'A daytime concert with live instruments and a quiet room for families.',
      24, 'Bucharest', 'Sala Luminii', 'Family', 150, 'published', 'photo-1530103862676-de8c9debad1d', NULL, false),
    ('review', 'Rooftop Sunset Sessions', 'An open-air DJ set with sunset views of Bucharest.',
      30, 'Bucharest', 'Skyline Terrace', 'Music', 100, 'pending', 'photo-1459749411175-04bf5292ceea', NULL, true)
), events_to_insert AS MATERIALIZED (
  SELECT gen_random_uuid() AS id, slug, name, description, now() + days_ahead * interval '1 day' AS starts_at,
    now() - interval '65 days' AS created_at, city, venue, category, capacity, status, photo, render_url, quote_request
  FROM catalog
  UNION ALL
  SELECT gen_random_uuid(), 'jazz-' || edition, 'Jazz in the Attic — past edition ' || edition, 'A previous edition of the jazz series.',
    now() - edition * interval '10 days', now() - (edition * 10 + 26) * interval '1 day',
    'Bucharest', 'Mansarda Club', 'Music', 40, 'published', NULL, NULL, false
  FROM generate_series(1, 4) AS edition
  UNION ALL
  SELECT gen_random_uuid(), 'past-festival', 'Nibiru Opening Night — Showcase', 'A past show with sample ticket orders.',
    now() - interval '6 hours', now() - interval '45 days',
    'Costinești', 'Nibiru festival grounds', 'Music', 200, 'published', NULL, NULL, false
), inserted AS (
  INSERT INTO events (id, merchant_id, name, description, starts_at, ends_at, created_at, updated_at, time_zone, city,
    venue_name, category, country_code, capacity, status, render_3d_url, render_3d_quote_requested, render_3d_quote_brief)
  SELECT event.id, accounts.merchant_id, event.name, event.description, event.starts_at,
    event.starts_at + CASE WHEN slug = 'festival' THEN interval '2 days' ELSE interval '3 hours' END,
    event.created_at, event.created_at, 'Europe/Bucharest', event.city, event.venue, event.category, 'RO', event.capacity,
    event.status::event_status, event.render_url, event.quote_request,
    CASE WHEN event.quote_request THEN 'An interactive preview of the rooftop and stage layout.' END
  FROM events_to_insert AS event CROSS JOIN showcase_accounts AS accounts
  RETURNING id, merchant_id, starts_at
)
SELECT inserted.*, event.slug, event.photo, event.status
FROM inserted JOIN events_to_insert AS event USING (id);

INSERT INTO event_images (event_id, url, alt_text)
SELECT id, 'https://images.unsplash.com/' || photo || '?w=1600&q=80&auto=format&fit=crop', 'Showcase event cover'
FROM showcase_events WHERE photo IS NOT NULL;

INSERT INTO customer_events (customer_id, event_id)
SELECT accounts.customer_id, event.id FROM showcase_accounts AS accounts CROSS JOIN showcase_events AS event
WHERE slug IN ('festival', 'jazz', 'family');

INSERT INTO customer_events_history (customer_id, event_id, actor_user_id, action)
SELECT accounts.customer_id, event.id, accounts.office_id, 'assigned'
FROM showcase_accounts AS accounts CROSS JOIN showcase_events AS event WHERE slug IN ('festival', 'jazz', 'family');

INSERT INTO event_attendees (event_id, customer_id, status)
SELECT event.id, accounts.customer_id, 'attending' FROM showcase_events AS event CROSS JOIN showcase_accounts AS accounts
WHERE event.slug = 'jazz';

INSERT INTO event_likes (event_id, customer_id)
SELECT event.id, accounts.customer_id FROM showcase_events AS event CROSS JOIN showcase_accounts AS accounts
WHERE event.slug = 'festival';

INSERT INTO event_ticket_tiers (event_id, position, name, capacity, price_minor, currency, sale_starts_at, sale_ends_at)
SELECT event.id, tier.position, tier.name, tier.capacity, tier.price, 'RON', now() - interval '14 days', event.starts_at
FROM showcase_events AS event CROSS JOIN (VALUES (0, 'General Admission', 200, 12500), (1, 'VIP', 40, 23500))
  AS tier(position, name, capacity, price) WHERE event.slug = 'festival'
UNION ALL
SELECT id, 0, 'Opening Night', 80, 10500, 'RON', starts_at - interval '20 days', starts_at
FROM showcase_events WHERE slug = 'past-festival';

UPDATE analytics_refresh_state SET tracking_started_at = now() - interval '90 days', refreshed_at = NULL;

CREATE TEMP TABLE showcase_journeys ON COMMIT DROP AS
SELECT event.id AS event_id, event.merchant_id, gen_random_uuid() AS session_id, visitor,
  LEAST(now(), event.starts_at) - (1 + (visitor % 33)) * interval '1 day' + (visitor % 17) * interval '1 hour' AS occurred_at
FROM showcase_events AS event CROSS JOIN generate_series(1, 200) AS visitor
WHERE event.status = 'published' AND visitor <= CASE event.slug WHEN 'festival' THEN 200 WHEN 'jazz' THEN 120 ELSE 65 END;

INSERT INTO analytics_activity (event_id, merchant_id, session_id, occurred_at, kind, next_rsvp)
SELECT event_id, merchant_id, session_id, occurred_at + steps.delay, steps.kind,
  CASE WHEN steps.kind = 'rsvp_change' THEN 'attending'::event_attendance_status END
FROM showcase_journeys CROSS JOIN (VALUES
  ('impression', interval '0 minutes', 1), ('click', interval '3 minutes', 2),
  ('detail_view', interval '4 minutes', 2), ('like', interval '8 minutes', 7), ('rsvp_change', interval '9 minutes', 4)
) AS steps(kind, delay, every_nth)
WHERE visitor % steps.every_nth = 0;

WITH searches AS (
  INSERT INTO analytics_activity (kind, occurred_at, session_id, query_text, search_city, search_category, result_count)
  SELECT 'search', now() - (1 + sample / 4) * interval '1 day', gen_random_uuid(), term, city, category, matches
  FROM (VALUES
    ('jazz in bucharest', 'bucharest', 'music', 1, 140),
    ('black sea live music', 'costinești', 'music', 1, 104),
    ('outdoor family workshops', 'bucharest', 'family', 0, 76)
  ) AS demand(term, city, category, matches, samples)
  CROSS JOIN LATERAL generate_series(1, samples) AS sample
  RETURNING id, query_text, result_count
)
INSERT INTO analytics_search_matches (search_id, event_id, merchant_id)
SELECT searches.id, event.id, event.merchant_id FROM searches JOIN showcase_events AS event
  ON event.slug = CASE searches.query_text WHEN 'jazz in bucharest' THEN 'jazz' ELSE 'festival' END
WHERE searches.result_count > 0;

WITH fee AS (
  INSERT INTO event_ticket_fee_rules (merchant_id, currency, per_ticket_minor, effective_at)
  SELECT merchant_id, 'RON', 500, now() - interval '90 days' FROM showcase_accounts RETURNING id
), sales AS (
  INSERT INTO event_ticket_payments (event_id, merchant_id, source, external_payment_id, currency,
    ticket_count, amount_minor, paid_at, fee_rule_id)
  SELECT event.id, event.merchant_id, 'showcase-import', event.slug || '-' || sale, 'RON',
    1 + sale % 3, (1 + sale % 3) * price, now() - sale * interval '1 day', fee.id
  FROM showcase_events AS event CROSS JOIN fee
  JOIN (VALUES ('festival', 12500, 25), ('past-festival', 10500, 15)) AS offers(slug, price, sales_count)
    ON event.slug = offers.slug
  CROSS JOIN LATERAL generate_series(1, sales_count) AS sale
  RETURNING id, external_payment_id, amount_minor, ticket_count, paid_at
)
INSERT INTO event_ticket_refunds (payment_id, external_refund_id, refunded_tickets, amount_minor, refunded_at)
SELECT id, 'showcase-refund-' || external_payment_id, 1, amount_minor / ticket_count, paid_at + interval '4 hours'
FROM sales WHERE external_payment_id IN ('festival-5', 'festival-12', 'past-festival-8');

-- Settled mock checkouts belong to the past event and leave live stock untouched.
CREATE TEMP TABLE showcase_checkouts ON COMMIT DROP AS
SELECT gen_random_uuid() AS id, gen_random_uuid() AS attempt_a, gen_random_uuid() AS attempt_b,
  accounts.customer_id, event.id AS event_id, event.merchant_id, tier.id AS tier_id,
  tier.name AS tier_name, tier.price_minor, tier.currency, sample,
  now() - interval '7 hours' - sample * interval '3 minutes' AS paid_at
FROM showcase_events AS event JOIN event_ticket_tiers AS tier ON tier.event_id = event.id
CROSS JOIN showcase_accounts AS accounts CROSS JOIN generate_series(1, 6) AS sample
WHERE event.slug = 'past-festival';

INSERT INTO checkout_payments (id, event_id, customer_id, hold_id, inventory_id, request_id, items, currency,
  amount_minor, state, due_at, created_at)
SELECT id, event_id, customer_id, gen_random_uuid(), gen_random_uuid(), gen_random_uuid(),
  jsonb_build_array(jsonb_build_object('tierId', tier_id, 'quantity', 1, 'name', tier_name, 'priceMinor', price_minor)),
  currency, price_minor, CASE WHEN sample = 6 THEN 'failed' ELSE 'paid' END, NULL, paid_at - interval '1 minute'
FROM showcase_checkouts;

INSERT INTO checkout_payment_attempts (id, checkout_id, provider_code, mode, reported_at, technical_failure, captured_at)
SELECT attempt_a, id, 'processor-a',
  CASE WHEN sample = 6 THEN 'decline' WHEN sample >= 4 THEN 'unavailable' ELSE 'healthy' END,
  paid_at, CASE WHEN sample = 6 THEN NULL ELSE sample >= 4 END, CASE WHEN sample < 4 THEN paid_at END
FROM showcase_checkouts
UNION ALL
SELECT attempt_b, id, 'processor-b', 'healthy', paid_at + interval '1 second', false, paid_at + interval '1 second'
FROM showcase_checkouts WHERE sample IN (4, 5);

UPDATE checkout_payments AS payment SET attempt_id = CASE WHEN sample IN (4, 5) THEN attempt_b ELSE attempt_a END
FROM showcase_checkouts AS checkout WHERE payment.id = checkout.id;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'issued_event_tickets'::regclass AND attname = 'owner_id' AND NOT attisdropped
  ) THEN
    INSERT INTO issued_event_tickets (checkout_id, tier_id, ordinal, owner_id)
    SELECT id, tier_id, 1, customer_id FROM showcase_checkouts WHERE sample < 6;
    UPDATE events SET gate_revision = 1 WHERE id IN (SELECT event_id FROM showcase_checkouts WHERE sample < 6);
  ELSE
    INSERT INTO issued_event_tickets (checkout_id, tier_id, ordinal)
    SELECT id, tier_id, 1 FROM showcase_checkouts WHERE sample < 6;
  END IF;
END $$;

UPDATE event_ticket_tiers AS tier SET issued_quantity = sales.quantity
FROM (SELECT tier_id, count(*)::integer AS quantity FROM showcase_checkouts WHERE sample < 6 GROUP BY tier_id) AS sales
WHERE tier.id = sales.tier_id;

INSERT INTO event_ticket_payments (event_id, merchant_id, source, external_payment_id, currency, ticket_count, amount_minor, paid_at, fee_rule_id)
SELECT checkout.event_id, checkout.merchant_id, 'mock-checkout-' || attempt.provider_code, attempt.id::text,
  checkout.currency, 1, checkout.price_minor, attempt.captured_at, fee.id
FROM showcase_checkouts AS checkout JOIN event_ticket_fee_rules AS fee USING (merchant_id, currency)
JOIN checkout_payment_attempts AS attempt ON attempt.checkout_id = checkout.id
WHERE attempt.captured_at IS NOT NULL;

INSERT INTO payment_circuit_events (provider_code, action, attempts, failures, occurred_at) VALUES
  ('processor-a', 'opened', 20, 2, now() - interval '7 hours 14 minutes'),
  ('processor-a', 'probe_started', NULL, NULL, now() - interval '7 hours 13 minutes'),
  ('processor-a', 'closed', NULL, NULL, now() - interval '7 hours 12 minutes');
