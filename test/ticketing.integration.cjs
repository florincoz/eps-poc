const assert = require('node:assert/strict');
const { createHmac, randomBytes, randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { NestFactory } = require('@nestjs/core');
const { createClient } = require('@redis/client');
const { Pool } = require('pg');

const { TicketInventoryService } = require('../dist/apps/api/libs/common/src/ticket-inventory/ticket-inventory.service.js');

async function eventually(check) {
  const deadline = Date.now() + 5_000;
  do {
    if (await check()) return;
    await delay(50);
  } while (Date.now() < deadline);
  assert.fail('Timed out waiting for ticket inventory');
}

async function startApi(name, context) {
  const root = `../dist/apps/${name}`;
  const { AppModule } = require(`${root}/apps/${name}/src/app.module.js`);
  const { configureHttpApi } = require(`${root}/libs/common/src/http/configure-http-api.utils.js`);
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false, rawBody: name === 'billing-api' });
  context.after(() => app.close());
  configureHttpApi(app, 'UNUSED_TEST_CORS', 5173);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  return async (path, status, { method = 'GET', token, body, headers } = {}) => {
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

async function startInventory(context) {
  assert.ok(process.env.REDIS_URL, 'Set REDIS_URL to a disposable Redis instance');
  const inventory = new TicketInventoryService();
  inventory.onModuleInit();
  context.after(() => inventory.onModuleDestroy());
  await eventually(() => inventory.isReady);
  return inventory;
}

function makeTier(name, capacity = 1) {
  return {
    id: randomUUID(), name, capacity, priceMinor: 5_000, currency: 'RON',
    saleStartsAt: new Date(Date.now() - 60_000), saleEndsAt: new Date(Date.now() + 1_800_000),
  };
}

test('organizer configuration and authenticated customer holds', async (context) => {
  assert.equal(process.env.SQL_DATABASE_DATABASE, 'eps_ticketing_verify', 'Use a disposable migrated ticketing database');
  process.env.API_SESSION_SECRET = randomBytes(32).toString('base64');
  process.env.DASHBOARD_SESSION_SECRET = randomBytes(32).toString('base64');
  process.env.TICKETING_ACCOUNT_LIMIT = '4';
  const inventory = await startInventory(context);
  const database = new Pool({
    host: process.env.SQL_DATABASE_HOST ?? '127.0.0.1',
    port: Number(process.env.SQL_DATABASE_PORT ?? 5432),
    database: process.env.SQL_DATABASE_DATABASE,
    user: process.env.SQL_DATABASE_USERNAME ?? 'eps',
    password: process.env.SQL_DATABASE_PASSWORD ?? 'eps_dev',
  });
  context.after(() => database.end());
  const dashboard = await startApi('dashboard-api', context);
  const customer = await startApi('api', context);
  const password = 'ticketing-test-password';
  const registerOrganizer = () => dashboard('/auth/register', 201, {
    method: 'POST', body: { email: `${randomUUID()}@example.invalid`, displayName: 'Organizer', password },
  });
  const organizer = await registerOrganizer();
  const outsider = await registerOrganizer();
  const { rows: [{ id: eventId }] } = await database.query(`
    INSERT INTO events (merchant_id, name, starts_at, status)
    VALUES ($1, 'Ticket inventory test', NOW() + INTERVAL '1 day', 'pending') RETURNING id
  `, [organizer.profile.id]);
  const eventPath = `/events/${eventId}`;
  const manage = (suffix, status, method = 'GET', body, token = organizer.accessToken) =>
    dashboard(`${eventPath}/ticketing${suffix}`, status, { method, token, body });

  assert.deepEqual(await manage('', 200), { enabled: false, tiers: [] });
  await manage('', 404, 'GET', undefined, outsider.accessToken);
  await manage('/tiers', 400, 'PUT', { tiers: [null] });
  const { id: unusedId, ...tier } = makeTier('Early Bird', 500);
  await manage('/tiers', 400, 'PUT', { tiers: [{ ...tier, saleEndsAt: tier.saleStartsAt }] });
  await manage('/tiers', 400, 'PUT', { tiers: [tier, { ...tier, currency: 'EUR' }] });
  const draft = await manage('/tiers', 200, 'PUT', { tiers: [{ ...tier, capacity: 400 }] });
  assert.equal(draft.tiers[0].capacity, 400);
  const saved = await manage('/tiers', 200, 'PUT', { tiers: [tier] });
  assert.equal(saved.tiers[0].capacity, 500);
  await manage('/open', 409, 'POST');
  await database.query("UPDATE events SET status = 'published' WHERE id = $1", [eventId]);
  assert.equal((await customer(eventPath, 200)).paidTicketsEnabled, undefined);
  await customer(`${eventPath}/ticket-tiers`, 404);
  const activations = await Promise.all([manage('/open', 200, 'POST'), manage('/open', 200, 'POST')]);
  assert.deepEqual(activations[0], activations[1]);
  assert.equal(activations[0].enabled, true);
  await manage('/tiers', 409, 'PUT', { tiers: [] });
  const details = await customer(eventPath, 200);
  assert.equal(details.paidTicketsEnabled, true);
  assert.equal(details.ticketInventoryId, undefined);
  const getAvailability = async () => (await customer(`${eventPath}/ticket-tiers`, 200)).tiers[0].available;
  assert.equal(await getAvailability(), 500);

  const registerCustomer = () => customer('/auth/register', 201, {
    method: 'POST', body: { email: `${randomUUID()}@example.invalid`, displayName: 'Guest', password, eventId },
  });
  const guests = await Promise.all([registerCustomer(), registerCustomer()]);
  const holdId = randomUUID();
  const holdPath = `${eventPath}/ticket-holds/${holdId}`;
  const token = guests[0].accessToken;
  const windowPath = `${eventPath}/ticket-hold-window`;
  await customer(windowPath, 401);
  const emptyWindow = await customer(windowPath, 200, { token });
  assert.equal(emptyWindow.holdUntil, null);
  assert.equal(emptyWindow.retryAt, null);
  const tierId = saved.tiers[0].id;
  const items = [{ tierId, quantity: 3 }];
  await customer(holdPath, 401, { method: 'PUT', body: { items } });
  await customer(holdPath, 400, { method: 'PUT', token, body: { items: [null] } });
  await customer(holdPath, 400, { method: 'PUT', token, body: { items: [...items, ...items] } });
  const reserve = (status, lines = items, id = holdId) => customer(`${eventPath}/ticket-holds/${id}`, status, {
    method: 'PUT', token, body: { items: lines },
  });
  const holds = await Promise.all([reserve(200), reserve(200)]);
  assert.equal(holds[0].id, holdId);
  assert.ok(holds.some((hold) => hold.expiresAt - hold.serverTime === 600_000));
  assert.equal(holds[0].expiresAt, holds[1].expiresAt);
  assert.equal(holds[0].totalMinor, 15_000);
  const activeWindow = await customer(windowPath, 200, { token });
  assert.equal(activeWindow.holdUntil, holds[0].expiresAt);
  assert.equal(activeWindow.retryAt - activeWindow.holdUntil, 120_000);
  await reserve(409, [{ tierId, quantity: 1 }]);
  await reserve(409, [{ tierId, quantity: 2 }], randomUUID());
  assert.equal(await getAvailability(), 497);
  await customer(holdPath, 404, { token: guests[1].accessToken });
  await customer(holdPath, 404, { method: 'DELETE', token: guests[1].accessToken });
  assert.equal((await customer(holdPath, 200, { token })).status, 'active');
  const cancellations = await Promise.all(Array.from({ length: 3 }, () => customer(holdPath, 200, { method: 'DELETE', token })));
  assert.ok(cancellations.every((hold) => hold.status === 'canceled'));
  assert.equal(await getAvailability(), 500);
  const windowAfterCancellation = await customer(windowPath, 200, { token });
  assert.equal(windowAfterCancellation.holdUntil, activeWindow.holdUntil);
  assert.equal(windowAfterCancellation.retryAt, activeWindow.retryAt);

  const { rows: [{ inventory_id: inventoryId }] } = await database.query(
    'SELECT ticket_inventory_id AS inventory_id FROM events WHERE id = $1', [eventId],
  );
  const expiringId = randomUUID();
  await inventory.reserve(inventoryId, guests[1].profile.id, expiringId, items, 4, {
    holdMilliseconds: 30, cooldownMilliseconds: 120_000,
  });
  await eventually(async () => await getAvailability() === 500);
  const expired = await customer(`${eventPath}/ticket-holds/${expiringId}`, 200, { token: guests[1].accessToken });
  assert.equal(expired.status, 'expired');
  context.diagnostic(`Stock was restored within ${expired.serverTime - expired.expiresAt} ms of expiry`);
  const expiredWindow = await customer(windowPath, 200, { token: guests[1].accessToken });
  assert.ok(expiredWindow.holdUntil <= expiredWindow.serverTime && expiredWindow.serverTime < expiredWindow.retryAt);
  const cooldown = await customer(`${eventPath}/ticket-holds/${randomUUID()}`, 409, {
    method: 'PUT', token: guests[1].accessToken, body: { items },
  });
  assert.match(cooldown.message, /ticket hold window ended\. Try again in \d+ seconds/);
  for (let attempt = 0; attempt < 10; attempt += 1) await reserve(409, [{ tierId, quantity: 5 }], randomUUID());
  await reserve(429, [{ tierId, quantity: 5 }], randomUUID());
  assert.equal(await getAvailability(), 500);
  await assert.rejects(database.query('UPDATE event_ticket_tiers SET issued_quantity = 501 WHERE id = $1', [tierId]), { code: '23514' });
});

test('Redis carts stay atomic through expiry, commit, and missing state', async (context) => {
  const inventory = await startInventory(context);
  const inventoryId = randomUUID();
  const early = makeTier('Early Bird', 2);
  const vip = makeTier('VIP');
  const closed = { ...makeTier('Closed'), saleEndsAt: new Date(Date.now() - 1_000) };
  const tiers = [early, vip, closed];
  const tierIds = tiers.map(({ id }) => id);
  await inventory.seed(inventoryId, tiers);
  const customerId = randomUUID();
  const vipHoldId = randomUUID();
  const vipItems = [{ tierId: vip.id, quantity: 1 }];
  const earlyItems = [{ tierId: early.id, quantity: 1 }];
  await inventory.reserve(inventoryId, customerId, vipHoldId, vipItems, 4);
  await assert.rejects(inventory.reserve(inventoryId, randomUUID(), randomUUID(), [...earlyItems, ...vipItems], 4), /not enough tickets/);
  await assert.rejects(inventory.reserve(inventoryId, randomUUID(), randomUUID(), [{ tierId: closed.id, quantity: 1 }], 4), /outside its sale window/);
  assert.deepEqual(await inventory.availability(inventoryId, tierIds), [2, 0, 1]);
  await inventory.cancel(inventoryId, customerId, vipHoldId);

  const paidId = randomUUID();
  const active = await inventory.reserve(inventoryId, customerId, paidId, [...earlyItems, ...vipItems], 4);
  const replay = await inventory.reserve(inventoryId, customerId, paidId, [...vipItems, ...earlyItems], 4);
  assert.equal(replay.expiresAt, active.expiresAt);
  const started = await inventory.beginPayment(inventoryId, customerId, paidId);
  assert.equal(started.status, 'processing');
  assert.equal(started.expiresAt - active.expiresAt, 120_000);
  assert.equal((await inventory.beginPayment(inventoryId, customerId, paidId)).expiresAt, started.expiresAt);
  await assert.rejects(inventory.cancel(inventoryId, customerId, paidId), /different state/);
  const paymentId = randomUUID();
  assert.equal((await inventory.commit(inventoryId, customerId, paidId, paymentId)).status, 'committed');
  assert.equal((await inventory.commit(inventoryId, customerId, paidId, paymentId)).status, 'committed');
  await assert.rejects(inventory.commit(inventoryId, customerId, paidId, randomUUID()), /different state/);
  await assert.rejects(inventory.reserve(inventoryId, customerId, randomUUID(), earlyItems, 2), /exceeds your ticket limit/);
  assert.deepEqual(await inventory.availability(inventoryId, tierIds), [1, 0, 1]);

  const lateCustomer = randomUUID();
  const shortId = randomUUID();
  await inventory.reserve(inventoryId, lateCustomer, shortId, earlyItems, 4, {
    holdMilliseconds: 250, cooldownMilliseconds: 120_000,
  });
  await inventory.beginPayment(inventoryId, lateCustomer, shortId, 20);
  await delay(275);
  const [, late] = await Promise.all([inventory.expireDue(inventoryId), inventory.commit(inventoryId, lateCustomer, shortId, randomUUID())]);
  assert.equal(late.status, 'expired');
  assert.deepEqual(await inventory.availability(inventoryId, tierIds), [1, 0, 1]);

  const redis = await createClient({ url: process.env.REDIS_URL }).connect();
  context.after(() => redis.destroy());
  await redis.del(`eps:tickets:{${inventoryId}}:deadlines`);
  await assert.rejects(inventory.reserve(inventoryId, customerId, randomUUID(), earlyItems, 4), /temporarily unavailable/);
  await assert.rejects(inventory.seed(inventoryId, tiers), /temporarily unavailable/);
});

test('new carts keep the same deadline and the cooldown gives another account a turn', async (context) => {
  const inventory = await startInventory(context);
  const inventoryId = randomUUID();
  const tier = makeTier('Early Bird', 4);
  await inventory.seed(inventoryId, [tier]);
  const timing = { holdMilliseconds: 1_000, cooldownMilliseconds: 1_000 };
  const repeatingCustomer = randomUUID();
  const otherCustomer = randomUUID();
  const halfTier = [{ tierId: tier.id, quantity: 2 }];
  const fullTier = [{ tierId: tier.id, quantity: 4 }];
  const reserve = (customerId, items) => inventory.reserve(inventoryId, customerId, randomUUID(), items, 4, timing);

  const first = await reserve(repeatingCustomer, halfTier);
  await delay(50);
  const parallelCart = await reserve(repeatingCustomer, halfTier);
  assert.equal(parallelCart.expiresAt, first.expiresAt);
  await inventory.cancel(inventoryId, repeatingCustomer, first.id);
  await inventory.cancel(inventoryId, repeatingCustomer, parallelCart.id);
  const replacement = await reserve(repeatingCustomer, fullTier);
  assert.equal(replacement.expiresAt, first.expiresAt);

  await delay(replacement.expiresAt - replacement.serverTime + 20);
  await assert.rejects(reserve(repeatingCustomer, fullTier), /ticket hold window ended/);
  const expired = await inventory.expireDue(inventoryId);
  assert.equal(expired[0].id, replacement.id);
  assert.deepEqual(await inventory.availability(inventoryId, [tier.id]), [4]);
  await assert.rejects(reserve(repeatingCustomer, fullTier), /ticket hold window ended/);
  const otherHold = await reserve(otherCustomer, fullTier);
  assert.equal(otherHold.status, 'active');
  await inventory.cancel(inventoryId, otherCustomer, otherHold.id);

  await delay(timing.cooldownMilliseconds);
  const nextWindow = await reserve(repeatingCustomer, fullTier);
  assert.equal(nextWindow.expiresAt - nextWindow.serverTime, timing.holdMilliseconds);
});

test('100,000 contenders for a 500-ticket tier', async (context) => {
  const inventory = await startInventory(context);
  const id = randomUUID();
  const tier = makeTier('Early Bird', 500);
  await inventory.seed(id, [tier]);
  const items = [{ tierId: tier.id, quantity: 1 }];
  const timings = [];
  const winners = [];
  const started = performance.now();
  for (let offset = 0; offset < 100_000; offset += 500) {
    await Promise.all(Array.from({ length: 500 }, async () => {
      const requestStart = performance.now();
      const customerId = randomUUID();
      const holdId = randomUUID();
      try {
        await inventory.reserve(id, customerId, holdId, items, 4);
        winners.push({ customerId, holdId });
      } catch (error) {
        assert.match(error.message, /not enough tickets/);
      } finally {
        timings.push(performance.now() - requestStart);
      }
    }));
  }
  const runtime = performance.now() - started;
  timings.sort((first, second) => first - second);
  const p95 = timings[Math.floor(timings.length * 0.95)].toFixed(1);
  context.diagnostic(`${Math.round(100_000_000 / runtime)} attempts/s, ${p95} ms p95, 500 requests in flight per batch`);
  assert.equal(winners.length, 500);
  assert.deepEqual(await inventory.availability(id, [tier.id]), [0]);
  await Promise.all(winners.slice(0, 10).map(({ customerId, holdId }) => inventory.cancel(id, customerId, holdId)));
  assert.deepEqual(await inventory.availability(id, [tier.id]), [10]);
});

test('office-configured payments fail over, probe recovery, and issue tickets once', { timeout: 60_000 }, async (context) => {
  assert.equal(process.env.SQL_DATABASE_DATABASE, 'eps_ticketing_verify', 'Use a disposable migrated ticketing database');
  for (const secret of ['API_SESSION_SECRET', 'DASHBOARD_SESSION_SECRET', 'OFFICE_SESSION_SECRET']) {
    process.env[secret] = randomBytes(32).toString('base64');
  }
  await startInventory(context);
  const database = new Pool({
    host: process.env.SQL_DATABASE_HOST ?? '127.0.0.1', port: Number(process.env.SQL_DATABASE_PORT ?? 5432),
    database: process.env.SQL_DATABASE_DATABASE, user: process.env.SQL_DATABASE_USERNAME ?? 'eps',
    password: process.env.SQL_DATABASE_PASSWORD ?? 'eps_dev',
  });
  context.after(() => database.end());
  const dashboard = await startApi('dashboard-api', context);
  const customer = await startApi('api', context);
  const office = await startApi('office-api', context);
  const billing = await startApi('billing-api', context);
  const { issueBearerSession } = require('../dist/apps/api/libs/common/src/authentication/bearer-session.utils.js');
  const officeTokenFor = (id) => issueBearerSession({ id, sessionVersion: 1 }, {
    issuer: 'eps-office-api', audience: 'office', secretVariable: 'OFFICE_SESSION_SECRET', expiresIn: 300,
  }).accessToken;
  const { rows: [{ id: adminId }] } = await database.query(`
    WITH admin AS (INSERT INTO users (email, display_name, password_hash) VALUES ($1, 'Payments test', 'unused') RETURNING id)
    INSERT INTO user_roles (user_id, role_id)
    SELECT admin.id, roles.id FROM admin CROSS JOIN roles WHERE roles.code = 'office-admin' RETURNING user_id AS id
  `, [`${randomUUID()}@example.invalid`]);
  const { rows: [{ id: staffId }] } = await database.query(`
    INSERT INTO users (email, display_name, password_hash) VALUES ($1, 'Unprivileged staff', 'unused') RETURNING id
  `, [`${randomUUID()}@example.invalid`]);
  const settingsPath = '/billing/payment-providers';
  await office(settingsPath, 401);
  await office(settingsPath, 403, { token: officeTokenFor(staffId) });
  await office('/mission-control', 401);
  await office('/mission-control', 403, { token: officeTokenFor(staffId) });
  const mission = (command, status = 200) => office('/mission-control/commands', status, {
    method: 'POST', token: officeTokenFor(adminId), body: { command },
  });
  await mission('invalid-command', 400);
  assert.equal((await mission('start')).status, 'running');
  assert.ok((await mission('outage')).incidents.outage > 0);
  assert.equal((await mission('pause')).status, 'paused');
  assert.equal((await mission('reset')).status, 'ready');
  const listProviders = () => office(settingsPath, 200, { token: officeTokenFor(adminId) });
  const setProvider = (code, mode, latencyMs = 100, enabled = true) => office(`${settingsPath}/${code}`, 200, {
    method: 'PUT', token: officeTokenFor(adminId), body: { enabled, mode, latencyMs },
  });
  const primary = () => listProviders().then(([provider]) => provider);
  await database.query(`
    UPDATE payment_providers SET open_until = NULL, probe_id = NULL, probe_until = NULL, sample_since = clock_timestamp()
  `);
  await setProvider('processor-a', 'healthy');
  await setProvider('processor-b', 'healthy');

  const merchant = await dashboard('/auth/register', 201, {
    method: 'POST', body: { email: `${randomUUID()}@example.invalid`, password: 'ticketing-test-password', displayName: 'Payments organizer' },
  });
  const { rows: [{ id: eventId }] } = await database.query(`
    INSERT INTO events (merchant_id, name, starts_at, status)
    VALUES ($1, 'Mock checkout test', NOW() + INTERVAL '1 day', 'published') RETURNING id
  `, [merchant.profile.id]);
  const eventPath = `/events/${eventId}`;
  const { id: unusedId, ...tier } = makeTier('General admission', 50);
  const result = await dashboard(`${eventPath}/ticketing/tiers`, 200, {
    method: 'PUT', token: merchant.accessToken, body: { tiers: [tier] },
  });
  await dashboard(`${eventPath}/ticketing/open`, 200, { method: 'POST', token: merchant.accessToken });
  const tierId = result.tiers[0].id;

  async function prepare() {
    const { rows: [{ id }] } = await database.query(`
      INSERT INTO customers (email, display_name, password_hash) VALUES ($1, 'Demo payer', 'unused') RETURNING id
    `, [`${randomUUID()}@example.invalid`]);
    const { accessToken: token } = issueBearerSession({ id, sessionVersion: 1 }, {
      issuer: 'eps-api', audience: 'customer', secretVariable: 'API_SESSION_SECRET', expiresIn: 300,
    });
    const holdPath = `${eventPath}/ticket-holds/${randomUUID()}`;
    const hold = await customer(holdPath, 200, { method: 'PUT', token, body: { items: [{ tierId, quantity: 1 }] } });
    return { token, holdPath, hold };
  }

  const begin = (shopper, requestId = randomUUID()) => customer(`${shopper.holdPath}/payment`, 202, {
    token: shopper.token, method: 'POST', body: { requestId },
  });
  async function finish(shopper) {
    let payment;
    await eventually(async () => {
      payment = await customer(`${shopper.holdPath}/payment`, 200, { token: shopper.token });
      return payment && payment.status !== 'processing';
    });
    return payment;
  }
  async function pay() {
    const shopper = await prepare();
    await begin(shopper);
    return finish(shopper);
  }

  const stable = await Promise.all(Array.from({ length: 18 }, pay));
  assert.ok(stable.every((payment) => payment.status === 'paid' && payment.provider === 'Processor A'));
  await setProvider('processor-a', 'unavailable');
  const shopper = await prepare();
  const requestId = randomUUID();
  const starts = await Promise.all([begin(shopper, requestId), begin(shopper, requestId), begin(shopper)]);
  assert.equal(new Set(starts.map(({ id }) => id)).size, 1);
  await customer(shopper.holdPath, 409, { method: 'DELETE', token: shopper.token });
  const fallback = await finish(shopper);
  assert.equal(fallback.provider, 'Processor B');
  assert.equal(fallback.ticketIds.length, 1);
  assert.deepEqual((await begin(shopper, requestId)).ticketIds, fallback.ticketIds);
  const hold = await customer(shopper.holdPath, 200, { token: shopper.token });
  assert.equal(hold.status, 'committed');
  assert.equal(hold.expiresAt, shopper.hold.expiresAt + 120_000);

  await setProvider('processor-a', 'healthy');
  assert.equal((await pay()).provider, 'Processor A');
  assert.equal((await primary()).circuit, 'closed', 'Exactly one technical failure in 20 outcomes is 5%');
  await setProvider('processor-a', 'rate_limited');
  assert.equal((await pay()).provider, 'Processor B');
  assert.equal((await primary()).circuit, 'open');
  await setProvider('processor-a', 'healthy', 750);
  assert.equal((await pay()).provider, 'Processor B');
  await database.query(`UPDATE payment_providers SET open_until = clock_timestamp() - INTERVAL '1 second' WHERE code = 'processor-a'`);
  const probes = await Promise.all([pay(), pay()]);
  assert.deepEqual(probes.map(({ provider }) => provider).sort(), ['Processor A', 'Processor B']);
  assert.equal((await primary()).circuit, 'closed');

  await setProvider('processor-a', 'timeout_after_charge');
  const recovered = await pay();
  assert.equal(recovered.provider, 'Processor A');
  assert.equal(recovered.status, 'paid');
  const { rows: [attempts] } = await database.query(`
    SELECT count(*)::integer AS count FROM checkout_payment_attempts WHERE checkout_id = $1 AND captured_at IS NOT NULL
  `, [recovered.id]);
  assert.equal(attempts.count, 1);

  await setProvider('processor-a', 'decline');
  const declinedShopper = await prepare();
  await begin(declinedShopper);
  assert.equal((await finish(declinedShopper)).status, 'failed');
  const restored = await customer(declinedShopper.holdPath, 200, { token: declinedShopper.token });
  assert.equal(restored.status, 'active');
  assert.equal(restored.expiresAt, declinedShopper.hold.expiresAt);
  await setProvider('processor-a', 'healthy');
  await begin(declinedShopper);
  assert.equal((await finish(declinedShopper)).status, 'paid');

  const webhookSecret = randomBytes(32).toString('hex');
  const previousWebhookSecret = process.env.BILLING_WEBHOOK_SECRET_PROCESSOR_A;
  process.env.BILLING_WEBHOOK_SECRET_PROCESSOR_A = webhookSecret;
  context.after(() => {
    if (previousWebhookSecret === undefined) delete process.env.BILLING_WEBHOOK_SECRET_PROCESSOR_A;
    else process.env.BILLING_WEBHOOK_SECRET_PROCESSOR_A = previousWebhookSecret;
  });

  const sendWebhook = (body, key, status = 200, valid = true) => billing('/payments/webhooks/processor-a', status, {
    method: 'POST', body, headers: {
      'Idempotency-Key': key,
      'X-Payment-Signature': 'sha256=' + createHmac('sha256', valid ? webhookSecret : 'incorrect-secret')
        .update(`processor-a.${key}.${JSON.stringify(body)}`).digest('hex'),
    },
  });
  async function awaitingWebhook(mode) {
    await setProvider('processor-a', mode, 10_000);
    const shopper = await prepare();
    const payment = await begin(shopper);
    let attempt;
    await eventually(async () => {
      const { rows } = await database.query(`
        SELECT attempt_id AS id FROM checkout_payments WHERE id = $1 AND state = 'authorizing'
      `, [payment.id]);
      [attempt] = rows;
      return attempt;
    });
    return { shopper, attemptId: attempt.id };
  }

  const succeeded = await awaitingWebhook('decline');
  const successEvent = { attemptId: succeeded.attemptId, outcome: 'succeeded' };
  const successKey = randomUUID();
  await sendWebhook(successEvent, successKey, 401, false);
  const deliveries = await Promise.all([sendWebhook(successEvent, successKey), sendWebhook(successEvent, successKey)]);
  assert.deepEqual(deliveries.map(({ duplicate }) => duplicate).sort(), [false, true]);
  const settled = await finish(succeeded.shopper);
  assert.equal(settled.status, 'paid');
  assert.equal(settled.ticketIds.length, 1);
  assert.deepEqual(await sendWebhook(successEvent, successKey), { duplicate: true });
  await sendWebhook({ ...successEvent, outcome: 'failed' }, successKey, 409);

  const failed = await awaitingWebhook('healthy');
  const failureEvent = { attemptId: failed.attemptId, outcome: 'failed' };
  const failureKey = randomUUID();
  assert.deepEqual(await sendWebhook(failureEvent, failureKey), { duplicate: false });
  assert.equal((await finish(failed.shopper)).status, 'failed');
  assert.deepEqual(await sendWebhook(failureEvent, failureKey), { duplicate: true });
  await sendWebhook({ ...failureEvent, outcome: 'succeeded' }, randomUUID(), 409);
  await setProvider('processor-a', 'healthy');

  await database.query('UPDATE event_ticket_tiers SET issued_quantity = capacity WHERE id = $1', [tierId]);
  const refunded = await pay();
  assert.equal(refunded.status, 'refunded');
  assert.deepEqual(refunded.ticketIds, []);
  const { rows: [ledger] } = await database.query(`
    SELECT count(*)::integer AS payments, count(refund.id)::integer AS refunds
    FROM event_ticket_payments AS payment LEFT JOIN event_ticket_refunds AS refund ON refund.payment_id = payment.id
    WHERE payment.event_id = $1
  `, [eventId]);
  assert.deepEqual(ledger, { payments: 28, refunds: 1 });
  const analytics = await office('/analytics/payment-providers', 200, { token: officeTokenFor(adminId) });
  assert.ok(analytics.reroutes >= 2);
  assert.ok(analytics.failures.some((failure) => failure.providerCode === 'processor-a' && failure.mode === 'timeout_after_charge'));
  assert.ok(['opened', 'probe_started', 'closed'].every((action) => analytics.circuitEvents.some((event) => event.action === action)));

  const edited = await office(`${settingsPath}/processor-a`, 200, {
    method: 'PUT', token: officeTokenFor(adminId), body: {
      enabled: true, mode: 'unavailable', latencyMs: 100, failureThresholdPercent: 40,
      failureWindowSeconds: 10, minimumOutcomes: 1, cooldownSeconds: 6, verificationDelayMs: 250,
    },
  });
  assert.equal(edited.verificationDelayMs, 250);
  assert.equal((await primary()).minimumOutcomes, 1);
  await database.query(`UPDATE payment_providers SET sample_since = clock_timestamp() WHERE code = 'processor-a'`);
  assert.equal((await pay()).provider, 'Processor B');
  assert.equal((await primary()).circuit, 'open');
});
