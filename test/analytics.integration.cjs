const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { NestFactory } = require('@nestjs/core');
const { Pool } = require('pg');

const password = 'analytics-test-password';
const days = 86_400_000;

async function startApi(name, cleanup) {
  const root = `../dist/apps/${name}`;
  const { AppModule } = require(`${root}/apps/${name}/src/app.module.js`);
  const { configureHttpApi } = require(`${root}/libs/common/src/http/configure-http-api.utils.js`);
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  cleanup.after(() => app.close());
  configureHttpApi(app, 'UNUSED_TEST_CORS', 5173);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  return async (path, status, { method = 'GET', token, body, headers = {} } = {}) => {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    assert.equal(response.status, status, `${name} ${method} ${path}: ${text}`);
    return text ? JSON.parse(text) : undefined;
  };
}

test('analytics capture, report scopes, forecasts, and provider fallback', async (context) => {
  assert.equal(process.env.SQL_DATABASE_DATABASE, 'eps_analytics_verify',
    'Use a dedicated migrated eps_analytics_verify PostgreSQL database');
  for (const secret of ['API_SESSION_SECRET', 'DASHBOARD_SESSION_SECRET', 'OFFICE_SESSION_SECRET']) {
    process.env[secret] = randomBytes(32).toString('base64');
  }
  delete process.env.OPENAI_API_KEY;
  delete process.env.VOYAGE_API_KEY;
  const db = new Pool({
    host: process.env.SQL_DATABASE_HOST ?? '127.0.0.1',
    port: Number(process.env.SQL_DATABASE_PORT ?? 5432),
    database: process.env.SQL_DATABASE_DATABASE,
    user: process.env.SQL_DATABASE_USERNAME ?? 'eps',
    password: process.env.SQL_DATABASE_PASSWORD ?? 'eps_dev',
  });
  context.after(() => db.end());
  const { hashPassword } = require('../dist/apps/office-api/libs/common/src/authentication/password.utils.js');
  const { OpenAiInferenceService: OfficeInference } = require(
    '../dist/apps/office-api/libs/openai/src/openai-inference/openai-inference.service.js',
  );
  const { OpenAiInferenceService: MerchantInference } = require(
    '../dist/apps/dashboard-api/libs/openai/src/openai-inference/openai-inference.service.js',
  );
  let officeCalls = 0;
  let merchantCalls = 0;
  let draftingPrompt;
  let planningPrompt;
  context.mock.method(OfficeInference.prototype, 'generateText', async (prompt) => {
    officeCalls++;
    const { terms, actions } = JSON.parse(prompt);
    return JSON.stringify({
      groups: terms.length ? [{ label: 'Family activities', terms: [0] }] : [],
      actions: actions.length ? [{ id: actions[0].id, recommendation: 'Invite merchants to offer family workshops.' }] : [],
    });
  });
  context.mock.method(MerchantInference.prototype, 'generateText', async (prompt) => {
    const input = JSON.parse(prompt);
    if (input.description) {
      draftingPrompt = input;
      if (input.description === 'Provider is unavailable') {
        throw new Error('Mock connection failure');
      }
      return JSON.stringify({
        name: ' Science Night ', category: 'Family', startsAt: '2027-02-19T19:00', endsAt: '2027-02-19T18:00',
        timeZone: 'Europe/Bucharest', capacity: 50, postalCode: '012345', city: 'Bucharest',
        onlineUrl: 'https://example.com/science', render3dUrl: 'https://example.com/invented',
        countryCode: 'Romania', merchantId: 'unknown',
      });
    }
    if (input.actions.some(({ id }) => id.startsWith('planning-'))) {
      planningPrompt = input;
      return JSON.stringify({ groups: [], actions: [{
        id: input.actions[0].id, recommendation: 'Look for a venue for a family science night.',
      }] });
    }
    merchantCalls++;
    if (merchantCalls === 1) {
      return JSON.stringify({ groups: [{ label: 'Fabricated', terms: [999] }], actions: [] });
    }
    throw new Error('Mock connection failure');
  });
  const api = await startApi('api', context);
  const dashboard = await startApi('dashboard-api', context);
  const office = await startApi('office-api', context);
  const suffix = randomUUID().slice(0, 8);
  const city = `testcity-${suffix}`;
  const category = 'family';
  const term = `science${suffix}`;
  const range = `city=${city}&category=${category}`;
  const startsAt = new Date(Date.now() + 3 * days).toISOString();
  const credentials = (name) => ({ email: `${name}-${suffix}@example.invalid`, password });
  const first = await dashboard('/auth/register', 201, {
    method: 'POST', body: { ...credentials('merchant-one'), displayName: 'First merchant' },
  });
  const second = await dashboard('/auth/register', 201, {
    method: 'POST', body: { ...credentials('merchant-two'), displayName: 'Second merchant' },
  });
  const firstToken = first.accessToken;
  const secondToken = second.accessToken;
  for (const role of ['office-admin', `events-only-${suffix}`]) {
    const email = credentials(role).email;
    await db.query('INSERT INTO roles (code, name) VALUES ($1, $1) ON CONFLICT (code) DO NOTHING', [role]);
    await db.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT roles.id, permissions.id FROM roles CROSS JOIN permissions
      WHERE roles.code = $1 AND permissions.code = 'events.read' ON CONFLICT DO NOTHING
    `, [role]);
    await db.query(`
      WITH account AS (
        INSERT INTO users (email, display_name, password_hash) VALUES ($1, $1, $2) RETURNING id
      )
      INSERT INTO user_roles (user_id, role_id) SELECT account.id, roles.id FROM account CROSS JOIN roles
      WHERE roles.code = $3
    `, [email, await hashPassword(password), role]);
  }
  const admin = (await office('/auth/login', 200, { method: 'POST', body: credentials('office-admin') })).accessToken;
  const reader = (await office('/auth/login', 200, {
    method: 'POST', body: credentials(`events-only-${suffix}`),
  })).accessToken;
  await office('/events', 200, { token: reader });
  await office('/analytics/overview', 401);
  for (const path of ['overview', 'trends', `events/${randomUUID()}`, 'insights']) {
    await office(`/analytics/${path}`, 403, { token: reader });
  }
  await dashboard('/analytics/overview', 401);
  const createEvent = (token, name, options = {}) => dashboard('/events', 201, {
    token, method: 'POST', body: { name, startsAt, city, category, venueName: 'Test venue', capacity: 20, ...options },
  });
  const event = await createEvent(firstToken, `Family ${term}`);
  const other = await createEvent(secondToken, `Concert show${suffix}`, { category: 'music' });
  const pending = await createEvent(secondToken, 'Pending event');
  for (const id of [event.id, other.id]) {
    await office(`/events/${id}/approve`, 204, { token: admin, method: 'POST' });
  }
  const customer = (await api('/auth/register', 201, {
    method: 'POST', body: { ...credentials('customer'), displayName: 'A customer', eventId: event.id },
  })).accessToken;
  const sessionId = randomUUID();
  const key = () => ({ 'X-Analytics-Session': sessionId, 'X-Analytics-Request-Id': randomUUID() });
  const impression = { id: randomUUID(), eventId: event.id, kind: 'impression' };
  const click = { id: randomUUID(), eventId: event.id, kind: 'click' };
  const batch = { sessionId, interactions: [impression, click, { ...impression, id: randomUUID(), eventId: pending.id }] };
  await api('/analytics/track', 400, { method: 'POST', body: { ...batch, merchantId: randomUUID() } });
  await api('/analytics/track', 400, { method: 'POST', body: { sessionId, interactions: [null] } });
  const delivered = await Promise.all([
    api('/analytics/track', 200, { method: 'POST', body: batch }),
    api('/analytics/track', 200, { method: 'POST', body: batch }),
  ]);
  assert.equal(delivered.reduce((sum, item) => sum + item.recorded, 0), 2);
  const matchingSearch = `/events?q=${term}&searchCity=${city}&searchCategory=family&limit=1`;
  const searchKey = key();
  const matches = await api(matchingSearch, 200, { headers: searchKey });
  assert.deepEqual(matches.map((result) => result.id), [event.id]);
  assert.equal(Object.hasOwn(matches[0], 'category'), false);
  await api(matchingSearch, 200, { headers: searchKey });
  await api(matchingSearch, 200, { headers: key() });
  await api(`${matchingSearch}&offset=1`, 200, { headers: key() });
  for (let index = 0; index < 6; index++) {
    const empty = await api(`/events?q=unanswered${suffix}&searchCity=${city}&searchCategory=family`, 200, { headers: key() });
    assert.deepEqual(empty, []);
  }
  const detailKey = key();
  const detail = await api(`/events/${event.id}`, 200, { headers: detailKey });
  assert.equal(detail.attendeeCount, 0);
  assert.equal(Object.hasOwn(detail, 'category'), false);
  await api(`/events/${event.id}`, 200, { headers: detailKey });
  await api(`/events/${pending.id}`, 404, { headers: key() });
  for (let index = 0; index < 19; index++) {
    await api(`/events/${event.id}`, 200, { headers: key() });
  }
  await api(`/events/${other.id}`, 200, { headers: key() });
  const attendance = (status, headers = key(), expected = 200) => api(`/events/${event.id}/attendance`, expected, {
    method: 'PUT', token: customer, headers, body: { status },
  });
  const attendingKey = key();
  assert.deepEqual(await attendance('attending', attendingKey), { status: 'attending' });
  await attendance('attending');
  await attendance('declined');
  await attendance('attending', attendingKey);
  await attendance('declined', attendingKey, 409);
  assert.deepEqual(await api(`/events/${event.id}/attendance`, 200, { token: customer }), { status: 'declined' });
  await attendance('attending');
  for (const method of ['PUT', 'PUT', 'DELETE', 'DELETE', 'PUT']) {
    await api(`/events/${event.id}/like`, 204, { method, token: customer, headers: key() });
  }
  const captured = await db.query(`
    SELECT kind, event_id, merchant_id, previous_rsvp, next_rsvp, result_count
    FROM analytics_activity WHERE session_id = $1 ORDER BY id
  `, [sessionId]);
  const changes = captured.rows.filter((row) => row.kind === 'rsvp_change');
  assert.deepEqual(changes.map((row) => [row.previous_rsvp, row.next_rsvp]), [
    [null, 'attending'], ['attending', 'declined'], ['declined', 'attending'],
  ]);
  assert.deepEqual(captured.rows.filter((row) => row.kind === 'search').map((row) => row.result_count),
    [1, 1, 0, 0, 0, 0, 0, 0]);
  assert.equal(changes[0].merchant_id, (await db.query('SELECT merchant_id FROM events WHERE id = $1', [event.id])).rows[0].merchant_id);
  await assert.rejects(db.query('DELETE FROM analytics_activity WHERE session_id = $1', [sessionId]), /append-only/);

  await db.query('UPDATE analytics_refresh_state SET refreshed_at = NULL');
  const merchant = await dashboard(`/analytics/overview?${range}`, 200, { token: firstToken });
  assert.ok(merchant.refreshedAt);
  assert.deepEqual(merchant.current.volume, {
    impressions: 1, clicks: 1, detailViews: 20, rsvps: 2, declines: 1, likes: 2, unlikes: 1,
  });
  assert.deepEqual(merchant.currentTotals, { events: 1, rsvps: 1, declines: 0, likes: 1 });
  assert.deepEqual(merchant.current.funnel, {
    impressedSessions: 1, viewedSessions: 1, confirmedSessions: 1, impressionToView: 1, viewToRsvp: 1,
  });
  assert.deepEqual(merchant.search, { searches: 2, topInterests: [{ term, searches: 2 }] });
  assert.equal(merchant.office, undefined);
  assert.equal((await dashboard('/analytics/overview', 200, { token: secondToken })).current.volume.detailViews, 1);
  await dashboard(`/analytics/events/${event.id}`, 404, { token: secondToken });
  await dashboard(`/analytics/overview?eventId=${event.id}`, 404, { token: secondToken });
  await dashboard('/analytics/trends?from=2026-02-30', 400, { token: firstToken });
  const trends = await dashboard(`/analytics/trends?${range}`, 200, { token: firstToken });
  assert.equal(trends.weeks.at(-1).current.volume.detailViews, 20);
  assert.equal(trends.weeks.at(-1).current.rates.rsvpsPerDetailView, 0.1);
  assert.equal(trends.weeks.at(-1).current.funnel.viewToRsvp, 1);
  assert.equal(trends.weeks.at(-1).previous.funnel.viewToRsvp, null);
  assert.equal(trends.weeks.at(-1).previous.volume.detailViews, 0);
  const cold = await dashboard(`/analytics/events/${event.id}`, 200, { token: firstToken });
  assert.equal(cold.forecast.status, 'insufficient_history');
  const report = await office(`/analytics/overview?city=${city}`, 200, { token: admin });
  assert.equal(report.office.byMerchant.length, 2);
  assert.equal(report.office.byMerchant[0].matchedSearches, 2);
  assert.equal(report.search.noResults, 6);
  assert.equal(report.search.fewResults, 2);
  assert.equal(report.office.lowResultSearches[0].noResults, 6);
  await office(`/analytics/events/${event.id}`, 200, { token: admin });
  await office(`/analytics/trends?${range}`, 200, { token: admin });

  const fallback = await dashboard(`/analytics/insights?${range}`, 200, { token: firstToken });
  assert.equal(fallback.source, 'rules');
  assert.equal(fallback.demandOutlook.status, 'insufficient_history');
  assert.equal(fallback.actionCards[0].figures.detailViews, 20);
  assert.equal(fallback.actionCards[0].target.eventId, event.id);
  assert.deepEqual(await dashboard(`/analytics/insights?${range}`, 200, { token: firstToken }), fallback);
  assert.equal(merchantCalls, 1);
  const providerError = await dashboard(`/analytics/insights?${range}&eventId=${event.id}`, 200, { token: firstToken });
  assert.equal(providerError.source, 'rules');
  assert.equal(merchantCalls, 2);
  const ai = await office(`/analytics/insights?${range}`, 200, { token: admin });
  assert.equal(ai.source, 'ai');
  assert.equal(ai.office.supplyGaps[0].upcomingEvents, 1);
  assert.equal(ai.actionCards[0].recommendation, 'Invite merchants to offer family workshops.');
  assert.deepEqual(ai.actionCards[0].figures, { searches: 8, upcomingEvents: 1 });
  await office(`/analytics/insights?${range}`, 200, { token: admin });
  assert.equal(officeCalls, 1);

  await context.test('creation suggestions use platform aggregates and AI fills a validated draft', async () => {
    await dashboard('/events/planning-suggestions', 401);
    await dashboard('/events/draft', 401, { method: 'POST', body: {} });
    const suggestions = await dashboard('/events/planning-suggestions', 200, { token: secondToken });
    assert.equal(suggestions.source, 'ai');
    const gap = suggestions.actionCards.find(({ id }) => id.startsWith('planning-supply:'));
    assert.deepEqual(gap.target, { city, category });
    assert.deepEqual(gap.figures, { recentSearches: 8, upcomingEvents: 1 });
    assert.equal(gap.recommendation, 'Look for a venue for a family science night.');
    assert.deepEqual(planningPrompt.terms, []);
    const suggestionsText = JSON.stringify(planningPrompt);
    for (const privateValue of [event.id, other.id, term, `unanswered${suffix}`]) {
      assert.equal(suggestionsText.includes(privateValue), false);
    }

    const draft = (body, status = 200) => dashboard('/events/draft', status, { method: 'POST', token: secondToken, body });
    const timeZone = 'Europe/Bucharest';
    await draft({ description: '   ', timeZone }, 400);
    await draft({ description: 'Science Night', timeZone: 'unknown' }, 400);
    const description = 'Science Night, Feb 19 at 7 pm in Bucharest, 50 guests, postal code 012345. https://example.com/science';
    assert.deepEqual(await draft({ description, timeZone }), {
      name: 'Science Night', category: 'Family', startsAt: '2027-02-19T19:00', timeZone,
      capacity: 50, postalCode: '012345', city: 'Bucharest', onlineUrl: 'https://example.com/science',
    });
    assert.deepEqual(draftingPrompt, {
      description, defaultTimeZone: timeZone,
      referenceDate: new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone }).format(new Date()),
    });
    await draft({ description: 'Provider is unavailable', timeZone }, 503);
  });

  await context.test('funnels count ordered steps once per event and session', async () => {
    const funnelEvent = await createEvent(firstToken, 'Ordered funnel');
    await office(`/events/${funnelEvent.id}/approve`, 204, { method: 'POST', token: admin });
    const sessions = [
      ['detail_view', 'impression', 'rsvp_change'],
      ['impression', 'rsvp_change', 'detail_view'],
      ['impression', 'impression', 'detail_view', 'detail_view', 'rsvp_change', 'rsvp_change'],
      ['detail_view', 'rsvp_change'],
    ];
    const activity = sessions.flatMap((kinds) => {
      const sessionId = randomUUID();
      return kinds.map((kind) => ({ sessionId, kind }));
    });
    // All the timestamps match so the ledger ID determines the order within each session.
    await db.query(`
      INSERT INTO analytics_activity (kind, event_id, merchant_id, session_id, occurred_at, next_rsvp)
      SELECT step->>'kind', event.id, event.merchant_id, (step->>'sessionId')::uuid, now(),
        CASE WHEN step->>'kind' = 'rsvp_change' THEN 'attending'::event_attendance_status END
      FROM events AS event CROSS JOIN jsonb_array_elements($2::jsonb) WITH ORDINALITY AS entry(step, position)
      WHERE event.id = $1 ORDER BY position
    `, [funnelEvent.id, JSON.stringify(activity)]);
    await db.query('UPDATE analytics_refresh_state SET refreshed_at = NULL');
    const expected = {
      impressedSessions: 3, viewedSessions: 2, confirmedSessions: 1, impressionToView: 0.6667, viewToRsvp: 0.5,
    };
    const byEvent = await dashboard(`/analytics/events/${funnelEvent.id}`, 200, { token: firstToken });
    assert.deepEqual(byEvent.current.funnel, expected);
    const weekly = await office(`/analytics/trends?eventId=${funnelEvent.id}`, 200, { token: admin });
    assert.deepEqual(weekly.weeks.find(({ current }) => current.funnel.impressedSessions > 0).current.funnel, expected);
  });

  // Historical cutoffs use only RSVP transitions that occurred before the event start.
  await db.query("UPDATE analytics_refresh_state SET tracking_started_at = now() - interval '120 days'");
  await db.query(`
    UPDATE events SET created_at = now() - interval '20 days', updated_at = now() - interval '20 days' WHERE id = $1
  `, [event.id]);
  await db.query(`
    WITH comparable AS (
      INSERT INTO events (merchant_id, city, category, name, status, capacity, created_at, updated_at, starts_at)
      SELECT event.merchant_id, event.city, event.category, 'Comparison ' || run, 'published', 20,
        now() - (run * 8 + 20) * interval '1 day', now() - (run * 8 + 20) * interval '1 day',
        now() - run * interval '8 days'
      FROM events AS event CROSS JOIN generate_series(1, 7) AS run
      WHERE event.id = $1
      RETURNING id, merchant_id, starts_at
    )
    INSERT INTO analytics_activity (kind, event_id, merchant_id, next_rsvp, occurred_at)
    SELECT 'rsvp_change', id, merchant_id, 'attending',
      starts_at - CASE WHEN response <= 3 THEN interval '5 days' ELSE interval '1 day' END
    FROM comparable CROSS JOIN generate_series(1, 6) AS response
  `, [event.id]);
  const warm = (await dashboard(`/analytics/events/${event.id}`, 200, { token: firstToken })).forecast;
  assert.equal(warm.status, 'estimated');
  assert.equal(warm.capacitySignal, 'likely_to_fall_short');
  assert.ok(warm.validation.cutoffs >= 2);
  await db.query(`
    INSERT INTO analytics_activity (kind, event_id, merchant_id, next_rsvp, occurred_at)
    SELECT 'rsvp_change', past.id, past.merchant_id, 'attending', past.starts_at + interval '1 hour'
    FROM events AS target JOIN events AS past ON past.merchant_id = target.merchant_id
    CROSS JOIN generate_series(1, 15)
    WHERE target.id = $1 AND past.starts_at < now()
  `, [event.id]);
  const withLateResponses = (await dashboard(`/analytics/events/${event.id}`, 200, { token: firstToken })).forecast;
  assert.deepEqual(withLateResponses, warm);

  await context.test('ticket revenue, organizer isolation, and fee reversals', async () => {
    const { merchantId } = await office(`/events/${event.id}`, 200, { token: admin });
    const organizerFee = `/billing/organizers/${merchantId}/fee`;
    const eventFee = `/billing/events/${event.id}/fee`;
    const payments = '/billing/ticket-payments';
    await office(eventFee, 403, { token: reader });
    await office(organizerFee, 403, {
      method: 'PUT', token: reader, body: { perTicketMinor: 100, currency: 'EUR' },
    });
    await office(payments, 403, { method: 'POST', token: reader, body: {} });
    await office('/analytics/revenue', 403, { token: reader });
    await dashboard('/analytics/revenue', 401);
    await dashboard(`/analytics/revenue?eventId=${event.id}`, 404, { token: secondToken });
    assert.deepEqual((await dashboard('/analytics/revenue', 200, { token: firstToken })).totals, []);

    const setFee = (path, perTicketMinor) => office(path, 200, {
      method: 'PUT', token: admin, body: { perTicketMinor, currency: 'EUR' },
    });
    const createPayment = (externalPaymentId, options = {}) => ({
      eventId: event.id, source: 'test', externalPaymentId: `${suffix}-${externalPaymentId}`,
      currency: 'EUR', ticketCount: 2, amountMinor: 2000, paidAt: new Date().toISOString(), ...options,
    });
    const postPayment = (body, status = 201) => office(payments, status, { method: 'POST', token: admin, body });
    const organizer = await setFee(organizerFee, 100);
    assert.equal(organizer.effectiveFee.perTicketMinor, '100');
    assert.deepEqual(await setFee(organizerFee, 100), organizer);
    const inherited = await office(eventFee, 200, { token: admin });
    assert.equal(inherited.configuredFee, null);
    assert.equal(inherited.effectiveFee.source, 'organizer');
    const firstSale = createPayment('first');
    const recorded = await postPayment(firstSale);
    assert.equal(recorded.merchantId, merchantId);
    const override = await setFee(eventFee, 225);
    assert.equal(override.configuredFee.perTicketMinor, '225');
    assert.equal(override.effectiveFee.source, 'event');
    const secondSale = await postPayment(createPayment('second', { ticketCount: 3, amountMinor: 4500 }));
    assert.deepEqual(await postPayment(firstSale), recorded);
    await postPayment({ ...firstSale, amountMinor: 1900 }, 409);
    await postPayment({ ...createPayment('spoofed'), merchantId: randomUUID() }, 400);
    await postPayment(createPayment('invalid-currency', { currency: 'ZZZ' }), 400);

    const refund = (paymentId, body, status = 201) => office(`${payments}/${paymentId}/refunds`, status, {
      method: 'POST', token: admin, body,
    });
    const partial = {
      externalRefundId: 'one-ticket', refundedTickets: 1, amountMinor: 1000,
      refundedAt: new Date().toISOString(),
    };
    const [firstRefund, retryRefund] = await Promise.all([refund(recorded.id, partial), refund(recorded.id, partial)]);
    assert.equal(firstRefund.id, retryRefund.id);
    await refund(recorded.id, { ...partial, amountMinor: 900 }, 409);
    await refund(recorded.id, { ...partial, externalRefundId: 'over', amountMinor: 1001 }, 409);
    await refund(recorded.id, { ...partial, externalRefundId: 'missing-ticket', refundedTickets: 0 }, 409);
    await refund(secondSale.id, { ...partial, externalRefundId: 'discount', refundedTickets: 0, amountMinor: 200 });

    const exempt = await setFee(eventFee, 0);
    assert.equal(exempt.effectiveFee.source, 'event');
    assert.equal(exempt.effectiveFee.perTicketMinor, '0');
    const cleared = await office(eventFee, 200, { method: 'DELETE', token: admin });
    assert.equal(cleared.configuredFee, null);
    assert.equal(cleared.effectiveFee.source, 'organizer');
    await postPayment(createPayment('cross-currency', { currency: 'USD', ticketCount: 1, amountMinor: 3000 }));
    await postPayment(createPayment('other-organizer', { eventId: other.id, currency: 'USD', ticketCount: 1, amountMinor: 5000 }));

    const firstRevenue = await dashboard(`/analytics/revenue?${range}`, 200, { token: firstToken });
    const euro = firstRevenue.totals.find(({ currency }) => currency === 'EUR');
    assert.deepEqual(euro, {
      currency: 'EUR', paidTickets: 5, refundedTickets: 1, netPaidTickets: 4,
      grossTicketRevenueMinor: '6500', refundedTicketRevenueMinor: '1200', netTicketRevenueMinor: '5300',
      officeFeesAccruedMinor: '975', officeFeesReversedMinor: '100', netOfficeFeeRevenueMinor: '875',
    });
    assert.equal(firstRevenue.totals.find(({ currency }) => currency === 'USD').netTicketRevenueMinor, '3000');
    assert.ok(firstRevenue.byEvent.every((row) => row.eventId === event.id));
    const secondRevenue = await dashboard('/analytics/revenue', 200, { token: secondToken });
    assert.equal(secondRevenue.totals[0].netTicketRevenueMinor, '5000');
    assert.equal(secondRevenue.totals[0].netOfficeFeeRevenueMinor, '0');
    const officeRevenue = await office(`/analytics/revenue?city=${city}`, 200, { token: admin });
    assert.equal(officeRevenue.totals.find(({ currency }) => currency === 'USD').netTicketRevenueMinor, '8000');
    assert.equal(officeRevenue.byOrganizer.find((row) => row.merchantId === merchantId && row.currency === 'EUR')
      .netOfficeFeeRevenueMinor, '875');

    const original = await postPayment(createPayment('backfilled', {
      paidAt: new Date(Date.now() - 2 * days).toISOString(), amountMinor: 3000, ticketCount: 1,
    }));
    const beforeRefund = await dashboard(`/analytics/revenue?eventId=${event.id}`, 200, { token: firstToken });
    assert.equal(beforeRefund.totals.find(({ currency }) => currency === 'EUR').officeFeesAccruedMinor, '975');
    await refund(original.id, {
      externalRefundId: 'today', refundedTickets: 1, amountMinor: 3000, refundedAt: new Date().toISOString(),
    });
    const dayOfSale = firstSale.paidAt.slice(0, 10);
    const currentDay = await dashboard(`/analytics/revenue?eventId=${event.id}&from=${dayOfSale}`, 200, { token: firstToken });
    assert.equal(currentDay.totals.find(({ currency }) => currency === 'EUR').netTicketRevenueMinor, '2300');
    assert.equal(currentDay.totals.find(({ currency }) => currency === 'EUR').netOfficeFeeRevenueMinor, '875');

    await office(`/events/${event.id}`, 204, { method: 'DELETE', token: admin });
    assert.deepEqual(await postPayment(firstSale), recorded);
    await postPayment(createPayment('archived-event', {
      paidAt: new Date(Date.now() - 3 * days).toISOString(), ticketCount: 1, amountMinor: 1200,
    }));
    const archived = await dashboard(`/analytics/revenue?eventId=${event.id}`, 200, { token: firstToken });
    assert.equal(archived.totals.find(({ currency }) => currency === 'EUR').netTicketRevenueMinor, '6500');
  });

  await context.test('keyword search finds abbreviated categories and excludes incidental substrings', async () => {
    const technology = await createEvent(firstToken, 'Building reliable software', { category: 'Technology' });
    const nightclub = await createEvent(firstToken, 'Warehouse Techno', { category: 'Nightlife' });
    for (const id of [technology.id, nightclub.id]) {
      await office(`/events/${id}/approve`, 204, { token: admin, method: 'POST' });
    }

    const query = new URLSearchParams({ q: `tech in ${city}` });
    const results = await api(`/events?${query}`, 200);
    assert.deepEqual(results.map(({ id }) => id), [technology.id]);
  });
});
